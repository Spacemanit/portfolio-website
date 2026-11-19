// The club ID card on its lanyard, as a live 3D object lying on the paper. The card is a thin
// slab of white PVC with the print under a glossy laminate, so a leaning card catches the light
// and a flat one shows its print. The lanyard is satin tape.
//
// Both move like things on a desk. The card is a flat body with speed and spin: held by a corner
// it swings round behind the hand, and thrown it slides on and slows to a stop. The strap is a
// chain of points with a little momentum and a lot of drag, stiff enough to bend in wide loops.
// Once everything has gone still it stops drawing.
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
  ID_CARD_ANTIALIAS_BELOW,
  ID_CARD_ASPECT,
  ID_CARD_BOUNCE,
  ID_CARD_CORNER,
  ID_CARD_DRAG_SMOOTHING,
  ID_CARD_DRAG_TILT_FADE,
  ID_CARD_DRAG_TILT_MAX,
  ID_CARD_DRAG_TILT_PER_SPEED,
  ID_CARD_EDGE_BOUNCE,
  ID_CARD_EDGE_ROUGHNESS,
  ID_CARD_FOV,
  ID_CARD_FRAME_GAP_MAX,
  ID_CARD_FRAME_GAP_MIN,
  ID_CARD_FRICTION,
  ID_CARD_HELD_SPIN_SMOOTHING,
  ID_CARD_HELD_STILL,
  ID_CARD_HELD_TURN,
  ID_CARD_HOVER_TILT,
  ID_CARD_LIFT,
  ID_CARD_MAX_BUFFER_PIXELS,
  ID_CARD_MAX_PIXEL_RATIO,
  ID_CARD_MAX_PIXEL_RATIO_TOUCH,
  ID_CARD_MAX_SPEED,
  ID_CARD_MAX_SPIN,
  ID_CARD_MAX_STEPS_PER_FRAME,
  ID_CARD_PAN_QUIET,
  ID_CARD_PIXEL_RATIO_FLOOR,
  ID_CARD_PIXEL_RATIO_STEP,
  ID_CARD_QUICK_FRAME_COUNT,
  ID_CARD_RATIO_SETTLE_FRAMES,
  ID_CARD_ROUGHNESS,
  ID_CARD_SLEEP_AFTER,
  ID_CARD_SLEEP_LIMIT,
  ID_CARD_SLEEP_SPEED,
  ID_CARD_SLOT,
  ID_CARD_SLOW_FRAME,
  ID_CARD_SLOW_FRAME_COUNT,
  ID_CARD_SLOW_FRAME_RATIO,
  ID_CARD_SPIN_FRICTION,
  ID_CARD_STEPS_PER_SECOND,
  ID_CARD_SUN,
  ID_CARD_THROW_SPIN,
  ID_CARD_THROW_WINDOW,
  ID_CARD_VIEW_BLOCK,
  ID_CARD_VIEW_SPARE,
  LANYARD_EDGE_EASE,
  LANYARD_EDGE_RADIUS,
  LANYARD_EDGE_TILT,
  LANYARD_GRIP,
  LANYARD_ITERATIONS,
  LANYARD_KEEP,
  LANYARD_LENGTH,
  LANYARD_MAX_TURN,
  LANYARD_POINTS,
  LANYARD_RESETTLE_STEPS,
  LANYARD_ROUGHNESS,
  LANYARD_SETTLE_STEPS,
  LANYARD_SLACK,
  LANYARD_SPREAD,
  LANYARD_SPREAD_STRENGTH,
  LANYARD_SPRING_BACK,
} from '../../config/id-card';

interface Options {
  /** The card front exported from Figma. */
  front: string;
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

const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;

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

/**
 * What the plastic and the metal reflect. Real product shots are lit with a few soft boxes in a
 * dark room, so a glossy surface only shines where a box is reflected and keeps its true colour
 * everywhere else. A flat card looking straight up sees the dark ceiling, so its print reads
 * clean. Lean it and a window slides across. Built in code, so there's no image to download.
 */
function studioEnvironment(pmrem: THREE.PMREMGenerator, forMetal = false) {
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
  const target = pmrem.fromScene(room, 0.02);
  plane.dispose();
  glowMap.dispose();
  materials.forEach((m) => m.dispose());
  return target;
}

function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    // Loaded isn't decoded: without this the card front can decode on the main thread the first
    // time it's uploaded. Safari sometimes rejects decode() on a good image, so a failure still
    // resolves rather than leaving the card blank.
    img.onload = () =>
      img
        .decode()
        .catch(() => {})
        .then(() => resolve(img));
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
  // Read live, like the rest of the site, so turning reduced motion on takes effect straight away.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMotion.matches;
  reduceMotion.addEventListener('change', () => (reduced = reduceMotion.matches));

