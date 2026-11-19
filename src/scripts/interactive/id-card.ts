// The club ID card on its lanyard, as a live 3D object lying on the paper. The card is a thin
// slab of white PVC with the print under a glossy laminate, so a leaning card catches the light
// and a flat one shows its print. The lanyard is woven webbing: a chain of points that keep their
// spacing, trail behind whatever pulls them, and stay where they're left.
//
// The card can go anywhere on the sheet, but a canvas the size of the sheet would be far too big
// to draw. So the canvas is a box that travels with the card and strap (see frameView). The world is
// the whole sheet: one world unit is one CSS px of the sheet at the size the page
// opened at, the origin is the sheet's top-left corner, x runs right, y up (so the sheet lies at
// negative y), z towards the viewer, and the paper is z = 0. The camera looks almost straight
// down at that box.

import * as THREE from 'three';
import { Spring } from './spring';
import { readLength, readNumber, readShadow, readValue, type Shadow } from '../shared/tokens';
import { CANVAS_NO_PAN, CARD_DRAG_THRESHOLD, CARD_SPRING } from '../../config/canvas';
import {
  ID_CARD_ASPECT,
  ID_CARD_BOUNCE,
  ID_CARD_CORNER,
  ID_CARD_DRAG_TILT_FADE,
  ID_CARD_DRAG_TILT_MAX,
  ID_CARD_DRAG_TILT_PER_SPEED,
  ID_CARD_FOV,
  ID_CARD_HOVER_TILT,
  ID_CARD_LIFT,
  ID_CARD_MAX_PIXEL_RATIO,
  ID_CARD_PAN_QUIET,
  ID_CARD_VIEW_BLOCK,
  ID_CARD_VIEW_SPARE,
  ID_CARD_SLOT,
  LANYARD_ITERATIONS,
  LANYARD_LENGTH,
  LANYARD_SQUASH,
  LANYARD_POINTS,
  LANYARD_TWISTS,
  LANYARD_TWIST_LENGTH,
} from '../../config/id-card';

interface Options {
  /** The card front exported from Figma. */
  front: string;
  /** The card back. Without it the back is plain white plastic. */
  back?: string;
  /** One repeat of the strap's print, with the strap running left to right. */
  strap: string;
  /** The sheet the card lies on and how it's panned. */
  view: SheetView;
  /** Where the card's middle starts, in rem from the sheet's top-left corner. */
  place: { x: number; y: number };
}

export interface SheetView {
  /** The fixed box the sheet is panned inside. Presses on the card are caught here. */
  viewport: HTMLElement;
  /** The sheet itself, which the canvas sits in. The card stays inside it. */
  sheet: HTMLElement;
  /** The sheet's pan in viewport px and its scale. */
  state: () => { x: number; y: number; scale: number };
  /** Calls back on every pan, pinch and resize, in the frame the sheet moves. */
  onChange: (callback: () => void) => void;
}

/** Presses on these belong to them, even where the card or strap lies underneath. */
const NOT_THE_CARD = `${CANVAS_NO_PAN}, [data-card], dialog`;

/** How far off the sun sits, in world units. Far enough that its light falls nearly parallel. */
const SUN_REACH = 1000;

const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;
const smoothstep = THREE.MathUtils.smoothstep;

/**
 * Fill a shape blurred by `deviation` px. Safari ignores the canvas `filter`, so the blur comes
 * from the canvas shadow instead: the shape is drawn far off to the side and only its shadow is
 * cast back into place. Shadows ignore the canvas transform, so `scale` sizes them by hand.
 */
function blurredFill(ctx: CanvasRenderingContext2D, color: string, deviation: number, scale: number, shape: () => void) {
  const away = 10000;
  ctx.save();
  ctx.translate(-away, 0);
  ctx.shadowColor = color;
  ctx.shadowBlur = deviation * 2 * scale;
  ctx.shadowOffsetX = away * scale;
  ctx.fillStyle = 'black';
  ctx.beginPath();
  shape();
  ctx.fill();
  ctx.restore();
}

/** A rounded rectangle path centred on (cx, cy). */
function roundedRect(path: THREE.Path, w: number, h: number, r: number, cx = 0, cy = 0) {
  const x = cx - w / 2;
  const y = cy - h / 2;
  // Circular corners drawn with cubic curves, so they're round rather than the slightly pinched
  // shape a quadratic curve gives.
  const k = r * 0.4477;
  path.moveTo(x + r, y);
  path.lineTo(x + w - r, y);
  path.bezierCurveTo(x + w - k, y, x + w, y + k, x + w, y + r);
  path.lineTo(x + w, y + h - r);
  path.bezierCurveTo(x + w, y + h - k, x + w - k, y + h, x + w - r, y + h);
  path.lineTo(x + r, y + h);
  path.bezierCurveTo(x + k, y + h, x, y + h - k, x, y + h - r);
  path.lineTo(x, y + r);
  path.bezierCurveTo(x, y + k, x + k, y, x + r, y);
  return path;
}

/**
 * A shadow drawn once into a texture, the same way the lifted prints' CSS shadow is drawn once.
 * Only its opacity changes as the card lifts.
 */
function shadowTexture(w: number, h: number, r: number, layers: Shadow[], pad: number) {
  const scale = 2;
  const canvas = document.createElement('canvas');
  canvas.width = Math.ceil((w + pad * 2) * scale);
  canvas.height = Math.ceil((h + pad * 2) * scale);
  const ctx = canvas.getContext('2d')!;
  ctx.scale(scale, scale);
  for (const s of layers) {
    // A CSS blur radius is twice the Gaussian's standard deviation.
    blurredFill(ctx, s.color, s.blur / 2, scale, () =>
      ctx.roundRect(pad + s.x - s.spread, pad + s.y - s.spread, w + s.spread * 2, h + s.spread * 2, Math.max(0, r + s.spread)),
    );
  }
  const texture = new THREE.CanvasTexture(canvas);
  texture.colorSpace = THREE.SRGBColorSpace;
  return texture;
}

/** A small seeded random generator, so the generated surface textures come out the same every visit. */
function seeded(seed: number) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** Turn a tiling height field into a normal map. */
function normalMap(size: number, height: (x: number, y: number) => number, strength: number) {
  const data = new Uint8Array(size * size * 4);
  const h = (x: number, y: number) => height((x + size) % size, (y + size) % size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const nx = (h(x - 1, y) - h(x + 1, y)) * strength;
      const ny = (h(x, y - 1) - h(x, y + 1)) * strength;
      const len = Math.hypot(nx, ny, 1);
      const i = (y * size + x) * 4;
      data[i] = ((nx / len) * 0.5 + 0.5) * 255;
      data[i + 1] = ((ny / len) * 0.5 + 0.5) * 255;
      data[i + 2] = ((1 / len) * 0.5 + 0.5) * 255;
      data[i + 3] = 255;
    }
  }
  const texture = new THREE.DataTexture(data, size, size);
  texture.wrapS = texture.wrapT = THREE.RepeatWrapping;
  texture.magFilter = THREE.LinearFilter;
  texture.minFilter = THREE.LinearMipmapLinearFilter;
  texture.generateMipmaps = true;
  texture.needsUpdate = true;
  return texture;
}