  const [frontImage, strapImage] = await Promise.all([
    loadImage(options.front).catch(() => null),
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
  // Multisampling costs four times the buffer memory, and dense screens don't need it.
  const antialias = devicePixelRatio < ID_CARD_ANTIALIAS_BELOW;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  // No tone mapping: the print must come out in the exact colours it was designed in, and every
  // tone curve shifts them, darkening the near-blacks most. The soft boxes are dim enough that
  // nothing clips into a flat white patch without one.
  renderer.toneMapping = THREE.NoToneMapping;
  const anisotropy = renderer.capabilities.getMaxAnisotropy();

  const scene = new THREE.Scene();
  // One generator for both reflection maps, released once the second is made.
  const pmrem = new THREE.PMREMGenerator(renderer);
  let studio = studioEnvironment(pmrem);
  scene.environment = studio.texture;
  const camera = new THREE.PerspectiveCamera(ID_CARD_FOV, 1, 1, 10);

  // Direct light. In three.js a light of strength π lights a surface facing it to exactly its own
  // colour, so these two add up to about π on the flat card: the print shows the colours it was
  // designed in. The sun comes from above and a little left, the direction the lifted prints'
  // shadow implies. It's a direction, so it never needs to follow the card. Nothing casts a live
  // shadow: every shadow here is drawn once into a texture, which costs no extra pass per frame.
  scene.add(new THREE.AmbientLight(0xffffff, Math.PI * 0.6));
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI * 0.46);
  sun.position.set(ID_CARD_SUN.x, ID_CARD_SUN.y, ID_CARD_SUN.z);
  scene.add(sun);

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
  // A slow device lowers the cap (see judge), and it climbs back to this once frames are quick again.
  const ratioCeiling = matchMedia('(pointer: coarse)').matches ? ID_CARD_MAX_PIXEL_RATIO_TOUCH : ID_CARD_MAX_PIXEL_RATIO;
  let ratioCap = ratioCeiling;
  const pixelRatio = () => Math.min(devicePixelRatio * (view.state().scale || 1), ratioCap);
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

  /** What the canvas has to hold, as drawn: [minX, maxX, minY, maxY] in world units. */
  let cardRoom = 0;
  let strapRoom = 0;
  const content = () => {
    let x0 = shown.x - cardRoom;
    let x1 = shown.x + cardRoom;
    let y0 = shown.y - cardRoom;
    let y1 = shown.y + cardRoom;
    for (let i = 0; i < n; i++) {
      x0 = Math.min(x0, shownX[i] - strapRoom);
      x1 = Math.max(x1, shownX[i] + strapRoom);
      y0 = Math.min(y0, shownY[i] - strapRoom);
      y1 = Math.max(y1, shownY[i] + strapRoom);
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
      // Never past what the GPU can hold, in width or in total memory. A bigger box draws a little
      // softer instead.
      const r = Math.min(ratio, maxBuffer / Math.max(w, h), Math.sqrt(ID_CARD_MAX_BUFFER_PIXELS / (w * h)));
      // The buffer is sized in device pixels here, rounded to the nearest, because three.js would
      // round down and leave it a fraction smaller than the canvas, which the browser then resamples.
      // The canvas's CSS size is set just above.
      renderer.setPixelRatio(1);
      renderer.setSize(Math.round(w * r), Math.round(h * r), false);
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
  // Printed PVC under a glossy laminate, which is all the light sees. One smooth layer, not a
  // satin print under a separate clear coat: it looks the same from above and costs half the
  // shading. The card never turns over, so its underside is the body's plain white plastic.
  const plastic = (map: THREE.Texture | null) =>
    new THREE.MeshStandardMaterial({ color: map ? 0xffffff : pvc, map, roughness: ID_CARD_ROUGHNESS });
  const frontMaterial = plastic(frontImage ? imageTexture(frontImage) : null);
  // The cut edge is the PVC core: white, a little less glossy than the faces.
  const edgeMaterial = new THREE.MeshStandardMaterial({ color: pvc, roughness: ID_CARD_EDGE_ROUGHNESS });

  const bodyMesh = new THREE.Mesh(bodyGeometry, edgeMaterial);
  const frontMesh = new THREE.Mesh(faceGeometry, frontMaterial);
  frontMesh.position.z = thick / 2 + 0.02;

  // The clip: a steel split ring through the slot, and the crimp the strap's two ends are sewn
  // into. The ring stands steeply through the slot, so half of it is under the card.
  // Polished nickel, with its own brighter room to reflect.
  const metal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(readValue('--id-card-metal')),
    metalness: 1,
    roughness: 0.25,
  });
  let metalStudio = studioEnvironment(pmrem, true);
  metal.envMap = metalStudio.texture;
  pmrem.dispose();
  const ringR = slotW * 0.3;
  const ringTube = Math.max(1.1, cardW * 0.0075);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(ringR, ringTube, 12, 48), metal);
  ring.rotation.x = rad(72);
  ring.position.set(0, slotY + slotH * 0.15, 0);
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

  // Group order: position and turn on the paper, then the lean, then the card itself. The lean
  // pivots on the card's middle.
  const cardRoot = new THREE.Group();
  const cardLean = new THREE.Group();
  cardLean.add(bodyMesh, frontMesh, ring, crimp, eye);
  cardRoot.add(cardLean);
  scene.add(cardRoot);

  // Shadows drawn once: a tight one for the card at rest, and the prints' lifted shadow, which
  // fades in as the card rises.
  const pad = 80;
  const shadowZ = 2;
  const shadowPlane = (layers: Shadow[], w = cardW, h = cardH, r = corner) => {
    const mesh = new THREE.Mesh(
      new THREE.PlaneGeometry(w + pad * 2, h + pad * 2),
      new THREE.MeshBasicMaterial({ map: shadowTexture(w, h, r, layers, pad), transparent: true, depthWrite: false }),
    );
    // Above the strap, so a lifted card shades the strap under it as well as the paper.
    mesh.position.z = shadowZ;
    mesh.renderOrder = 1;
    scene.add(mesh);
    return mesh;
  };
  const contactShadow = shadowPlane(readShadow('--id-card-contact-shadow'));
  const liftedShadow = shadowPlane(readShadow('--shadow-lifted'));
  // The clip's shadow, drawn the same way round the crimp and ring: they stand only a hair off the
  // card, so a soft contact shadow is all they cast.
  const clipTop = crimpY + crimpH / 2;
  const clipBottom = slotY - ringR;
  const clipShadow = shadowPlane(readShadow('--id-card-contact-shadow'), crimpW, clipTop - clipBottom, crimpH * 0.3);
  const clipMiddle = (clipTop + clipBottom) / 2;
  (clipShadow.material as THREE.MeshBasicMaterial).opacity = readNumber('--id-card-clip-shadow-opacity');
  // It falls on the card, so it rides with it.
  clipShadow.position.set(0, clipMiddle, thick / 2 + 0.06);
  cardLean.add(clipShadow);

  // Where the card sits. x, y and angle are on the paper, lift is height above it.
  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  // vx and vy are its speed in px a second, spin its turn in radians a second.
  const card = { x: options.place.x * rem, y: -options.place.y * rem, angle: rad(-6), vx: 0, vy: 0, spin: 0 };
  const lift = new Spring(0);
  const scale = new Spring(1);
  const leanX = new Spring(0);
  const leanY = new Spring(0);
  // The card lies on top of the strap where they cross.
  const restZ = shadowZ + 0.6 + thick / 2;

  /** Clamp v between lo and hi, or take the middle if they've crossed. */
  const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));

  // The crimp stands out past the card's top, so it counts as part of the card here.
  const fitH = 2 * Math.max(cardH / 2, crimpY + crimpH / 2 + ringTube);
  /** The card's turned half size, clip included, for keeping it on the sheet. */
  const halfExtent = () => {
    const c = Math.abs(Math.cos(card.angle));
    const s = Math.abs(Math.sin(card.angle));
    const half = Math.max(scale.value, 1) / 2;
    return { fx: (c * cardW + s * fitH) * half, fy: (s * cardW + c * fitH) * half };
  };
  /** Put the card's middle at (x, y), or as near as it can go with all of it on the sheet. */
  const fitCard = (x: number, y: number) => {
    const { fx, fy } = halfExtent();
    card.x = within(x, fx, sheetW - fx);
    card.y = within(y, -sheetH + fy, -fy);
  };
  fitCard(card.x, card.y);

  /** A point on the card, from card coordinates to the paper. */
  const toWorld = (lx: number, ly: number, at: { x: number; y: number; angle: number } = card) => {
    const c = Math.cos(at.angle);
    const s = Math.sin(at.angle);
    return { x: at.x + lx * c - ly * s, y: at.y + lx * s + ly * c };
  };
  const toCard = (wx: number, wy: number, at: { x: number; y: number; angle: number } = card) => {
    const c = Math.cos(-at.angle);
    const s = Math.sin(-at.angle);
    const dx = wx - at.x;
    const dy = wy - at.y;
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
  const pins: [number, number, number][] = [
    [0, -endOffset, endTop],
    [1, -endOffset, endTop + segment],
    [n - 2, endOffset, endTop + segment],
    [n - 1, endOffset, endTop],
  ];
  const pinEnds = () => {
    for (const [i, lx, ly] of pins) {
      const w = toWorld(lx, ly);
      px[i] = ox[i] = w.x;
      py[i] = oy[i] = w.y;
    }
  };
  pinEnds();

  // The physics steps 60 times a second, but a 120 Hz screen draws twice as often. What's drawn is
  // the card and strap part way from where they were before the last step to where they are now,
  // so they move on every frame instead of in 60 Hz jumps. That trails by up to a step, so a card
  // in the hand is drawn under the pointer instead, where any lag would show.
  const before = { x: card.x, y: card.y, angle: card.angle };
  const beforeX = Float32Array.from(px);
  const beforeY = Float32Array.from(py);
  const shown = { ...before };
  const shownX = Float32Array.from(px);
  const shownY = Float32Array.from(py);
  /** Remember the card and strap as they are, before a step moves them. */
  const remember = () => {
    before.x = card.x;
    before.y = card.y;
    before.angle = card.angle;
    beforeX.set(px);
    beforeY.set(py);
  };
  /** Work out what to draw, `t` of the way from before the last step to now. */
  const blend = (t: number) => {
    shown.x = before.x + (card.x - before.x) * t;
    shown.y = before.y + (card.y - before.y) * t;
    shown.angle = before.angle + wrap(card.angle - before.angle) * t;
    if (grab?.kind === 'card') {
      // The point it was picked up by goes where the pointer is now, kept on the sheet.
      const c = Math.cos(shown.angle);
      const s = Math.sin(shown.angle);
      const lx = grab.dx * scale.value;
      const ly = grab.dy * scale.value;
      const { fx, fy } = halfExtent();
      shown.x = within(pointer.x - (lx * c - ly * s), fx, sheetW - fx);
      shown.y = within(pointer.y - (lx * s + ly * c), -sheetH + fy, -fy);
    }
    for (let i = 2; i < n - 2; i++) {
      shownX[i] = beforeX[i] + (px[i] - beforeX[i]) * t;
      shownY[i] = beforeY[i] + (py[i] - beforeY[i]) * t;
    }
    // The sewn ends follow the card as it's drawn, so the strap never comes away from the crimp.
    for (const [i, lx, ly] of pins) {
      const w = toWorld(lx, ly, shown);
      shownX[i] = w.x;
      shownY[i] = w.y;
    }
  };

  // The strap's print. Satin tape is smooth and glossy, so the print and the soft boxes it
  // reflects are all it needs.
  let printMap: THREE.Texture | null = null;
  if (strapImage) {
    printMap = imageTexture(strapImage);
    printMap.wrapS = THREE.RepeatWrapping;
  }
  const tileRatio = strapImage ? strapImage.naturalWidth / strapImage.naturalHeight : 4;
  const ribbonMaterial = new THREE.MeshStandardMaterial({
    color: printMap ? 0xffffff : new THREE.Color(readValue('--lanyard-color')),
    map: printMap,
    roughness: LANYARD_ROUGHNESS,
    side: THREE.DoubleSide,
  });

  // The strap mesh: three columns across, so the tape can cup very slightly, the way it never
  // lies perfectly flat.
  const columns = [0, 0.5, 1];
  const cup = [-0.22, 0, 0.22];
  const perSegment = 4;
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
  ribbon.frustumCulled = false;
  scene.add(ribbon);

  // The strap's own shade on the paper: a copy of it, a little wider, a hair down and to the
  // right of it, soft at both edges. Drawn, like every shadow here.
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

  const curvePoints = Array.from({ length: n }, () => new THREE.Vector3());
  const curve = new THREE.CatmullRomCurve3(curvePoints, false, 'centripetal');
  const sampleX = new Float32Array(samples);
  const sampleY = new Float32Array(samples);
  const p = new THREE.Vector3();
  const tangent = new THREE.Vector3();

  function updateRibbonMesh() {
    // Near the crimp the strap rises to meet it, and follows the card up when it's lifted.
    const endZ = restZ + lift.value + thick / 2 + crimpDepth / 2;
    const rise = 2;
    for (let i = 0; i < n; i++) {
      const fromEnd = Math.min(i, n - 1 - i);
      const k = fromEnd < rise ? 1 - fromEnd / rise : 0;
      // Each point a hair higher than the last, so where the strap crosses itself one strand lies
      // cleanly over the other.
      const z = 0.4 + (i / n) * 1.2 + (endZ - 0.4) * k * k;
      curvePoints[i].set(shownX[i], shownY[i], z);
    }
    let along = 0;
    // How the tape tips onto its edge along its length, from how sharply it curves there.
    const edgeCurve = 1 / (ribbonW * LANYARD_EDGE_RADIUS);
    const edgeMost = rad(LANYARD_EDGE_TILT);
    let roll = 0;
    let lastAngle = NaN;
    for (let s = 0; s < samples; s++) {
      const t = s / (samples - 1);
      curve.getPoint(t, p);
      curve.getTangent(t, tangent);
      const len = Math.hypot(tangent.x, tangent.y) || 1;
      const tx = tangent.x / len;
      const ty = tangent.y / len;
      if (s > 0) along += Math.hypot(p.x - sampleX[s - 1], p.y - sampleY[s - 1]);
      // Curvature: how far the heading turned since the last sample, per px along.
      const heading = Math.atan2(ty, tx);
      const ds = s > 0 ? Math.hypot(p.x - sampleX[s - 1], p.y - sampleY[s - 1]) : 0;
      const bend = s > 0 && ds > 0 ? wrap(heading - lastAngle) / ds : 0;
      lastAngle = heading;
      // Tipped towards the inside of the curve, eased along the strap so it turns over gradually.
      const want = Math.sign(bend) * Math.min(1, Math.abs(bend) / edgeCurve) * edgeMost;
      roll += (want - roll) * LANYARD_EDGE_EASE;
      const cr = Math.cos(roll);
      const sr = Math.sin(roll);
      sampleX[s] = p.x;
      sampleY[s] = p.y;
      // Across the strap, flat on the paper, then tipped up by the roll.
      const ax = -ty;
      const ay = tx;
      const u = along / (ribbonW * tileRatio);
      for (let c = 0; c < cols; c++) {
        const off = (columns[c] - 0.5) * ribbonW;
        const o = (s * cols + c) * 3;
        rPos[o] = p.x + ax * off * cr;
        rPos[o + 1] = p.y + ay * off * cr;
        // The low edge stays down and the high edge lifts, kept to a hair: seen from above the
        // narrowing and the light show the tilt, and a full-height edge would poke up through the card.
        rPos[o + 2] = p.z + (off * sr + (ribbonW / 2) * Math.abs(sr)) / ribbonW;
        // The roll and the slight cupping both tip the normal sideways.
        const tip = roll + cup[c];
        rNormal[o] = -ax * Math.sin(tip);
        rNormal[o + 1] = -ay * Math.sin(tip);
        rNormal[o + 2] = Math.cos(tip);
        const q = (s * cols + c) * 2;
        rUv[q] = u;
        // The print's top edge runs along the strap's left side as it travels, so the lettering
        // reads forwards.
        rUv[q + 1] = columns[c];
      }
      const so = s * 6;
      const sw = (ribbonW / 2) * Math.max(cr, 0.35) + shadeSpread;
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
  // For the card, (dx, dy) is the point held, on the card. For the strap, it's the offset from the
  // point of strap held to the pointer.
  type Grab = { kind: 'card' | 'ribbon'; index: number; dx: number; dy: number };
  let grab: Grab | null = null;
  let pending: { x: number; y: number; target: Grab } | null = null;
  let hover: { x: number; y: number } | null = null;
  let pointer = { x: 0, y: 0 };
  let lastMove = { x: 0, y: 0, t: 0 };
  let dragSpeed = { x: 0, y: 0 };
  // The pointer's recent path, for how hard it threw what it let go.
  const trail: { x: number; y: number; t: number }[] = [];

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

  /**
   * The point on the card under (x, y), in the card's own units at its resting size, or null. It's
   * the card as drawn, which can be a step behind the physics, since that's the card being pressed.
   */
  const onCard = (x: number, y: number) => {
    const l = toCard(x, y, shown);
    const s = scale.value;
    return Math.abs(l.x) <= (cardW / 2) * s && Math.abs(l.y) <= (cardH / 2) * s ? { x: l.x / s, y: l.y / s } : null;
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
    const l = onCard(x, y);
    if (l) return { kind: 'card', index: -1, dx: l.x, dy: l.y };
    const i = onRibbon(x, y);
    return i >= 0 ? { kind: 'ribbon', index: i, dx: shownX[i] - x, dy: shownY[i] - y } : null;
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
        // Only fingers can pinch. A mouse press that opens a context menu may never send its
        // release, and would leave the card refusing every later press.
        if (e.pointerType === 'touch' && e.pointerId !== pressed) others.add(e.pointerId);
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
      trail.length = 0;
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
      dragSpeed.x = dragSpeed.x * ID_CARD_DRAG_SMOOTHING + ((pt.x - lastMove.x) / dt) * (1 - ID_CARD_DRAG_SMOOTHING);
      dragSpeed.y = dragSpeed.y * ID_CARD_DRAG_SMOOTHING + ((pt.y - lastMove.y) / dt) * (1 - ID_CARD_DRAG_SMOOTHING);
      lastMove = { x: pt.x, y: pt.y, t: now };
      trail.push(lastMove);
      while (trail.length > 2 && now - trail[0].t > ID_CARD_THROW_WINDOW) trail.shift();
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

  /** How fast the pointer was moving when it let go, in px a second. Held still first, it threw nothing. */
  const throwSpeed = () => {
    const now = performance.now();
    const a = trail[0];
    const b = trail[trail.length - 1];
    if (!a || !b || a === b || now - b.t > ID_CARD_THROW_WINDOW / 2) return { x: 0, y: 0 };
    // Two moves can share a timestamp, so the time between them is never taken as less than a ms.
    const dt = Math.max(b.t - a.t, 1) / 1000;
    const v = { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
    return Number.isFinite(v.x) && Number.isFinite(v.y) ? v : { x: 0, y: 0 };
  };

  const release = (e: PointerEvent) => {
    others.delete(e.pointerId);
    if (e.pointerId !== pressed) return;
    pressed = -1;
    if (view.viewport.hasPointerCapture(e.pointerId)) view.viewport.releasePointerCapture(e.pointerId);
    if (grab?.kind === 'card') {
      // The physics runs a step behind the pointer, so the card is first put where it was let go.
      const c = Math.cos(card.angle);
      const s = Math.sin(card.angle);
      const lx = grab.dx * scale.value;
      const ly = grab.dy * scale.value;
      fitCard(pointer.x - (lx * c - ly * s), pointer.y - (lx * s + ly * c));
      // That's a jump, not a move, so it isn't drawn part way.
      remember();
      // The card flies on at the speed it was thrown and slides to a stop.
      const v = throwSpeed();
      const speed = Math.hypot(v.x, v.y);
      const cap = speed > ID_CARD_MAX_SPEED ? ID_CARD_MAX_SPEED / speed : 1;
      card.vx = v.x * cap;
      card.vy = v.y * cap;
      lift.target = 0;
      scale.target = 1;
    }
    if (grab) {
      // Let go by the card or by its strap, it keeps only some of the spin it had, so it doesn't spin off.
      // Towed by the strap, it slides on at the speed it was being pulled.
      card.spin = clamp(card.spin * ID_CARD_THROW_SPIN, -maxSpin, maxSpin);
      if (reduced) card.vx = card.vy = card.spin = 0;
    }
    releasedAt = performance.now();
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

  // Physics, stepped at a fixed rate so it behaves the same at any frame rate.
  const STEP = 1 / ID_CARD_STEPS_PER_SECOND;
  let carry = 0;
  const maxSpin = ID_CARD_MAX_SPIN * Math.PI * 2;
  const maxBend = Math.sin(rad(LANYARD_MAX_TURN) / 2);
  const spreadMin = ribbonW * LANYARD_SPREAD;
  let releasedAt = 0;
  let stillFor = 0;
  // How freely each point of strap moves when it's pulled back into shape, set at the start of each
  // pass by setWeights: the held point and the sewn ends not at all, unless a held strap is dragging
  // the card by its ends, when they give half way.
  const weights = new Float32Array(n);
  const setWeights = (held: number, ends: number) => {
    weights.fill(1);
    weights[0] = weights[1] = weights[n - 2] = weights[n - 1] = ends;
    if (held >= 0) weights[held] = 0;
  };
  /** Turn an angle difference into the short way round, between -π and π. */
  const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));

  /**
   * Hold the point (lx, ly) on the card, as it's drawn now, at (tx, ty). A card held off-centre
   * turns, a little each step, until its middle trails behind the hand, the way a card held by its
   * corner swings round. The held point stays under the hand unless the sheet's edge stops the card.
   */
  const holdCard = (lx: number, ly: number, tx: number, ty: number) => {
    const was = card.angle;
    let angle = was;
    if (!reduced && Math.hypot(lx, ly) > cardW * ID_CARD_HELD_STILL) {
      // Which way the middle would point, from the hold, if it trailed straight behind.
      const behind = Math.atan2(card.y - ty, card.x - tx) - Math.atan2(-ly, -lx);
      angle += wrap(behind - angle) * ID_CARD_HELD_TURN;
    }
    const c = Math.cos(angle);
    const s = Math.sin(angle);
    // The sheet's edge is measured with the card at its new angle.
    card.angle = angle;
    const { fx, fy } = halfExtent();
    const x = within(tx - (lx * c - ly * s), fx, sheetW - fx);
    const y = within(ty - (lx * s + ly * c), -sheetH + fy, -fy);
    const smooth = ID_CARD_HELD_SPIN_SMOOTHING;
    card.spin = card.spin * smooth + (wrap(angle - was) / STEP) * (1 - smooth);
    card.vx = (x - card.x) / STEP;
    card.vy = (y - card.y) / STEP;
    card.x = x;
    card.y = y;
  };

  /** A loose card slides on, slowing, and bounces off the sheet's edges. Returns how far it moved. */
  const slideCard = () => {
    if (reduced) card.vx = card.vy = card.spin = 0;
    if (!card.vx && !card.vy && !card.spin) return 0;
    const speed = Math.hypot(card.vx, card.vy);
    if (speed > ID_CARD_MAX_SPEED) {
      card.vx *= ID_CARD_MAX_SPEED / speed;
      card.vy *= ID_CARD_MAX_SPEED / speed;
    }
    card.spin = clamp(card.spin, -maxSpin, maxSpin);
    const x0 = card.x;
    const y0 = card.y;
    card.x += card.vx * STEP;
    card.y += card.vy * STEP;
    card.angle += card.spin * STEP;
    const slow = Math.exp(-ID_CARD_FRICTION * STEP);
    card.vx *= slow;
    card.vy *= slow;
    card.spin *= Math.exp(-ID_CARD_SPIN_FRICTION * STEP);
    const { fx, fy } = halfExtent();
    if (card.x < fx || card.x > sheetW - fx) {
      card.x = within(card.x, fx, sheetW - fx);
      card.vx = (card.x < sheetW / 2 ? 1 : -1) * Math.abs(card.vx) * ID_CARD_EDGE_BOUNCE;
    }
    if (card.y < -sheetH + fy || card.y > -fy) {
      card.y = within(card.y, -sheetH + fy, -fy);
      card.vy = (card.y < -sheetH / 2 ? 1 : -1) * Math.abs(card.vy) * ID_CARD_EDGE_BOUNCE;
    }
    const moved = Math.hypot(card.x - x0, card.y - y0) + Math.abs(card.spin * STEP) * cardH;
    if (moved < ID_CARD_SLEEP_SPEED) card.vx = card.vy = card.spin = 0;
    return moved;
  };

  /** One step of everything. `settling` is for laying the strap down unseen: no momentum, no card. */
  function step(settling = false) {
    const held = grab?.kind === 'ribbon' ? grab.index : -1;
    let moved = 0;
    if (!settling) {
      if (grab?.kind === 'card') {
        const x0 = card.x;
        const y0 = card.y;
        // The held point grows with the lifted card, so it stays under the pointer as it lifts.
        holdCard(grab.dx * scale.value, grab.dy * scale.value, pointer.x, pointer.y);
        moved = Math.hypot(card.x - x0, card.y - y0);
      } else if (held < 0) moved = slideCard();
    }

    // The strap: each point carries on with most of its last move, then the strap is pulled back
    // into shape. That little momentum is what lets it whip behind a thrown card and then lie still.
    const keep = settling || reduced ? 0 : LANYARD_KEEP;
    const pulled = !settling && (!!grab || !!(card.vx || card.vy || card.spin));
    for (let i = 2; i < n - 2; i++) {
      let vx = (px[i] - ox[i]) * keep;
      let vy = (py[i] - oy[i]) * keep;
      if (!pulled && Math.abs(vx) + Math.abs(vy) < LANYARD_GRIP) vx = vy = 0;
      ox[i] = px[i];
      oy[i] = py[i];
      px[i] += vx;
      py[i] += vy;
    }
    if (held > 0) {
      px[held] = ox[held] = pointer.x + grab!.dx;
      py[held] = oy[held] = pointer.y + grab!.dy;
    }
    // A held strap can drag its ends, and the card with them. Otherwise the card leads them.
    setWeights(held, held > 0 ? 0.5 : 0);
    pinEnds();
    const e0x = (px[0] + px[n - 1]) / 2;
    const e0y = (py[0] + py[n - 1]) / 2;
    const pull = (a: number, b: number, length: number, shorter: boolean, longer: boolean, k = 1) => {
      const dx = px[b] - px[a];
      const dy = py[b] - py[a];
      const d = Math.hypot(dx, dy) || 0.0001;
      if ((d < length && !shorter) || (d > length && !longer)) return;
      const wa = weights[a];
      const wb = weights[b];
      if (wa + wb === 0) return;
      const f = ((d - length) / d / (wa + wb)) * k;
      px[a] += dx * f * wa;
      py[a] += dy * f * wa;
      px[b] -= dx * f * wb;
      py[b] -= dy * f * wb;
    };
    for (let it = 0; it < LANYARD_ITERATIONS; it++) {
      // Tape doesn't stretch, resists bending, and the strands don't fold onto each other.
      for (let i = 0; i < n - 1; i++) {
        pull(i, i + 1, segment, false, true);
        pull(i, i + 1, segment * LANYARD_SLACK, true, false);
      }
      for (let i = 0; i < n - 2; i++) unbend(i);
      // Only while it's being pulled. Left alone, the friction of the paper holds a loop where it lies.
      if (pulled && it === 0) for (let i = 2; i < n - 2; i++) springBack(i);
      if (spreadMin > 0) for (let i = 3; i < n / 2 - 1; i++) pull(i, n - 1 - i, spreadMin, true, false, LANYARD_SPREAD_STRENGTH);
      for (let i = 2; i < n - 2; i++) keepOnSheet(i);
    }

    if (held > 0 && !settling) {
      // Where the strap has dragged its ends is where the crimp is pulled to. The card hangs off the
      // crimp like off a hand, so a pull from the side turns it to follow.
      const mx = (px[0] + px[n - 1]) / 2;
      const my = (py[0] + py[n - 1]) / 2;
      if (Math.hypot(mx - e0x, my - e0y) > 0.01) {
        const crimpAt = toWorld(0, endTop);
        holdCard(0, endTop, crimpAt.x + (mx - e0x), crimpAt.y + (my - e0y));
        moved = Math.max(moved, Math.hypot(mx - e0x, my - e0y));
      } else {
        card.vx = card.vy = card.spin = 0;
      }
    }
    pinEnds();
    // A few passes can't always undo a fast pull, so finally each point is drawn in to at most a
    // segment from its neighbour, from each end towards the held point or the middle. Tape doesn't stretch.
    setWeights(held, 0);
    for (let i = 0; i < n - 2; i++) unbend(i);
    const meet = held > 0 ? held : n >> 1;
    for (let i = 2; i < meet; i++) tether(i, i - 1);
    for (let i = n - 3; i > meet; i--) tether(i, i + 1);
    // The point where the two sweeps meet is drawn in from both sides. If that's the held point, the
    // strap has reached as far as it goes, because the card is stuck at the sheet's edge or the hand
    // moved faster than it could follow. The held point lags behind the hand rather than stretch it.
    for (let pass = 0; pass < 2; pass++) {
      tether(meet, meet - 1);
      tether(meet, meet + 1);
    }
    if (held > 0) {
      ox[held] = px[held];
      oy[held] = py[held];
    }
    let strap = 0;
    for (let i = 2; i < n - 2; i++) strap = Math.max(strap, Math.abs(px[i] - ox[i]) + Math.abs(py[i] - oy[i]));
    return Math.max(moved, strap);
  }

  /**
   * Straighten the strap at point i + 1 if it turns sharper than it can. The middle point moves
   * towards the line between its neighbours and they move a little the other way, which keeps the
   * strap where it was overall.
   */
  const unbend = (i: number) => {
    const a = i;
    const m = i + 1;
    const b = i + 2;
    const cx = (px[a] + px[b]) / 2;
    const cy = (py[a] + py[b]) / 2;
    const hx = px[m] - cx;
    const hy = py[m] - cy;
    const h = Math.hypot(hx, hy);
    const side = (Math.hypot(px[m] - px[a], py[m] - py[a]) + Math.hypot(px[b] - px[m], py[b] - py[m])) / 2;
    const most = side * maxBend;
    if (h <= most) return;
    const wa = weights[a];
    const wm = weights[m];
    const wb = weights[b];
    const total = wa + wm * 2 + wb;
    if (!total) return;
    const f = (1 - most / h) / total;
    px[m] -= hx * f * wm * 2;
    py[m] -= hy * f * wm * 2;
    px[a] += hx * f * wa;
    py[a] += hy * f * wa;
    px[b] += hx * f * wb;
    py[b] += hy * f * wb;
  };

  /** Move point i a little towards the line between its neighbours. */
  const springBack = (i: number) => {
    if (!weights[i]) return;
    px[i] += ((px[i - 1] + px[i + 1]) / 2 - px[i]) * LANYARD_SPRING_BACK;
    py[i] += ((py[i - 1] + py[i + 1]) / 2 - py[i]) * LANYARD_SPRING_BACK;
  };

  /** Draw point i in to at most a segment from point j. */
  const tether = (i: number, j: number) => {
    const dx = px[i] - px[j];
    const dy = py[i] - py[j];
    const d = Math.hypot(dx, dy);
    if (d <= segment) return;
    px[i] = px[j] + (dx / d) * segment;
    py[i] = py[j] + (dy / d) * segment;
  };

  /** Stop everything dead: no speed, no spin, the strap where it lies, and drawn where it is. */
  const sleep = () => {
    card.vx = card.vy = card.spin = 0;
    ox.set(px);
    oy.set(py);
    remember();
  };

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
      // The same lean as a dragged print at the opening zoom.
      ty = clamp(vx * ID_CARD_DRAG_TILT_PER_SPEED, -ID_CARD_DRAG_TILT_MAX, ID_CARD_DRAG_TILT_MAX);
      tx = clamp(-vy * ID_CARD_DRAG_TILT_PER_SPEED, -ID_CARD_DRAG_TILT_MAX, ID_CARD_DRAG_TILT_MAX);
    } else if (hover && !grab) {
      const l = toCard(pointer.x, pointer.y, shown);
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

  // The strap and lift the strap mesh was last built at.
  const builtX = new Float32Array(n).fill(NaN);
  const builtY = new Float32Array(n);
  let ribbonLift = NaN;
  const strapChanged = () => {
    for (let i = 0; i < n; i++) if (shownX[i] !== builtX[i] || shownY[i] !== builtY[i]) return true;
    return false;
  };
  function place() {
    blend(carry / STEP);
    // A card can't lean into the paper, so leaning raises it until its lowest corner clears it.
    const clearance =
      (Math.abs(Math.sin(leanX.value)) * cardH + Math.abs(Math.sin(leanY.value)) * cardW) * 0.5 * scale.value;
    cardRoot.position.set(shown.x, shown.y, restZ + lift.value + clearance);
    cardRoot.rotation.z = shown.angle;
    cardLean.rotation.set(leanX.value, leanY.value, 0);
    cardLean.scale.setScalar(scale.value);
    const up = clamp(lift.value / liftHeight, 0, 1);
    for (const s of [contactShadow, liftedShadow]) {
      s.position.x = shown.x;
      s.position.y = shown.y;
      s.rotation.z = shown.angle;
      s.scale.setScalar(scale.value);
    }
    (contactShadow.material as THREE.MeshBasicMaterial).opacity = 1 - up;
    (liftedShadow.material as THREE.MeshBasicMaterial).opacity = up;
    // A shadow faded out is still a full quad to draw, so it's hidden instead.
    contactShadow.visible = up < 0.999;
    liftedShadow.visible = up > 0.001;
    // The canvas follows the card and strap.
    frameView();
    // The strap only needs rebuilding when it moved, or when the card's lift moved its ends up or down.
    if (strapChanged() || lift.value !== ribbonLift) {
      updateRibbonMesh();
      builtX.set(shownX);
      builtY.set(shownY);
      ribbonLift = lift.value;
    }
  }

  function draw() {
    renderer.render(scene, camera);
  }

  // Draw only while something moves.
  let raf = 0;
  let last = 0;
  let stale = false;
  // How long frames have been taking while things move, to spot a device that can't keep up.
  let frameMs = 0;
  let frames = 0;
  // The quickest the screen has gone, which tells a 30 Hz screen, slow but steady, from a device
  // that can't keep up with a faster one. It's the middle of the last few gaps, so one frame that
  // lands early to catch up doesn't count. A screen can switch rate while the tab is away.
  let quickest = Infinity;
  const recent: number[] = [];
  document.addEventListener('visibilitychange', () => {
    quickest = Infinity;
    recent.length = 0;
  });
  // Frames in a row that kept up. Kept across sleeps, since one throw rarely moves for long enough.
  let quickFrames = 0;
  // How many that takes. It doubles each time the device turns out too slow again, so one that's
  // on the edge settles instead of switching between sharp and soft.
  let quickNeeded = ID_CARD_QUICK_FRAME_COUNT;
  // Frames to leave out of the count: the first after a wake, whose gap runs from before it was
  // asked for, and the first few after a new buffer, which are slow to make.
  let unjudged = 0;

  /** Remake the buffer at the pixel ratio needed now, and draw into it. */
  const remakeBuffer = () => {
    ratio = pixelRatio();
    unjudged = ID_CARD_RATIO_SETTLE_FRAMES;
    // A new buffer starts out blank, so it's drawn at once rather than shown empty for a frame.
    if (frameView(false, true) && !(stale = !onScreen())) draw();
  };

  /** Change the pixel ratio cap, and remake the buffer if that changes what's drawn. */
  const setRatioCap = (cap: number) => {
    ratioCap = cap;
    frames = quickFrames = 0;
    if (pixelRatio() === ratio) return;
    // Mid-pinch the buffer waits until the sheet is still, like any other pinch.
    if (performance.now() < quietUntil) sharpenSoon();
    else remakeBuffer();
  };

  /**
   * A device that can't keep up gets fewer pixels, a step at a time, so the motion stays smooth,
   * and gets them back once it has kept up for a while.
   */
  function judge(gap: number) {
    if (unjudged > 0) {
      unjudged--;
      return;
    }
    // A switched-away tab or a stalled page leaves one huge gap that says nothing about the
    // device, and two frames can land almost together.
    if (gap > ID_CARD_FRAME_GAP_MAX || gap < ID_CARD_FRAME_GAP_MIN) return;
    recent.push(gap);
    if (recent.length > 5) recent.shift();
    if (recent.length === 5) quickest = Math.min(quickest, [...recent].sort((a, b) => a - b)[2]);
    frameMs = frames ? frameMs * 0.9 + gap * 0.1 : gap;
    frames++;
    const slow = frameMs > ID_CARD_SLOW_FRAME && frameMs > quickest * ID_CARD_SLOW_FRAME_RATIO;
    if (slow) {
      quickFrames = 0;
      if (frames >= ID_CARD_SLOW_FRAME_COUNT && ratioCap > ID_CARD_PIXEL_RATIO_FLOOR) {
        if (ratioCap < ratioCeiling) quickNeeded *= 2;
        setRatioCap(Math.max(ID_CARD_PIXEL_RATIO_FLOOR, Math.min(ratioCap, ratio) - ID_CARD_PIXEL_RATIO_STEP));
      }
    } else if (++quickFrames >= quickNeeded && ratioCap < ratioCeiling) {
      setRatioCap(Math.min(ratioCeiling, ratioCap + ID_CARD_PIXEL_RATIO_STEP));
    }
  }

  function frame(now: number) {
    raf = 0;
    // A frame's timestamp is when the frame began, which can be before the wake that asked for it,
    // so the gap is kept from going negative and leaving the physics owing time it never steps off.
    const gap = Math.max(0, now - last);
    const dt = Math.min(gap / 1000, 0.05);
    last = now;
    carry += dt;
    let moved = 0;
    // At most a few steps a frame, so a slow frame doesn't snowball into a slower one.
    for (let i = 0; carry >= STEP && i < ID_CARD_MAX_STEPS_PER_FRAME; i++) {
      remember();
      moved = Math.max(moved, step());
      carry -= STEP;
    }
    carry = Math.min(carry, STEP);
    // Everything stops once it has barely moved for a moment, or a while after it was let go,
    // whichever comes first. Without this a strap can tremble by hairs for ever and never stop drawing.
    stillFor = moved < ID_CARD_SLEEP_SPEED ? stillFor + dt * 1000 : 0;
    const asleep = !grab && (stillFor > ID_CARD_SLEEP_AFTER || now - releasedAt > ID_CARD_SLEEP_LIMIT);
    if (asleep) sleep();
    const moving = !asleep || !!grab;
    const springing = stepSprings(dt);
    place();
    // Everything has stopped, so the canvas shrinks back round it.
    if (!moving && !springing) frameView(true);
    // Off screen it still settles, but nobody would see it drawn.
    stale = !onScreen();
    if (!stale) draw();
    if (moving || springing) {
      judge(gap);
      raf = requestAnimationFrame(frame);
    } else frames = 0;
  }
  function wake() {
    if (!raf) {
      last = performance.now();
      unjudged = Math.max(unjudged, 1);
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
    if (pixelRatio() !== ratio) sharpenSoon();
  });
  function sharpenSoon() {
    clearTimeout(sharpen);
    sharpen = window.setTimeout(remakeBuffer, ID_CARD_PAN_QUIET);
  }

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
    for (let i = 0; i < LANYARD_RESETTLE_STEPS; i++) step(true);
    sleep();
    place();
    frameView(true, true);
    wake();
  };
  new ResizeObserver(refit).observe(view.sheet);

  // A phone short on memory can take the graphics context away and give it back later. three.js
  // uploads the textures again by itself, but the two reflection maps were drawn on the GPU and
  // would come back black, so they're drawn again here. three.js's own handler runs first, since
  // it was added when the renderer was made.
  canvas.addEventListener('webglcontextrestored', () => {
    studio.dispose();
    metalStudio.dispose();
    const generator = new THREE.PMREMGenerator(renderer);
    studio = studioEnvironment(generator);
    metalStudio = studioEnvironment(generator, true);
    generator.dispose();
    scene.environment = studio.texture;
    metal.envMap = metalStudio.texture;
    metal.needsUpdate = true;
    frameView(false, true);
    stale = !onScreen();
    if (!stale) draw();
    // Anything that was still moving when the context went carries on.
    wake();
  });

  // Let the strap settle on the paper before it's first drawn, so it doesn't move on its own
  // when the page opens.
  for (let i = 0; i < LANYARD_SETTLE_STEPS; i++) step(true);
  sleep();

  // Compile every shader before the first draw, so it doesn't stall the page doing it there. Both
  // shadows are shown for it, since three.js skips anything hidden.
  contactShadow.visible = liftedShadow.visible = true;
  await renderer.compileAsync(scene, camera);
  wake();
}