/** Plain-weave polyester: threads running along and across the strap. */
function weaveTexture() {
  const size = 64;
  const threads = 8;
  const random = seeded(19);
  const fibre = Float32Array.from({ length: size * size }, random);
  const bump = (f: number) => Math.sqrt(Math.max(0, 1 - 4 * f * f));
  return normalMap(
    size,
    (x, y) => {
      const u = (x / size) * threads;
      const v = (y / size) * threads;
      const over = (Math.floor(u) + Math.floor(v)) % 2 === 0;
      const along = bump(u - Math.floor(u) - 0.5);
      const across = bump(v - Math.floor(v) - 0.5);
      return (over ? Math.max(along, across * 0.6) : Math.max(across, along * 0.6)) + fibre[y * size + x] * 0.1;
    },
    1.4,
  );
}

/**
 * What the plastic and the metal reflect. Real product shots are lit with a few soft boxes in a
 * dark room, so a glossy surface only shines where a box is reflected and keeps its true colour
 * everywhere else. A flat card looking straight up sees the dark ceiling, so its print reads
 * clean. Lean it and a window slides across. Built in code, so there's no image to download.
 */
function studioEnvironment(renderer: THREE.WebGLRenderer, forMetal = false) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(readValue('--id-card-studio'));
  const plane = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.Material[] = [];
  // Soft boxes, not hard-edged sheets: bright in the middle and feathered out to the dark room,
  // so a reflection crossing the card fades in and out instead of cutting across it.
  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  {
    const ctx = glow.getContext('2d')!;
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, 128, 128);
    blurredFill(ctx, 'white', 22, 1, () => ctx.roundRect(40, 40, 48, 48, 18));
  }
  const glowMap = new THREE.CanvasTexture(glow);
  // A panel `angle` degrees off straight up, towards `bearing` degrees (0 is up the page,
  // 90 is to the right), `w` by `h` degrees in size, at `power` times white at its brightest.
  const panel = (angle: number, bearing: number, w: number, h: number, power: number, spin = 0) => {
    const material = new THREE.MeshBasicMaterial({ color: new THREE.Color(power, power, power), map: glowMap, side: THREE.DoubleSide });
    materials.push(material);
    const mesh = new THREE.Mesh(plane, material);
    const a = rad(angle);
    const b = rad(bearing);
    const d = 20;
    mesh.position.set(Math.sin(a) * Math.sin(b) * d, Math.sin(a) * Math.cos(b) * d, Math.cos(a) * d);
    mesh.scale.set(d * rad(w), d * rad(h), 1);
    mesh.lookAt(0, 0, 0);
    mesh.rotateZ(rad(spin));
    room.add(mesh);
  };
  if (forMetal) {
    // Metal shows only what it reflects, and a small clip lying flat looks straight up. So the
    // metal's room has a bright ceiling light right above, and a lighter grey room round it, which
    // is how nickel reads in a photo of a desk: bright, with dark edges where it turns away.
    room.background = new THREE.Color(readValue('--id-card-studio-metal'));
    panel(4, -40, 40, 40, 2.6);
  }
  // A tall window up and to the left, where the paper's light comes from. It sits just past what
  // a flat card reflects, so a lean slides its soft edge onto the card.
  panel(22, -40, 30, 70, 2.4, 40);
  // A broad, faint glow nearer overhead: the soft sheen a laminated card shows on a desk.
  panel(8, -35, 18, 24, 0.1, 40);
  // A narrow strip on the right, so leaning the other way also catches something.
  panel(24, 120, 9, 44, 1, -30);
  // A dim floor bounce, for the edges and the metal.
  panel(80, 180, 120, 50, 0.15);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const target = pmrem.fromScene(room, 0.02);
  pmrem.dispose();
  plane.dispose();
  glowMap.dispose();
  materials.forEach((m) => m.dispose());
  return target.texture;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    img.onload = () => resolve(img);
    img.onerror = reject;
    img.src = src;
  });
}

export async function mountIdCard(canvas: HTMLCanvasElement, options: Options) {
  const { view } = options;
  // A sheet with no size yet, hidden or not laid out, would squeeze the whole strap into one
  // corner, so the build waits until it has one.
  if (!view.sheet.offsetWidth || !view.viewport.clientWidth) {
    await new Promise<void>((resolve) => {
      const wait = new ResizeObserver(() => {
        if (!view.sheet.offsetWidth || !view.viewport.clientWidth) return;
        wait.disconnect();
        resolve();
      });
      wait.observe(view.sheet);
      wait.observe(view.viewport);
    });
  }
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;

  const [frontImage, backImage, strapImage] = await Promise.all([
    loadImage(options.front).catch(() => null),
    options.back ? loadImage(options.back).catch(() => null) : Promise.resolve(null),
    loadImage(options.strap).catch(() => null),
  ]);
  // The card takes its shape from the Figma export.
  const aspect = frontImage ? frontImage.naturalHeight / frontImage.naturalWidth : ID_CARD_ASPECT;

  const cardW = readLength('--id-card-width');
  const cardH = cardW * aspect;
  const thick = readLength('--id-card-thickness');
  const ribbonW = readLength('--lanyard-width');
  const corner = cardW * ID_CARD_CORNER;
  const liftHeight = cardW * ID_CARD_LIFT;
  const liftScale = readNumber('--card-lift-scale') || 1;

  // Renderer and camera
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // No tone mapping: the print must come out in the exact colours it was designed in, and every
  // tone curve shifts them, darkening the near-blacks most. The soft boxes are dim enough that
  // nothing clips into a flat white patch without one.
  renderer.toneMapping = THREE.NoToneMapping;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFShadowMap;
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  scene.environment = studioEnvironment(renderer);
  const camera = new THREE.PerspectiveCamera(ID_CARD_FOV, 1, 1, 10);

  // Direct light. In three.js a light of strength π lights a surface facing it to exactly its own
  // colour, so these two add up to about π on the flat card: the print shows the colours it was
  // designed in. The sun comes from above and a little left, the direction the lifted prints'
  // shadow implies, and casts the clip's shadow.
  scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI * 0.46);
  sun.castShadow = true;
  sun.shadow.radius = 4;
  sun.shadow.bias = -0.0004;
  scene.add(sun, sun.target);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(1, 1),
    new THREE.ShadowMaterial({
      color: new THREE.Color(readValue('--color-text')),
      opacity: readNumber('--id-card-clip-shadow-opacity'),
    }),
  );
  floor.receiveShadow = true;
  scene.add(floor);

  // Everything is built at the card's size when the page opened. If the browser's font size
  // changes afterwards, the sheet and the card token change with it, so the whole scene is drawn
  // at that ratio, k, instead of being rebuilt.
  let k = 1;
  // The sheet's size in world units.
  let sheetW = view.sheet.offsetWidth;
  let sheetH = view.sheet.offsetHeight;
  const measureSheet = () => {
    k = readLength('--id-card-width') / cardW || 1;
    sheetW = view.sheet.offsetWidth / k;
    sheetH = view.sheet.offsetHeight / k;
  };

  // The canvas is a box on the sheet round the card and strap, so panning moves it with the paper
  // as a finished picture and draws nothing. It's kept a little larger than what it holds. While
  // things move it slides along with them, and grows when they outgrow it, but it never shrinks
  // mid-move, because every new size costs a new drawing buffer. Once everything settles it shrinks
  // back round them. A resting card and loop needs a box far smaller than the screen.
  // The box in world units: its middle and its size.
  let viewX = 0;
  let viewY = 0;
  let viewW = 0;
  let viewH = 0;
  // Device pixels per CSS px of the canvas. It follows the sheet's scale, but only once a pinch
  // has stopped (see view.onChange), so a pinch doesn't reallocate the buffer every frame.
  const pixelRatio = () => Math.min(devicePixelRatio * (view.state().scale || 1), ID_CARD_MAX_PIXEL_RATIO);
  let ratio = pixelRatio();
  // Many phone GPUs can't draw into a buffer wider than this, and silently shrink a bigger one.
  const gl = renderer.getContext();
  const [maxViewW, maxViewH] = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  const maxBuffer = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), maxViewW, maxViewH, 4096);
  let drawn = { left: NaN, top: NaN, w: 0, h: 0, ratio: 0 };
  // Where the canvas sits on screen. Reading it forces layout, so it's kept until the canvas or
  // the sheet moves rather than read on every pointer move.
  let box: DOMRect | null = null;
  const onScreen = () => {
    box ??= canvas.getBoundingClientRect();
    return box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight;
  };

  /** What the canvas has to hold right now: [minX, maxX, minY, maxY] in world units. */
  let cardRoom = 0;
  let strapRoom = 0;
  const content = () => {
    let x0 = card.x - cardRoom;
    let x1 = card.x + cardRoom;
    let y0 = card.y - cardRoom;
    let y1 = card.y + cardRoom;
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, px[i] - strapRoom);
      x1 = Math.max(x1, px[i] + strapRoom);
      y0 = Math.min(y0, py[i] - strapRoom);
      y1 = Math.max(y1, py[i] + strapRoom);
    }
    return [x0, x1, y0, y1];
  };

  /**
   * Lay the canvas over the card and strap, and point the camera at it. `settled` lets the box
   * shrink to fit, and `force` redoes it even if nothing seems to have changed. Returns whether
   * anything changed, so nothing is drawn for nothing.
   */
  function frameView(settled = false, force = false) {
    const scale = view.state().scale;
    if (!scale) return false;
    const [x0, x1, y0, y1] = content();
    const cw = x1 - x0;
    const ch = y1 - y0;
    // Sizes in sheet px, rounded up to a whole block so small changes don't each need a new buffer.
    const block = ID_CARD_VIEW_BLOCK;
    const fit = (v: number) => Math.ceil((v * k * (1 + ID_CARD_VIEW_SPARE)) / block) * block;
    let w = drawn.w;
    let h = drawn.h;
    const tooSmall = cw * k > w || ch * k > h;
    if (settled || tooSmall || force || !w) {
      w = settled || !w ? fit(cw) : Math.max(w, fit(cw));
      h = settled || !h ? fit(ch) : Math.max(h, fit(ch));
    }
    // Only move the box when what it holds is near its edge, or it's being refitted.
    const inside =
      x0 * k >= drawn.left && x1 * k <= drawn.left + w && -y1 * k >= drawn.top && -y0 * k <= drawn.top + h;
    const sized = w === drawn.w && h === drawn.h && ratio === drawn.ratio;
    if (inside && sized && !settled && !force) return false;
    // The sheet sits on whole device pixels, so the canvas is placed on whole device pixels within
    // it. Anywhere between them, the browser would resample the card and soften it.
    const step = devicePixelRatio * scale;
    const snap = (v: number) => Math.round(v * step) / step;
    const left = snap(((x0 + x1) / 2) * k - w / 2);
    const top = snap((-(y0 + y1) / 2) * k - h / 2);
    if (left === drawn.left && top === drawn.top && sized && !force) return false;
    if (!sized) {
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      // Never past what the GPU can hold. A bigger box draws a little softer instead.
      renderer.setPixelRatio(Math.min(ratio, maxBuffer / Math.max(w, h)));
      renderer.setSize(w, h, false);
    }
    canvas.style.transform = `translate(${left}px, ${top}px)`;
    drawn = { left, top, w, h, ratio };
    box = null;
    viewW = w / k;
    viewH = h / k;
    viewX = left / k + viewW / 2;
    viewY = -(top / k + viewH / 2);
    camera.aspect = viewW / viewH;
    // Far enough back that the paper fills the canvas at one world unit per CSS px.
    const distance = viewH / 2 / Math.tan(rad(ID_CARD_FOV / 2));
    camera.position.set(viewX, viewY, distance);
    camera.near = distance - 400;
    camera.far = distance + 400;
    camera.updateProjectionMatrix();
    return true;
  }
  measureSheet();

  // The card. The body is a rounded slab with a hairline bevel and the slot punched through it,
  // in plain white PVC. The print sits on its own flat face just above it, so it never smears
  // round the edge.
  const outline = roundedRect(new THREE.Shape(), cardW, cardH, corner) as THREE.Shape;
  const slotW = cardW * ID_CARD_SLOT.width;
  const slotH = cardW * ID_CARD_SLOT.height;
  const slotY = cardH / 2 - cardW * ID_CARD_SLOT.fromTop;
  outline.holes.push(roundedRect(new THREE.Path(), slotW, slotH, slotH / 2, 0, slotY));
  const bevel = Math.min(0.6, thick * 0.25);
  const bodyGeometry = new THREE.ExtrudeGeometry(outline, {
    depth: thick - bevel * 2,
    bevelEnabled: true,
    bevelThickness: bevel,
    bevelSize: bevel,
    bevelOffset: -bevel,
    bevelSegments: 3,
    curveSegments: 24,
  });
  bodyGeometry.translate(0, 0, bevel - thick / 2);

  const faceGeometry = new THREE.ShapeGeometry(outline, 24);
  {
    const pos = faceGeometry.attributes.position;
    const uv = faceGeometry.attributes.uv;
    for (let i = 0; i < pos.count; i++) uv.setXY(i, (pos.getX(i) + cardW / 2) / cardW, (pos.getY(i) + cardH / 2) / cardH);
    uv.needsUpdate = true;
  }

  const imageTexture = (img: HTMLImageElement) => {
    const t = new THREE.Texture(img);
    t.colorSpace = THREE.SRGBColorSpace;
    t.anisotropy = anisotropy;
    t.needsUpdate = true;
    return t;
  };
  const pvc = new THREE.Color(readValue('--id-card-edge'));
  // Printed PVC under a clear laminate. The print itself is satin, so its own reflection is weak
  // and broad. The laminate on top is smooth and glossy. The back gets the same laminate over
  // bare white plastic until it has its own print.
  const plastic = (map: THREE.Texture | null) =>
    new THREE.MeshPhysicalMaterial({
      color: map ? 0xffffff : pvc,
      map,
      roughness: 0.55,
      specularIntensity: 0.4,
      clearcoat: 1,
      clearcoatRoughness: 0.1,
    });
  const frontMaterial = plastic(frontImage ? imageTexture(frontImage) : null);
  const backMaterial = plastic(backImage ? imageTexture(backImage) : null);
  // The cut edge is the PVC core: white, a little shinier than the faces.
  const edgeMaterial = new THREE.MeshPhysicalMaterial({ color: pvc, roughness: 0.3, clearcoat: 0.6, clearcoatRoughness: 0.15 });

  const bodyMesh = new THREE.Mesh(bodyGeometry, edgeMaterial);
  const frontMesh = new THREE.Mesh(faceGeometry, frontMaterial);
  frontMesh.position.z = thick / 2 + 0.02;
  const backMesh = new THREE.Mesh(faceGeometry, backMaterial);
  backMesh.rotation.y = Math.PI;
  backMesh.position.z = -thick / 2 - 0.02;

  // The clip: a steel split ring through the slot, and the crimp the strap's two ends are sewn
  // into. The ring stands steeply through the slot, so half of it is under the card.
  // Polished nickel, with its own brighter room to reflect.
  const metal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(readValue('--id-card-metal')),
    metalness: 1,
    roughness: 0.25,
    envMap: studioEnvironment(renderer, true),
  });
  const ringR = slotW * 0.3;
  const ringTube = Math.max(1.1, cardW * 0.0075);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, ringTube, 12, 48), metal);
  ring.rotation.x = rad(72);
  ring.position.set(0, slotY + slotH * 0.15, 0);
  ring.castShadow = true;
  // The ring's top, where the crimp hangs from, as it looks from above.
  const ringTop = ring.position.y + ringR * Math.cos(ring.rotation.x);

  // The crimp: a pressed steel sleeve over the strap's ends, rounded over on every side, so its
  // edges pick up the light the way stamped metal does.
  const crimpW = ribbonW * 1.08;
  const crimpH = ribbonW * 0.42;
  const crimpDepth = ribbonW * 0.1;
  const crimpRound = crimpDepth * 0.45;
  const crimpShape = roundedRect(new THREE.Shape(), crimpW, crimpH, crimpH * 0.3) as THREE.Shape;
  const crimpGeometry = new THREE.ExtrudeGeometry(crimpShape, {
    depth: crimpDepth - crimpRound * 2,
    bevelEnabled: true,
    bevelThickness: crimpRound,
    bevelSize: crimpH * 0.22,
    bevelOffset: -crimpH * 0.22,
    bevelSegments: 5,
    curveSegments: 12,
  });
  crimpGeometry.translate(0, 0, crimpRound);
  const crimp = new THREE.Mesh(crimpGeometry, metal);
  // A small eye at the bottom of the crimp links it to the ring.
  const eyeR = ringTube * 2.4;
  const eye = new THREE.Mesh(new THREE.TorusGeometry(eyeR, ringTube * 0.8, 10, 24), metal);
  const crimpY = ringTop + eyeR * 1.6 + crimpH / 2;
  crimp.position.set(0, crimpY, thick / 2 + 0.4);
  eye.position.set(0, crimpY - crimpH / 2 - eyeR * 0.6, thick / 2 + 1.2);
  crimp.castShadow = eye.castShadow = true;

  // Group order: position and turn on the paper, then the lean, then the card itself. The lean
  // pivots on the card's middle.
  const cardRoot = new THREE.Group();
  const cardLean = new THREE.Group();
  cardLean.add(bodyMesh, frontMesh, backMesh, ring, crimp, eye);
  cardRoot.add(cardLean);
  scene.add(cardRoot);

  // Shadows drawn once: a tight one for the card at rest, and the prints' lifted shadow, which
  // fades in as the card rises.
  const pad = 80;
  const shadowZ = 2;
  const shadowPlane = (layers: Shadow[]) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(cardW + pad * 2, cardH + pad * 2),
      new THREE.MeshBasicMaterial({ map: shadowTexture(cardW, cardH, corner, layers, pad), transparent: true, depthWrite: false }),
    );
    // Above the strap, so a lifted card shades the strap under it as well as the paper.
    mesh.position.z = shadowZ;
    mesh.renderOrder = 1;
    scene.add(mesh);
    return mesh;
  };
  const contactShadow = shadowPlane(readShadow('--id-card-contact-shadow'));
  const liftedShadow = shadowPlane(readShadow('--shadow-lifted'));

  // Where the card sits. x, y and angle are on the paper, lift is height above it.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const card = { x: options.place.x * rem, y: -options.place.y * rem, angle: rad(-6) };
  const lift = new Spring(0);
  const scale = new Spring(1);
  const leanX = new Spring(0);
  const leanY = new Spring(0);
  // The card lies on top of the strap where they cross.
  const restZ = shadowZ + 0.6 + thick / 2;

  /** Clamp v between lo and hi, or take the middle if they've crossed. */
  const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));

  /**
   * Put the card's middle at (x, y), or as near as it can go with all of the card on the sheet
   * at its current turn.
   */
  // The crimp stands out past the card's top, so it counts as part of the card here.
  const fitH = 2 * Math.max(cardH / 2, crimpY + crimpH / 2 + ringTube);
  const fitCard = (x: number, y: number) => {
    const c = Math.abs(Math.cos(card.angle));
    const s = Math.abs(Math.sin(card.angle));
    const half = Math.max(scale.value, 1) / 2;
    const fx = (c * cardW + s * fitH) * half;
    const fy = (s * cardW + c * fitH) * half;
    card.x = within(x, fx, sheetW - fx);
    card.y = within(y, -sheetH + fy, -fy);
  };
  fitCard(card.x, card.y);

  // The sun's shadow is only needed for the clip, so its camera covers just the card and follows
  // it, which keeps the shadow sharp wherever the card goes on the big sheet.
  {
    const cam = sun.shadow.camera;
    cam.left = cam.bottom = -fitH;
    cam.right = cam.top = fitH;
    cam.near = 1;
    cam.far = SUN_REACH * 3;
    cam.updateProjectionMatrix();
    sun.shadow.mapSize.set(1024, 1024);
  }

  /** A point on the card, from card coordinates to the paper. */
  const toWorld = (lx: number, ly: number) => {
    const c = Math.cos(card.angle);
    const s = Math.sin(card.angle);
    return { x: card.x + lx * c - ly * s, y: card.y + lx * s + ly * c };
  };
  const toCard = (wx: number, wy: number) => {
    const c = Math.cos(-card.angle);
    const s = Math.sin(-card.angle);
    const dx = wx - card.x;
    const dy = wy - card.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };

  // The strap. Both ends are sewn into the crimp, one over the other, and the rest lies in a
  // loose loop beside the card.
  const n = LANYARD_POINTS;
  const px = new Float32Array(n);
  const py = new Float32Array(n);
  const ox = new Float32Array(n);
  const oy = new Float32Array(n);
  const endOffset = ribbonW * 0.06;
  const endTop = crimpY + crimpH / 2;
  const totalLength = cardH * LANYARD_LENGTH;
  const segment = totalLength / (n - 1);
  // Room the canvas leaves round the card's middle: its turned corners and clip at the lifted size,
  // plus the lifted shadow. And round each point of strap: its width.
  cardRoom = (Math.hypot(cardW, fitH) / 2) * Math.max(liftScale, 1) + pad;
  strapRoom = ribbonW;

  /**
   * The shape the strap is dropped in: out of the crimp, up and round to the left in a wide loop,
   * crossing itself once on the way back the way a put-down lanyard does. Given in card heights
   * from the crimp, with the card's up as up. It's scaled until it's exactly the strap's length.
   */
  const dropShape: [number, number][] = [
    [-0.02, 0.12],
    [-0.12, 0.42],
    [-0.42, 0.66],
    [-0.9, 0.7],
    [-1.35, 0.5],
    [-1.55, 0.12],
    [-1.4, -0.24],
    [-1.0, -0.36],
    [-0.62, -0.18],
    [-0.42, 0.18],
    [-0.18, 0.46],
    [0.1, 0.5],
    [0.2, 0.28],
    [0.02, 0.12],
  ];
  {
    const a = toWorld(-endOffset, endTop);
    const b = toWorld(endOffset, endTop);
    const pathAt = (k: number) => {
      const points = [new THREE.Vector3(a.x, a.y, 0)];
      for (const [sx, sy] of dropShape) {
        const w = toWorld(sx * cardH * k, endTop + sy * cardH * k);
        points.push(new THREE.Vector3(w.x, w.y, 0));
      }
      points.push(new THREE.Vector3(b.x, b.y, 0));
      return new THREE.CatmullRomCurve3(points, false, 'centripetal');
    };
    // Grow or shrink the shape until its length matches the strap's.
    let lo = 0.2;
    let hi = 4;
    for (let i = 0; i < 30; i++) {
      const mid = (lo + hi) / 2;
      if (pathAt(mid).getLength() < totalLength) lo = mid;
      else hi = mid;
    }
    const path = pathAt((lo + hi) / 2);
    for (let i = 0; i < n; i++) {
      const p = path.getPointAt(i / (n - 1));
      px[i] = p.x;
      py[i] = p.y;
    }
  }
  ox.set(px);
  oy.set(py);

  /** Keep a point of strap on the sheet, so it's never cut off at its edge. */
  const keepOnSheet = (i: number) => {
    const m = ribbonW * 0.6;
    px[i] = within(px[i], m, sheetW - m);
    py[i] = within(py[i], -sheetH + m, -m);
  };

  // The first two points of each strand are fixed to the crimp, so both leave it straight up the
  // card, the way they're sewn in.
  const pinEnds = () => {
    const pins: [number, number, number][] = [
      [0, -endOffset, endTop],
      [1, -endOffset, endTop + segment],
      [n - 2, endOffset, endTop + segment],
      [n - 1, endOffset, endTop],
    ];
    for (const [i, lx, ly] of pins) {
      const w = toWorld(lx, ly);
      px[i] = ox[i] = w.x;
      py[i] = oy[i] = w.y;
    }
  };
  pinEnds();

  // Pulling: whatever leads, each point behind it follows the one in front, kept exactly a
  // segment away if the strap between them has gone taut. One sweep keeps the whole length exact
  // however far the pull, the way a dragged lanyard trails behind the hand.
  const follow = (from: number, to: number) => {
    const dir = to > from ? 1 : -1;
    for (let j = from + dir; j !== to + dir; j += dir) {
      const lead = j - dir;
      const dx = px[j] - px[lead];
      const dy = py[j] - py[lead];
      const d = Math.hypot(dx, dy);
      if (d <= segment) continue;
      px[j] = px[lead] + (dx / d) * segment;
      py[j] = py[lead] + (dy / d) * segment;
    }
  };
  // With both ends led by the card, the two strands meet somewhere round the loop, so a few
  // passes from each end let them agree.
  const drawIn = () => {
    for (let k = 0; k < 4; k++) {
      follow(1, n - 2);
      follow(n - 2, 1);
    }
  };

  // The strap's print and weave.
  // The print is dyed into ribbed polyester, so fine ribs run along the strap, light and dark,
  // over the artwork. That, with the weave below, is what makes it read as cloth, not plastic.
  let printMap: THREE.Texture | null = null;
  if (strapImage) {
    const rib = document.createElement('canvas');
    rib.width = strapImage.naturalWidth;
    rib.height = strapImage.naturalHeight;
    const ctx = rib.getContext('2d')!;
    ctx.drawImage(strapImage, 0, 0);
    const pitch = rib.height / 24;
    const ribDark = readValue('--lanyard-rib-dark');
    const ribLight = readValue('--lanyard-rib-light');
    for (let y = 0; y < rib.height; y += pitch) {
      ctx.fillStyle = ribDark;
      ctx.fillRect(0, y, rib.width, pitch * 0.35);
      ctx.fillStyle = ribLight;
      ctx.fillRect(0, y + pitch * 0.5, rib.width, pitch * 0.25);
    }
    printMap = new THREE.CanvasTexture(rib);
    printMap.colorSpace = THREE.SRGBColorSpace;
    printMap.anisotropy = anisotropy;
  }
  const tileRatio = strapImage ? strapImage.naturalWidth / strapImage.naturalHeight : 4;
  if (printMap) printMap.wrapS = THREE.RepeatWrapping;
  const weave = weaveTexture();
  // About three threads across a millimetre, scaled to the strap on screen.
  weave.repeat.set(tileRatio * 2.5, 2.5);
  const ribbonMaterial = new THREE.MeshPhysicalMaterial({
    color: printMap ? 0xffffff : new THREE.Color(readValue('--lanyard-color')),
    map: printMap,
    roughness: 0.9,
    normalMap: weave,
    normalScale: new THREE.Vector2(0.9, 0.9),
    // Polyester webbing has a soft sheen along its threads, tinted by its own dye.
    sheen: 1,
    sheenRoughness: 0.5,
    sheenColor: new THREE.Color(readValue('--lanyard-sheen')),
    side: THREE.DoubleSide,
  });

  // The strap mesh: three columns across, so the webbing can cup very slightly, the way woven
  // tape never lies perfectly flat.
  const columns = [0, 0.5, 1];
  const cup = [-0.22, 0, 0.22];
  const perSegment = 3;
  const samples = (n - 1) * perSegment + 1;
  const cols = columns.length;
  const ribbonGeometry = new THREE.BufferGeometry();
  const rPos = new Float32Array(samples * cols * 3);
  const rNormal = new Float32Array(samples * cols * 3);
  const rUv = new Float32Array(samples * cols * 2);
  const index: number[] = [];
  for (let s = 0; s < samples - 1; s++) {
    for (let c = 0; c < cols - 1; c++) {
      const a = s * cols + c;
      const b = a + cols;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  ribbonGeometry.setIndex(index);
  ribbonGeometry.setAttribute('position', new THREE.BufferAttribute(rPos, 3));
  ribbonGeometry.setAttribute('normal', new THREE.BufferAttribute(rNormal, 3));
  ribbonGeometry.setAttribute('uv', new THREE.BufferAttribute(rUv, 2));
  const ribbon = new THREE.Mesh(ribbonGeometry, ribbonMaterial);
  ribbon.castShadow = true;
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  // The strap's own shade on the paper: a copy of it, a little wider, a hair down and to the
  // right of it, soft at both edges. The sun's shadow map can't see a strap this close to the paper.
  const shadeAlpha = document.createElement('canvas');
  shadeAlpha.width = 1;
  shadeAlpha.height = 64;
  {
    const ctx = shadeAlpha.getContext('2d')!;
    const g = ctx.createLinearGradient(0, 0, 0, 64);
    g.addColorStop(0, 'black');
    g.addColorStop(0.4, 'white');
    g.addColorStop(0.6, 'white');
    g.addColorStop(1, 'black');
    ctx.fillStyle = g;
    ctx.fillRect(0, 0, 1, 64);
  }
  const shadeGeometry = new THREE.BufferGeometry();
  const sPos = new Float32Array(samples * 2 * 3);
  const sUv = new Float32Array(samples * 2 * 2);
  const shadeIndex: number[] = [];
  for (let s = 0; s < samples - 1; s++) {
    const a = s * 2;
    shadeIndex.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);
    sUv.set([0, 1, 0, 0], s * 4);
  }
  sUv.set([0, 1, 0, 0], (samples - 1) * 4);
  shadeGeometry.setIndex(shadeIndex);
  shadeGeometry.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  shadeGeometry.setAttribute('uv', new THREE.BufferAttribute(sUv, 2));
  const shade = new THREE.Mesh(
    shadeGeometry,
    new THREE.MeshBasicMaterial({
      color: new THREE.Color(readValue('--color-text')),
      alphaMap: new THREE.CanvasTexture(shadeAlpha),
      transparent: true,
      opacity: readNumber('--lanyard-shade-opacity'),
      depthWrite: false,
    }),
  );
  shade.frustumCulled = false;
  scene.add(shade);
  const shadeSpread = 1.5;
  // Down on screen is down in y here, so the CSS-style offset flips.
  const shadeShift = { x: readLength('--lanyard-shade-x'), y: -readLength('--lanyard-shade-y') };

  // The half twists: how far the strap has turned over at a point along it, from 0 to π each.
  const twistHalf = (LANYARD_TWIST_LENGTH * ribbonW) / 2 / totalLength;
  const twistAt = (u: number) => {
    let t = 0;
    for (const c of LANYARD_TWISTS) t += Math.PI * smoothstep(u, c - twistHalf, c + twistHalf);
    return t;
  };

  const curvePoints = Array.from({ length: n }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(curvePoints, false, 'centripetal');
  const sampleX = new Float32Array(samples);
  const sampleY = new Float32Array(samples);
  const p = new THREE.Vector3();
  const tangent = new THREE.Vector3();

  function updateRibbonMesh() {
    // Near the crimp the strap rises to meet it, and follows the card up when it's lifted.
    const endZ = restZ + lift.value + thick / 2 + crimpDepth / 2;
    const rise = 4;
    for (let i = 0; i < n; i++) {
      const fromEnd = Math.min(i, n - 1 - i);
      const k = fromEnd < rise ? 1 - fromEnd / rise : 0;
      // Each point a hair higher than the last, so where the strap crosses itself one strand lies
      // cleanly over the other.
      const z = 0.4 + (i / n) * 1.2 + (endZ - 0.4) * k * k;
      curvePoints[i].set(px[i], py[i], z);
    }
    let along = 0;
    for (let s = 0; s < samples; s++) {
      const t = s / (samples - 1);
      curve.getPoint(t, p);
      curve.getTangent(t, tangent);
      const len = Math.hypot(tangent.x, tangent.y) || 1;
      const tx = tangent.x / len;
      const ty = tangent.y / len;
      if (s > 0) along += Math.hypot(p.x - sampleX[s - 1], p.y - sampleY[s - 1]);
      sampleX[s] = p.x;
      sampleY[s] = p.y;
      // Turning over: the strap's width shrinks to its edge and comes back the other side up.
      const turn = twistAt(t);
      const ct = Math.cos(turn);
      const st = Math.sin(turn);
      const face = Math.sign(ct) || 1;
      const span = Math.max(Math.abs(ct), 0.05) * face;
      // Across the strap, flat on the paper.
      const ax = -ty;
      const ay = tx;
      const u = along / (ribbonW * tileRatio);
      for (let c = 0; c < cols; c++) {
        const off = (columns[c] - 0.5) * ribbonW * span;
        const o = (s * cols + c) * 3;
        rPos[o] = p.x + ax * off;
        rPos[o + 1] = p.y + ay * off;
        // A turned strap stands up a little at its edge.
        rPos[o + 2] = p.z + Math.abs(st) * (columns[c] - 0.5) * ribbonW * 0.12 * face;
        // The face's normal tips sideways as it turns, and the cupping tips it at the edges.
        const tip = turn + cup[c] * face;
        rNormal[o] = -ax * Math.sin(tip);
        rNormal[o + 1] = -ay * Math.sin(tip);
        rNormal[o + 2] = Math.cos(tip);
        const q = (s * cols + c) * 2;
        rUv[q] = u;
        // The print's top edge runs along the strap's left side as it travels, so the lettering
        // reads forwards. Both sides are printed, so the far side isn't mirrored either.
        rUv[q + 1] = face > 0 ? columns[c] : 1 - columns[c];
      }
      const so = s * 6;
      const sw = (ribbonW / 2) * Math.max(Math.abs(ct), 0.2) + shadeSpread;
      sPos[so] = p.x + ax * sw + shadeShift.x;
      sPos[so + 1] = p.y + ay * sw + shadeShift.y;
      sPos[so + 2] = 0.05;
      sPos[so + 3] = p.x - ax * sw + shadeShift.x;
      sPos[so + 4] = p.y - ay * sw + shadeShift.y;
      sPos[so + 5] = 0.05;
    }
    ribbonGeometry.attributes.position.needsUpdate = true;
    ribbonGeometry.attributes.normal.needsUpdate = true;
    ribbonGeometry.attributes.uv.needsUpdate = true;
    shadeGeometry.attributes.position.needsUpdate = true;
  }

  // Interaction state
  // Both kinds keep where under the pointer they were picked up, so nothing jumps to centre on it.
  type Grab = { kind: 'card' | 'ribbon'; index: number; dx: number; dy: number };
  let grab: Grab | null = null;
  let pending: { x: number; y: number; target: Grab } | null = null;
  let hover: { x: number; y: number } | null = null;
  let pointer = { x: 0, y: 0 };
  let lastMove = { x: 0, y: 0, t: 0 };
  let dragSpeed = { x: 0, y: 0 };

  // The last place a pointer was on screen, so a wheel pan, which sends no moves, can still work
  // out where on the sheet the pointer now is.
  let client = { clientX: 0, clientY: 0 };
  const toPaper = (e: { clientX: number; clientY: number }) => {
    client = { clientX: e.clientX, clientY: e.clientY };
    const r = (box ??= canvas.getBoundingClientRect());
    // The canvas sits inside a scaled sheet, so measure against its drawn size.
    const x = viewX - viewW / 2 + ((e.clientX - r.left) / r.width) * viewW;
    const y = viewY + viewH / 2 - ((e.clientY - r.top) / r.height) * viewH;
    return { x, y };
  };

  const onCard = (x: number, y: number) => {
    const l = toCard(x, y);
    const s = scale.value;
    return Math.abs(l.x) <= (cardW / 2) * s && Math.abs(l.y) <= (cardH / 2) * s ? l : null;
  };

  const onRibbon = (x: number, y: number) => {
    let best = -1;
    let bestD = (ribbonW / 2 + 4) ** 2;
    for (let s = 0; s < samples; s++) {
      const d = (sampleX[s] - x) ** 2 + (sampleY[s] - y) ** 2;
      if (d < bestD) {
        bestD = d;
        best = s;
      }
    }
    if (best < 0) return -1;
    return clamp(Math.round(best / perSegment), 2, n - 3);
  };

  function hitTest(x: number, y: number): Grab | null {
    if (onCard(x, y)) return { kind: 'card', index: -1, dx: card.x - x, dy: card.y - y };
    const i = onRibbon(x, y);
    return i >= 0 ? { kind: 'ribbon', index: i, dx: px[i] - x, dy: py[i] - y } : null;
  }

  // The canvas takes no clicks, so everything under it still works.
  // Presses are caught on the viewport on their way down instead, and the card takes only the
  // ones that land on it or the strap. Prints, links and buttons keep theirs, even where the card
  // lies underneath them.
  let pressed = -1;
  // While the sheet pans under a resting pointer, the browser sends it moves. The card sliding
  // under it shouldn't lean and draw every frame of the pan, so hover ignores moves until the pan
  // has been still a moment.
  let quietUntil = 0;
  const viewCursor = view.viewport.style.cursor;
  // Pointers already down on the sheet and not holding the card. A second finger joining a pan is
  // the start of a pinch, so the card leaves it to the sheet even when it lands on the card.
  const others = new Set<number>();
  view.viewport.addEventListener(
    'pointerdown',
    (e) => {
      const free = e.button === 0 && pressed < 0 && others.size === 0;
      const pt = toPaper(e);
      const target = free && !(e.target as Element).closest(NOT_THE_CARD) ? hitTest(pt.x, pt.y) : null;
      if (!target) {
        if (e.pointerId !== pressed) others.add(e.pointerId);
        return;
      }
      try {
        view.viewport.setPointerCapture(e.pointerId);
      } catch {
        // The pointer is already gone, so its release may never arrive. Leave it to the sheet.
        return;
      }
      // Cancelling the press tells the sheet underneath not to pan. It isn't stopped, so the sheet
      // still halts its glide.
      e.preventDefault();
      pressed = e.pointerId;
      pending = { x: e.clientX, y: e.clientY, target };
      pointer = pt;
      lastMove = { x: pt.x, y: pt.y, t: performance.now() };
      wake();
    },
    { capture: true },
  );

  window.addEventListener('pointermove', (e) => {
    // Only the pointer holding the card moves it. Any other just leans the card on hover.
    if (pressed >= 0 && e.pointerId !== pressed) return;
    if (pressed < 0 && !view.viewport.contains(e.target as Node)) return;
    const pt = toPaper(e);
    pointer = pt;
    if (pending && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) >= CARD_DRAG_THRESHOLD) {
      grab = pending.target;
      pending = null;
      hover = null;
      if (grab.kind === 'card') {
        lift.target = liftHeight;
        scale.target = liftScale;
      }
      view.viewport.style.cursor = 'grabbing';
    }
    if (grab) {
      const now = performance.now();
      const dt = Math.max(1, now - lastMove.t);
      // Smooth the speed a little so one jittery event doesn't flick the card.
      dragSpeed.x = dragSpeed.x * 0.6 + ((pt.x - lastMove.x) / dt) * 0.4;
      dragSpeed.y = dragSpeed.y * 0.6 + ((pt.y - lastMove.y) / dt) * 0.4;
      lastMove = { x: pt.x, y: pt.y, t: now };
    } else if (!pending) {
      if (performance.now() < quietUntil) return;
      const was = hover;
      const free = !(e.target as Element).closest(NOT_THE_CARD);
      hover = free ? onCard(pt.x, pt.y) : null;
      const cursor = hover || (free && onRibbon(pt.x, pt.y) >= 0) ? 'grab' : viewCursor;
      if (view.viewport.style.cursor !== cursor) view.viewport.style.cursor = cursor;
      // Moving about the rest of the sheet draws nothing.
      if (!was && !hover) return;
    }
    wake();
  });

  /** Move a carried card under the pointer, keeping all of it on the sheet whichever way it's turned. */
  const carryCard = (g: { dx: number; dy: number }) => fitCard(pointer.x + g.dx, pointer.y + g.dy);

  const release = (e: PointerEvent) => {
    others.delete(e.pointerId);
    if (e.pointerId !== pressed) return;
    pressed = -1;
    if (view.viewport.hasPointerCapture(e.pointerId)) view.viewport.releasePointerCapture(e.pointerId);
    if (grab?.kind === 'card') {
      // A quick flick can end before a frame has drawn, so put the card where it was let go.
      carryCard(grab);
      lift.target = 0;
      scale.target = 1;
    }
    grab = null;
    pending = null;
    dragSpeed = { x: 0, y: 0 };
    view.viewport.style.cursor = viewCursor;
    wake();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  // A release outside the window may never arrive, but losing the capture always does.
  view.viewport.addEventListener('lostpointercapture', release);
  window.addEventListener('resize', () => (box = null));
  window.addEventListener('scroll', () => (box = null), { capture: true, passive: true });
  view.viewport.addEventListener('pointerleave', () => {
    if (grab || !hover) return;
    hover = null;
    wake();
  });

  // Physics. The strap steps at a fixed rate so it behaves the same at any frame rate.
  const STEP = 1 / 120;
  let carry = 0;

  function stepRibbon(settling = false) {
    const held = grab?.kind === 'ribbon' ? grab.index : -1;
    const holdX = pointer.x + (grab?.dx ?? 0);
    const holdY = pointer.y + (grab?.dy ?? 0);
    // A strap on a desk has almost no momentum: friction stops it as soon as nothing pulls it.
    // So there's no velocity here. A point moves only when the strap beside it is pulled taut,
    // and the slack parts stay exactly where they lie.
    let fastest = 0;
    ox.set(px);
    oy.set(py);
    if (held > 0) {
      px[held] = holdX;
      py[held] = holdY;
    }
    const ex0 = px[0], ey0 = py[0], ex1 = px[n - 1], ey1 = py[n - 1];
    if (held > 0) {
      // The strap leads, out to both its ends. The card is then towed after them, below.
      follow(held, 0);
      follow(held, n - 1);
    } else if (grab?.kind === 'card') {
      pinEnds();
      drawIn();
    }
    const tow = !settling && held > 0;

    // Then, with the ends held where they are: webbing doesn't squash. It has no limit on how
    // tightly it turns, because where flat webbing can't curve any tighter it creases over instead.
    const weight = (i: number) => (i === held || i <= 1 || i >= n - 2 ? 0 : 1);
    for (let k = 0; k < LANYARD_ITERATIONS; k++) {
      for (let i = 0; i < n - 1; i++) {
        const dx = px[i + 1] - px[i];
        const dy = py[i + 1] - py[i];
        const d = Math.hypot(dx, dy) || 0.0001;
        if (d >= segment * LANYARD_SQUASH) continue;
        const wa = weight(i);
        const wb = weight(i + 1);
        if (wa + wb === 0) continue;
        const diff = (d - segment * LANYARD_SQUASH) / d / (wa + wb);
        px[i] += dx * diff * wa;
        py[i] += dy * diff * wa;
        px[i + 1] -= dx * diff * wb;
        py[i + 1] -= dy * diff * wb;
      }
      for (let i = 2; i < n - 2; i++) keepOnSheet(i);
    }

    if (tow) {
      // Where the strap dragged the crimp to. The card's middle follows at its fixed distance
      // behind it, which also turns the card to face the pull.
      const mx = (px[0] + px[n - 1]) / 2;
      const my = (py[0] + py[n - 1]) / 2;
      const moved = Math.hypot(mx - (ex0 + ex1) / 2, my - (ey0 + ey1) / 2);
      if (moved > 0.01) {
        let dx = card.x - mx;
        let dy = card.y - my;
        const d = Math.hypot(dx, dy) || 1;
        dx /= d;
        dy /= d;
        // The crimp sits straight up the card from its middle, so the card's up points at it.
        card.angle = Math.atan2(dx, -dy);
        // It stays on the canvas, the same as a carried card.
        fitCard(mx + dx * endTop, my + dy * endTop);
        fastest = Math.max(fastest, moved);
      }
    }
    pinEnds();
    // A card stopped at the canvas edge leaves its ends behind the pull. The strap can't stretch
    // to reach, so it's drawn back from both ends, and the held point lags the pointer.
    if (held > 0) drawIn();
    for (let i = 2; i < n - 2; i++) fastest = Math.max(fastest, Math.abs(px[i] - ox[i]) + Math.abs(py[i] - oy[i]));
    return fastest;
  }

  function stepSprings(dt: number) {
    // Lean: with the drag speed while carried, towards the pointer while hovered, flat otherwise.
    let tx = 0;
    let ty = 0;
    if (grab?.kind === 'card') {
      // The speed fades with time, so a card held still settles flat even with no new pointer moves.
      const fade = Math.exp((-dt * 1000) / ID_CARD_DRAG_TILT_FADE);
      dragSpeed.x *= fade;
      dragSpeed.y *= fade;
      // The speed is across the screen, but the lean turns with the card, so turn it into the card's own axes.
      const c = Math.cos(-card.angle);
      const s = Math.sin(-card.angle);
      const vx = dragSpeed.x * c - dragSpeed.y * s;
      const vy = dragSpeed.x * s + dragSpeed.y * c;
      ty = clamp(vx * ID_CARD_DRAG_TILT_PER_SPEED, -ID_CARD_DRAG_TILT_MAX, ID_CARD_DRAG_TILT_MAX);
      tx = clamp(-vy * ID_CARD_DRAG_TILT_PER_SPEED, -ID_CARD_DRAG_TILT_MAX, ID_CARD_DRAG_TILT_MAX);
    } else if (hover && !grab) {
      const l = toCard(pointer.x, pointer.y);
      tx = -clamp(l.y / (cardH / 2), -1, 1) * ID_CARD_HOVER_TILT;
      ty = clamp(l.x / (cardW / 2), -1, 1) * ID_CARD_HOVER_TILT;
    }
    leanX.target = rad(tx);
    leanY.target = rad(ty);
    const springs = [lift, scale, leanX, leanY];
    for (const s of springs) {
      if (reduced) s.snap();
      else s.step(dt, CARD_SPRING.stiffness, CARD_SPRING.damping);
    }
    // The paper stops a dropped card, which bounces back up a little.
    if (lift.value < 0) {
      lift.value = 0;
      lift.velocity = -lift.velocity * ID_CARD_BOUNCE;
    }
    return springs.some((s) => !s.settled);
  }

  function place() {
    // A card can't lean into the paper, so leaning raises it until its lowest corner clears it.
    const clearance =
      (Math.abs(Math.sin(leanX.value)) * cardH + Math.abs(Math.sin(leanY.value)) * cardW) * 0.5 * scale.value;
    cardRoot.position.set(card.x, card.y, restZ + lift.value + clearance);
    cardRoot.rotation.z = card.angle;
    cardLean.rotation.set(leanX.value, leanY.value, 0);
    cardLean.scale.setScalar(scale.value);
    const up = clamp(lift.value / liftHeight, 0, 1);
    for (const s of [contactShadow, liftedShadow]) {
      s.position.x = card.x;
      s.position.y = card.y;
      s.rotation.z = card.angle;
      s.scale.setScalar(scale.value);
    }
    (contactShadow.material as THREE.MeshBasicMaterial).opacity = 1 - up;
    (liftedShadow.material as THREE.MeshBasicMaterial).opacity = up;
    sun.target.position.set(card.x, card.y, 0);
    // From above and a little left, the direction the lifted prints' shadow implies.
    sun.position.set(card.x - 0.2 * SUN_REACH, card.y + 0.55 * SUN_REACH, SUN_REACH);
    // Only the clip casts onto the floor, so it only needs to lie under the card. A floor the size
    // of the canvas would run the shadow lookup over every pixel of it, every frame.
    floor.position.set(card.x, card.y, 0);
    floor.scale.set(fitH * 2, fitH * 2, 1);
    // The canvas follows the card and strap.
    frameView();
    updateRibbonMesh();
  }

  function draw() {
    renderer.render(scene, camera);
  }

  // Draw only while something moves.
  let raf = 0;
  let last = 0;
  let stale = false;
  function frame(now: number) {
    raf = 0;
    // A frame's timestamp is when the frame began, which can be before the wake that asked for it,
    // so the gap is kept from going negative and leaving the strap owing time it never steps off.
    const dt = clamp((now - last) / 1000, 0, 0.05) || STEP;
    last = now;
    carry += dt;
    // A carried card moves first, so the strap's sewn ends are pinned to where it is now rather
    // than where it was last frame.
    if (grab?.kind === 'card') carryCard(grab);
    let fastest = 0;
    while (carry >= STEP) {
      fastest = Math.max(fastest, stepRibbon());
      carry -= STEP;
    }
    const ribbonMoving = fastest > 0.01 || grab?.kind === 'ribbon';
    const moving = ribbonMoving || stepSprings(dt);
    place();
    // Everything has stopped, so the canvas shrinks back round it.
    if (!moving) frameView(true);
    // Off screen the strap still settles, but nobody would see it drawn.
    stale = !onScreen();
    if (!stale) draw();
    if (moving) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  // A pan moves the canvas with the sheet and needs nothing from here. A pinch changes how many
  // pixels the card needs, but the browser scales the canvas with the sheet meanwhile, so the
  // buffer is only remade, sharp at the new size, once the pinch has stopped.
  let sharpen = 0;
  view.onChange(() => {
    quietUntil = performance.now() + ID_CARD_PAN_QUIET;
    box = null;
    if (grab) {
      // A wheel pan slides the sheet from under a carried card, so it's moved back under the pointer.
      pointer = toPaper(client);
      wake();
    } else if (hover) {
      // The sheet moved away from under the pointer, so the card stops leaning towards it.
      hover = null;
      wake();
    }
    // A card that settled off screen is drawn once it comes back into view.
    if (stale && !raf && onScreen()) {
      stale = false;
      draw();
    }
    if (pixelRatio() === ratio) return;
    clearTimeout(sharpen);
    sharpen = window.setTimeout(() => {
      ratio = pixelRatio();
      if (frameView(false, true)) draw();
    }, ID_CARD_PAN_QUIET);
  });

  // A font size change resizes the sheet, which is sized in rem, and can leave the card and strap
  // past its new edges, so they're brought back inside. The strap then settles round the moved card.
  // The observer also reports once when it starts, and the strap has already settled by then.
  let sheetSize = `${view.sheet.offsetWidth}x${view.sheet.offsetHeight}`;
  const refit = () => {
    const size = `${view.sheet.offsetWidth}x${view.sheet.offsetHeight}`;
    if (size === sheetSize) return;
    sheetSize = size;
    measureSheet();
    fitCard(card.x, card.y);
    pinEnds();
    for (let i = 2; i < n - 2; i++) keepOnSheet(i);
    drawIn();
    for (let i = 0; i < 40; i++) stepRibbon(true);
    place();
    frameView(true, true);
    wake();
  };
  new ResizeObserver(refit).observe(view.sheet);

  // Let the strap settle on the paper before it's first drawn, so it doesn't move on its own
  // when the page opens.
  for (let i = 0; i < 400; i++) stepRibbon(true);
  ox.set(px);
  oy.set(py);

  wake();
}
