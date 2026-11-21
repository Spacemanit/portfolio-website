// The music player and its discs, as live 3D objects on the paper. The player is an aluminium
// extrusion with its ends cut square, like the cheap MP3 players in Eklavya's references, with a
// screen under black glass and a white ring whose centre button plays and pauses. It stays where it
// is and only leans a little towards the pointer, so the light runs across the metal.
//
// The discs are small black records. They can be thrown about like the ID card, bounce off the
// player, and go into the slot in its top end when dropped on it or clicked. A loaded disc's edge
// shows above the player. Clicking that edge takes it out again.
//
// Performance comes before realism: every shadow is drawn once into a texture, the four discs are
// one instanced mesh, and nothing is drawn unless something moves.
//
// The world is laid out like the ID card's: one world unit is one CSS px of the sheet at the size
// the page opened at, the origin is the sheet's top-left corner, x runs right, y up (so the sheet
// lies at negative y), z towards the viewer, and the paper is z = 0.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { Spring } from './spring';
import { impact, mugFootprint, mugSolid, pushCircleOffCircle } from './physics';
import { onSheetPress, sheetCursor, shadowTexture, sheetReady, studioEnvironment, sun as sunDirection, sunShadow, TurningShadow, type SheetView } from './desk';
import { readLength, readNumber, readValue } from '../shared/tokens';
import { unlockAudio, slotClick } from '../sound/audio';
import { Deck, prepare } from '../sound/player';
import type { Track } from '../../data/music';
import { CANVAS_NO_PAN, CARD_DRAG_THRESHOLD, CARD_SPRING, SHEET_PRESS_ORDER } from '../../config/canvas';
import { ID_CARD_LIGHT } from '../../config/id-card';
import {
  DISC_APPROACH_MS,
  DISC_ARC,
  DISC_BOUNCE,
  DISC_DRAG_SMOOTHING,
  DISC_DRAG_TILT_FADE,
  DISC_DRAG_TILT_MAX,
  DISC_DRAG_TILT_PER_SPEED,
  DISC_DROP_MARGIN,
  DISC_EDGE_BOUNCE,
  DISC_EJECT_MS,
  DISC_EJECT_SPEED,
  DISC_FACE,
  DISC_FRICTION,
  DISC_HOVER_TILT,
  DISC_INSERT_MS,
  DISC_LAYOUT,
  DISC_LIFT,
  DISC_MAX_SPEED,
  DISC_PLAYER_BOUNCE,
  DISC_MUG_BOUNCE,
  DISC_ROUGHNESS,
  DISC_SLEEP_SPEED,
  DISC_THROW_WINDOW,
  PLAYER_ANGLE,
  PLAYER_ANTIALIAS_BELOW,
  PLAYER_BEZEL,
  PLAYER_BUTTON_TRAVEL,
  PLAYER_CORNER,
  PLAYER_DARK_STUDIO,
  PLAYER_FOV,
  PLAYER_GLASS_ROUGHNESS,
  PLAYER_HOVER_TILT,
  PLAYER_MAX_BUFFER_PIXELS,
  PLAYER_MAX_PIXEL_RATIO,
  PLAYER_MAX_PIXEL_RATIO_TOUCH,
  PLAYER_PAN_QUIET,
  PLAYER_PLASTIC_ROUGHNESS,
  PLAYER_PROFILE,
  PLAYER_RING,
  PLAYER_ROUGHNESS,
  PLAYER_SLOT,
  PLAYER_SHADOW_PAD,
  PLAYER_DARK_ROUGHNESS,
  DISC_GROOVE_LINE,
  DISC_ANISOTROPY,
  PLAYER_STUDIO,
  PLAYER_VIEW_BLOCK,
  PLAYER_VIEW_SPARE,
  SCREEN_PAUSED,
  SCREEN_TEXELS,
  SCREEN_TYPE,
} from '../../config/music-player';

interface Options {
  /** The sheet the player lies on and how it's panned. */
  view: SheetView;
  /** Where the player's middle sits, in rem from the sheet's top-left corner. */
  place: { x: number; y: number };
  /** One song per disc. */
  tracks: Track[];
  /**
   * An empty box in the sheet for the buttons that stand in for the objects, for the keyboard and
   * screen readers. Each button is laid over its object.
   */
  controls: HTMLElement;
  /** A live region that says what's playing. */
  status: HTMLElement;
}

/** Presses on these belong to them, even where a disc lies underneath. */
const NOT_OURS = `${CANVAS_NO_PAN}, [data-card], dialog`;

const rad = THREE.MathUtils.degToRad;
const clamp = THREE.MathUtils.clamp;
const easeInOut = (t: number) => (t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2);
const easeOut = (t: number) => 1 - (1 - t) ** 3;

/**
 * The player's cross-section, from the left bottom edge over the top to the right bottom edge, with
 * the outward normal at each point. x is across the player, z up from the paper.
 */
function profile(w: number, t: number) {
  const { crown, power: p, bottomRadius, samples } = PLAYER_PROFILE;
  const a = w / 2;
  const h = t * crown;
  const z0 = t - h;
  const rb = t * bottomRadius;
  const points: { x: number; z: number; nx: number; nz: number }[] = [];
  const push = (x: number, z: number, nx: number, nz: number) => {
    const l = Math.hypot(nx, nz) || 1;
    points.push({ x, z, nx: nx / l, nz: nz / l });
  };
  // The small round under the left edge, then up the left side.
  for (let i = 0; i <= 4; i++) {
    const ang = Math.PI * 1.5 - (i / 4) * (Math.PI / 2);
    push(-a + rb + Math.cos(ang) * rb, rb + Math.sin(ang) * rb, Math.cos(ang), Math.sin(ang));
  }
  // Over the top: a superellipse, flat in the middle and rounding hard into the sides. Its normal
  // comes from the shape's gradient, so the light slides smoothly from the face round the shoulder.
  const quarter = (sx: number, from: number, to: number) => {
    for (let i = 0; i <= samples; i++) {
      const s = from + ((to - from) * i) / samples;
      const c = Math.cos(s);
      const n = Math.sin(s);
      const x = sx * a * Math.abs(c) ** (2 / p);
      const z = h * Math.abs(n) ** (2 / p);
      const gx = (Math.abs(x) ** (p - 1) / a ** p) * Math.sign(x);
      const gz = z ** (p - 1) / h ** p;
      push(x, z0 + z, gx, gz || (x ? 0 : 1));
    }
  };
  quarter(-1, 0, Math.PI / 2);
  quarter(1, Math.PI / 2, 0);
  // Down the right side and round under it.
  for (let i = 0; i <= 4; i++) {
    const ang = (i / 4) * -(Math.PI / 2);
    push(a - rb + Math.cos(ang) * rb, rb + Math.sin(ang) * rb, Math.cos(ang), Math.sin(ang));
  }
  return points;
}

/** The height of the player's top at x across it, and the normal there. */
function surfaceAt(x: number, w: number, t: number) {
  const { crown, power: p } = PLAYER_PROFILE;
  const a = w / 2;
  const h = t * crown;
  const u = Math.min(Math.abs(x) / a, 0.999);
  const zz = h * (1 - u ** p) ** (1 / p);
  const gx = ((u * a) ** (p - 1) / a ** p) * Math.sign(x);
  const gz = zz ** (p - 1) / h ** p;
  const l = Math.hypot(gx, gz) || 1;
  return { z: t - h + zz, nx: gx / l, nz: gz / l };
}

/**
 * The body: the cross-section run straight along the length, like a cut length of extruded
 * aluminium. The long sides round over and the ends are cut square, flat faces with sharp edges,
 * like the reference shuffle. The bottom is never seen, so it's left open.
 */
function extrudedBody(w: number, len: number, t: number, zShift: number) {
  const points = profile(w, t);
  const count = points.length;
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of points) {
    for (const y of [-len / 2, len / 2]) {
      pos.push(p.x, y, p.z + zShift);
      nor.push(p.nx, 0, p.nz);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    const a0 = i * 2;
    index.push(a0, a0 + 2, a0 + 1, a0 + 2, a0 + 3, a0 + 1);
  }
  const sides = new THREE.BufferGeometry();
  sides.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sides.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  sides.setIndex(index);
  // The two cut ends: the cross-section filled in, stood up to face along the length.
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.z + zShift)));
  const ends = [1, -1].map((facing) => {
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(Math.PI / 2);
    if (facing > 0) g.rotateZ(Math.PI);
    g.translate(0, (facing * len) / 2, 0);
    g.deleteAttribute('uv');
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, facing, 0);
    return g;
  });
  return mergeGeometries([sides, ...ends]);
}

/**
 * Bend a flat part, built in the x-y plane facing +z, over the player's rounded top, `lift` above
 * it, with the normals following the top.
 */
function conform(g: THREE.BufferGeometry, w: number, t: number, lift: number, zShift: number) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const s = surfaceAt(pos.getX(i), w, t);
    pos.setZ(i, s.z + lift + zShift + pos.getZ(i));
    nor.setXYZ(i, s.nx, 0, s.nz);
  }
  g.computeBoundingSphere();
  return g;
}

/**
 * A round, raised part like the ring or the button: rings of vertices from r0 to r1, flat in the
 * middle and dropping a little at the edges. conform() lays it on the player and tipEdges() rounds
 * its edges' normals, so it looks pillowed rather than cut from sheet.
 */
function pillow(r0: number, r1: number, edge: number, segments = 72) {
  const radii = r0 > 0 ? [r0, r0 + edge, r1 - edge, r1] : [0, r1 - edge, r1];
  const drops = r0 > 0 ? [1, 0, 0, 1] : [0, 0, 1];
  const pos: number[] = [];
  const uv: number[] = [];
  for (let ri = 0; ri < radii.length; ri++) {
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const c = Math.cos(a);
      const n = Math.sin(a);
      pos.push(c * radii[ri], n * radii[ri], -drops[ri] * edge * 0.35);
      uv.push(0.5 + (c * radii[ri]) / (r1 * 2), 0.5 + (n * radii[ri]) / (r1 * 2));
    }
  }
  const index: number[] = [];
  const row = segments + 1;
  for (let ri = 0; ri < radii.length - 1; ri++) {
    for (let s = 0; s < segments; s++) {
      const a = ri * row + s;
      const b = a + row;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}

/**
 * The record's face, drawn once: black vinyl with fine grooves, a smooth run-out band and a white
 * centre. Each disc tints the centre its own colour through its instance colour, which leaves black
 * black. The roughness map has the same rings, so the grooves catch the light differently from the
 * smooth bands.
 */
function discTextures(vinyl: string) {
  const size = 512;
  const r = size / 2;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')!] as const;
  };
  const ring = (ctx: CanvasRenderingContext2D, radius: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(r, r, radius * r, 0, Math.PI * 2);
    ctx.fill();
  };
  const { outer, inner, centre, hole, grooves } = DISC_FACE;
  const [colour, cc] = make();
  ring(cc, 1, vinyl);
  cc.strokeStyle = `rgb(255 255 255 / ${DISC_GROOVE_LINE})`;
  cc.lineWidth = 1.5;
  for (let i = 0; i < grooves; i++) {
    const g = inner + ((outer - inner) * (i + 0.5)) / grooves;
    cc.beginPath();
    cc.arc(r, r, g * r, 0, Math.PI * 2);
    cc.stroke();
  }
  ring(cc, centre, 'white');
  ring(cc, hole, 'black');

  const [rough, rc] = make();
  const grey = (v: number) => `rgb(${v * 255} ${v * 255} ${v * 255})`;
  ring(rc, 1, grey(DISC_ROUGHNESS.smooth));
  rc.lineWidth = ((outer - inner) * r) / grooves / 2;
  for (let i = 0; i < grooves; i++) {
    const g = inner + ((outer - inner) * (i + 0.5)) / grooves;
    rc.strokeStyle = grey(DISC_ROUGHNESS.grooves + (i % 2 ? DISC_ROUGHNESS.spread : -DISC_ROUGHNESS.spread));
    rc.beginPath();
    rc.arc(r, r, g * r, 0, Math.PI * 2);
    rc.stroke();
  }
  ring(rc, centre, grey(DISC_ROUGHNESS.centre));

  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rough);
  // Which way the sheen stretches at each point, for the anisotropic highlight: straight out from
  // the middle across the grooves, packed into red and green, with its strength in blue. The centre
  // print gets none.
  const [aniso, ac] = make();
  const img = ac.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - r) / r;
      const dy = (r - y - 0.5) / r;
      const d = Math.hypot(dx, dy) || 1;
      const o = (y * size + x) * 4;
      img.data[o] = 127.5 + (dx / d) * 127.5;
      img.data[o + 1] = 127.5 + (dy / d) * 127.5;
      img.data[o + 2] = d > centre ? 255 : 0;
      img.data[o + 3] = 255;
    }
  }
  ac.putImageData(img, 0, 0);
  const anisotropyMap = new THREE.CanvasTexture(aniso);
  return { map, roughnessMap, anisotropyMap };
}

type DiscState = 'free' | 'held' | 'loading' | 'loaded' | 'ejecting';

interface Disc {
  index: number;
  track: Track;
  colour: THREE.Color;
  state: DiscState;
  /** On the paper, in world units, and its speed in px a second. */
  x: number;
  y: number;
  vx: number;
  vy: number;
  /** Stacking order among the loose discs: higher lies on top. */
  order: number;
  lift: Spring;
  scale: Spring;
  leanX: Spring;
  leanY: Spring;
  /** While going in or out: when it started, and where from. */
  tween: { start: number; from: THREE.Vector3; phase: 'approach' | 'insert' | 'eject' } | null;
  contact: THREE.Mesh;
  lifted: THREE.Mesh;
  button: HTMLButtonElement;
}

export async function mountMusicPlayer(canvas: HTMLCanvasElement, options: Options) {
  const { view, tracks } = options;
  await sheetReady(view);
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMotion.matches;
  reduceMotion.addEventListener('change', () => (reduced = reduceMotion.matches));

  const W = readLength('--player-width');
  const L = readLength('--player-length');
  const T = readLength('--player-thickness');
  const D = readLength('--disc-size');
  const R = D / 2;
  const discT = readLength('--disc-thickness');
  const liftScale = readNumber('--card-lift-scale') || 1;

  // Renderer and camera, set up like the ID card's: no tone mapping, so colours come out as tokens.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < PLAYER_ANTIALIAS_BELOW, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;
  const scene = new THREE.Scene();
  // Two reflection maps: a dark room for the plastic, glass and vinyl, and a lit one for the metal,
  // which shows only what it reflects.
  const makeStudios = () => {
    const pmrem = new THREE.PMREMGenerator(renderer);
    const dark = studioEnvironment(pmrem, readValue('--id-card-studio'), PLAYER_DARK_STUDIO);
    const lit = studioEnvironment(pmrem, readValue('--player-studio'), PLAYER_STUDIO);
    pmrem.dispose();
    return { dark, lit };
  };
  let studios = makeStudios();
  scene.environment = studios.dark.texture;
  const camera = new THREE.PerspectiveCamera(PLAYER_FOV, 1, 1, 10);
  // Light adds up to π on a surface facing up, which in three.js shows a colour exactly as given,
  // from the same sun as the ID card. Metal ignores it and shows only the studio.
  scene.add(new THREE.AmbientLight(0xffffff, Math.PI * ID_CARD_LIGHT.ambient));
  const sun = new THREE.DirectionalLight(0xffffff, Math.PI * ID_CARD_LIGHT.sun);
  const light = sunDirection();
  sun.position.set(light.x, light.y, light.z);
  scene.add(sun);

  // Materials
  const metal = new THREE.MeshStandardMaterial({
    color: new THREE.Color(readValue('--player-metal')),
    metalness: 1,
    roughness: PLAYER_ROUGHNESS,
    envMap: studios.lit.texture,
  });
  const plastic = new THREE.MeshStandardMaterial({ color: new THREE.Color(readValue('--player-plastic')), roughness: PLAYER_PLASTIC_ROUGHNESS });
  const dark = new THREE.MeshStandardMaterial({ color: new THREE.Color(readValue('--disc-vinyl')), roughness: PLAYER_DARK_ROUGHNESS });

  // The player. Its lean pivots on its middle, half way up its thickness, so everything in it is
  // built with z measured from there.
  const zShift = -T / 2;
  const body = new THREE.Mesh(extrudedBody(W, L, T, zShift), metal);

  // Where things sit on the face, in the player's own y, which runs up the page from its middle.
  const fromTop = (share: number) => L / 2 - L * share;
  const bezelW = W * PLAYER_BEZEL.width;
  const bezelH = L * PLAYER_BEZEL.height;
  const bezelY = L / 2 - L * PLAYER_BEZEL.fromTop - bezelH / 2;
  const ringY = fromTop(PLAYER_RING.y);
  const ringOuter = W * PLAYER_RING.outer;
  const ringInner = W * PLAYER_RING.inner;
  const buttonR = W * PLAYER_RING.button;
  const ringEdge = W * PLAYER_RING.edge;
  const raise = T * PLAYER_RING.raise;

  // The screen: black glass with the display under it. One mesh: the glass reflects the studio,
  // and the display glows through it from an emissive texture drawn on a 2D canvas.
  const screenCanvas = document.createElement('canvas');
  screenCanvas.width = Math.ceil(bezelW * SCREEN_TEXELS);
  screenCanvas.height = Math.ceil(bezelH * SCREEN_TEXELS);
  const screenMap = new THREE.CanvasTexture(screenCanvas);
  screenMap.colorSpace = THREE.SRGBColorSpace;
  screenMap.anisotropy = renderer.capabilities.getMaxAnisotropy();
  const glass = new THREE.MeshStandardMaterial({
    color: new THREE.Color(readValue('--player-glass')),
    roughness: PLAYER_GLASS_ROUGHNESS,
    emissive: 0xffffff,
    emissiveMap: screenMap,
    emissiveIntensity: 0,
  });
  const bezelGeometry = conform(new THREE.PlaneGeometry(bezelW, bezelH, 24, 4), W, T, raise * 0.4, zShift);
  bezelGeometry.translate(0, bezelY, 0);
  const bezel = new THREE.Mesh(bezelGeometry, glass);

  // The ring, the dark gap round the button, and the button.
  const ringGeometry = conform(pillow(ringInner, ringOuter, ringEdge), W, T, raise, zShift);
  const ring = new THREE.Mesh(ringGeometry, plastic);
  const gapGeometry = new THREE.RingGeometry(buttonR * 0.95, ringInner * 1.02, 64, 1);
  conform(gapGeometry, W, T, raise * 0.15, zShift);
  const slotW = D * PLAYER_SLOT.width;
  const slotLine = T * PLAYER_SLOT.line;
  const slotY = L / 2 - L * PLAYER_SLOT.fromTop;
  const slotGeometry = conform(new THREE.PlaneGeometry(slotW, slotLine, 16, 1), W, T, 0.05, zShift);
  slotGeometry.translate(0, slotY, 0);
  gapGeometry.translate(0, ringY, 0);
  const darkParts = new THREE.Mesh(mergeGeometries([gapGeometry, slotGeometry]), dark);
  const buttonGeometry = conform(pillow(0, buttonR, ringEdge * 0.8), W, T, raise * 0.6, zShift);
  const button = new THREE.Mesh(buttonGeometry, metal);
  button.position.y = ringY;

  // conform() gives every part the normals of the top it sits on. The ring and button are then
  // tipped at their edges, so they read as rounded parts standing on it.
  const tipEdges = (g: THREE.BufferGeometry, r0: number, r1: number) => {
    const pos = g.attributes.position;
    const nor = g.attributes.normal;
    const tip = Math.sin(rad(40));
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i);
      const y = pos.getY(i);
      const d = Math.hypot(x, y);
      const outer = d > r1 - ringEdge * 0.5;
      const inner = r0 > 0 && d < r0 + ringEdge * 0.5;
      if (!outer && !inner) continue;
      const s = (outer ? 1 : -1) * tip;
      nor.setXYZ(i, nor.getX(i) + (x / d) * s, (y / d) * s, nor.getZ(i) * Math.cos(rad(40)));
    }
  };
  tipEdges(ringGeometry, ringInner, ringOuter);
  tipEdges(buttonGeometry, 0, buttonR);
  ringGeometry.translate(0, ringY, 0);

  const playerRoot = new THREE.Group();
  const playerLean = new THREE.Group();
  playerLean.position.z = T / 2;
  playerLean.add(body, bezel, ring, darkParts, button);
  playerRoot.add(playerLean);
  scene.add(playerRoot);

  // Its shadow on the paper, drawn once. The player never lifts.
  const pad = PLAYER_SHADOW_PAD;
  const shadowZ = 0.05;
  // The sheet's one shadow, for the player's thickness. The player lies at an angle, so its
  // shadow is moved along the sun rather than turned with it.
  const playerShadow = new TurningShadow(W, L, W * PLAYER_CORNER, [sunShadow(T)], pad);
  playerShadow.renderOrder = 1;
  scene.add(...playerShadow.meshes);

  // Everything is built at the token sizes when the page opened. A later font size change scales
  // the drawing by k instead of rebuilding it, the same as the ID card.
  let k = 1;
  let sheetW = view.sheet.offsetWidth;
  let sheetH = view.sheet.offsetHeight;
  const measureSheet = () => {
    k = readLength('--player-width') / W || 1;
    sheetW = view.sheet.offsetWidth / k;
    sheetH = view.sheet.offsetHeight / k;
  };
  measureSheet();

  const rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
  const player = { x: options.place.x * rem, y: -options.place.y * rem, angle: rad(PLAYER_ANGLE) };
  playerRoot.position.set(player.x, player.y, 0);
  playerRoot.rotation.z = player.angle;
  playerShadow.place(player.x, player.y, shadowZ, player.angle);
  const leanX = new Spring(0);
  const leanY = new Spring(0);
  const press = new Spring(0);
  const glow = new Spring(0);

  /** From the paper into the player's own frame, and back. */
  const toPlayer = (x: number, y: number) => {
    const c = Math.cos(-player.angle);
    const s = Math.sin(-player.angle);
    const dx = x - player.x;
    const dy = y - player.y;
    return { x: dx * c - dy * s, y: dx * s + dy * c };
  };
  const fromPlayer = (lx: number, ly: number) => {
    const c = Math.cos(player.angle);
    const s = Math.sin(player.angle);
    return { x: player.x + lx * c - ly * s, y: player.y + lx * s + ly * c };
  };

  // The discs: one instanced mesh for all four. The bottom face is never seen, so it isn't drawn.
  const discGeometry = new THREE.CylinderGeometry(R, R, discT, 72, 1);
  discGeometry.rotateX(Math.PI / 2);
  const faces = discTextures(readValue('--disc-vinyl'));
  const vinylEdge = new THREE.MeshStandardMaterial({ color: new THREE.Color(readValue('--disc-vinyl')), roughness: DISC_ROUGHNESS.smooth });
  // Grooves scatter light across themselves, so a record's shine is a streak running out from the
  // middle that turns as the light moves round it. Anisotropy gives that streak, and it's the one
  // place the player uses a physical material: one draw call for all four discs.
  const vinylFace = new THREE.MeshPhysicalMaterial({
    map: faces.map,
    roughness: 1,
    roughnessMap: faces.roughnessMap,
    anisotropy: DISC_ANISOTROPY,
    anisotropyMap: faces.anisotropyMap,
  });
  const unseen = new THREE.MeshBasicMaterial({ visible: false });
  const discMesh = new THREE.InstancedMesh(discGeometry, [vinylEdge, vinylFace, unseen], tracks.length);
  discMesh.frustumCulled = false;
  scene.add(discMesh);

  const centres = readValue('--disc-centres')
    .split(/,(?![^(]*\))/)
    .map((c) => c.trim());
  // The sheet's one shadow, for a disc's thickness at rest and the prints' lift height in the hand.
  const contactLayers = [sunShadow(discT)];
  const liftedLayers = [sunShadow(readLength('--lift-height'))];
  const contactMap = shadowTexture(D, D, R, contactLayers, pad);
  const liftedMap = shadowTexture(D, D, R, liftedLayers, pad);
  const shadowGeometry = new THREE.PlaneGeometry(D + pad * 2, D + pad * 2);

  const discs: Disc[] = tracks.map((track, index) => {
    const spot = DISC_LAYOUT[index % DISC_LAYOUT.length];
    const at = { x: player.x + spot.x * W, y: player.y - spot.y * W };
    const colour = new THREE.Color(centres[index % centres.length] || 'white');
    discMesh.setColorAt(index, colour);
    const contact = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({ map: contactMap, transparent: true, depthWrite: false }));
    const lifted = new THREE.Mesh(shadowGeometry, new THREE.MeshBasicMaterial({ map: liftedMap, transparent: true, depthWrite: false }));
    contact.renderOrder = lifted.renderOrder = 2;
    scene.add(contact, lifted);
    const control = document.createElement('button');
    control.type = 'button';
    control.dataset.playerControl = '';
    options.controls.append(control);
    return {
      index,
      track,
      colour,
      state: 'free',
      x: at.x,
      y: at.y,
      vx: 0,
      vy: 0,
      order: index,
      lift: new Spring(0),
      scale: new Spring(1),
      leanX: new Spring(0),
      leanY: new Spring(0),
      tween: null,
      contact,
      lifted,
      button: control,
    };
  });

  // The play button for the keyboard, laid over the ring's centre.
  const playControl = document.createElement('button');
  playControl.type = 'button';
  playControl.dataset.playerControl = '';
  options.controls.append(playControl);

  // Heights. Loose discs stack a hair apart in the order they were last touched, and each one's
  // shadow sits just under it, so it falls on any disc below.
  const gapZ = discT + 0.3;
  const restZ = (d: Disc) => shadowZ + 0.4 + discT / 2 + d.order * gapZ;
  const liftHeight = T * DISC_LIFT;
  // A loaded disc runs through the slot half way up the player.
  const slotZ = T / 2;
  // Where a disc's middle is when it's fully in and when it's just outside the slot, in the player's y.
  const loadedY = L / 2 - R + D * PLAYER_SLOT.peek;
  const outsideY = L / 2 + R + 2;

  const deck = new Deck();
  let loaded: Disc | null = null;
  deck.onEnd = () => {
    glow.target = loaded ? SCREEN_PAUSED : 0;
    announce();
    wake();
  };

  // The screen's words, drawn when the song changes.
  const fontFamily = readValue('--font-ui') || 'sans-serif';
  const screenText = readValue('--player-screen-text');
  const screenArtist = readValue('--player-screen-artist');
  const backlight = readValue('--player-screen-backlight');
  const drawScreen = () => {
    const ctx = screenCanvas.getContext('2d')!;
    const s = SCREEN_TEXELS;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, screenCanvas.width, screenCanvas.height);
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, screenCanvas.width, screenCanvas.height);
    if (!loaded) {
      screenMap.needsUpdate = true;
      return;
    }
    ctx.scale(s, s);
    const inset = W * PLAYER_BEZEL.display;
    const dw = bezelW - inset * 2;
    const dh = bezelH - inset * 2;
    ctx.fillStyle = backlight;
    ctx.fillRect(inset, inset, dw, dh);
    const padX = W * SCREEN_TYPE.pad;
    const titleSize = W * SCREEN_TYPE.title;
    const artistSize = W * SCREEN_TYPE.artist;
    const gap = W * SCREEN_TYPE.gap;
    const block = titleSize + gap + artistSize;
    const y0 = inset + (dh - block) / 2;
    const fit = (text: string, max: number) => {
      if (ctx.measureText(text).width <= max) return text;
      let t = text;
      while (t.length > 1 && ctx.measureText(`${t}…`).width > max) t = t.slice(0, -1);
      return `${t.trimEnd()}…`;
    };
    ctx.textBaseline = 'top';
    ctx.fillStyle = screenText;
    ctx.font = `500 ${titleSize}px ${fontFamily}`;
    ctx.fillText(fit(loaded.track.title, dw - padX * 2), inset + padX, y0);
    ctx.fillStyle = screenArtist;
    ctx.font = `400 ${artistSize}px ${fontFamily}`;
    ctx.fillText(fit(loaded.track.artist, dw - padX * 2), inset + padX, y0 + titleSize + gap);
    screenMap.needsUpdate = true;
  };
  drawScreen();
  // The canvas's text needs the font loaded first, or it falls back for the first song.
  document.fonts?.load(`500 16px ${fontFamily}`).then(() => loaded && drawScreen(), () => {});

  const announce = () => {
    const t = loaded?.track;
    // Play now counts from the press, so this reads "Playing" at once rather than "Paused" while the
    // song loads. Text that hasn't changed isn't set again, so it isn't read out twice.
    const text = !t ? '' : `${deck.playing ? 'Playing' : 'Paused'}: ${t.title} by ${t.artist}`;
    if (options.status.textContent !== text) options.status.textContent = text;
    playControl.textContent = deck.playing ? 'Pause' : 'Play';
    playControl.disabled = !loaded;
    for (const d of discs) {
      d.button.textContent = d === loaded ? `Take out ${d.track.title}` : `Play ${d.track.title} by ${d.track.artist}`;
    }
  };
  announce();

  // Putting discs in and taking them out.
  const busy = () => discs.some((d) => d.state === 'loading' || d.state === 'ejecting');
  // Which way, across the player, the disc being taken out leaves.
  let ejectSide: 1 | -1 = 1;

  function insert(d: Disc) {
    if (busy() || d.state === 'loaded') return;
    // The disc coming out leaves on the side away from this one, so they don't pass through each other.
    if (loaded) eject(loaded, toPlayer(d.x, d.y).x > 0 ? -1 : 1);
    deck.load(d.track);
    d.state = 'loading';
    d.vx = d.vy = 0;
    d.tween = { start: performance.now(), from: new THREE.Vector3(d.x, d.y, restZ(d) + d.lift.value), phase: 'approach' };
    d.order = discs.length;
    if (reduced) finishInsert(d);
    wake();
  }

  function finishInsert(d: Disc) {
    const at = fromPlayer(0, loadedY);
    d.x = at.x;
    d.y = at.y;
    d.state = 'loaded';
    d.tween = null;
    loaded = d;
    restack();
    slotClick();
    drawScreen();
    glow.target = 1;
    void deck.play().then(() => {
      if (!deck.playing && loaded) glow.target = SCREEN_PAUSED;
      announce();
      wake();
    });
    announce();
  }

  function eject(d: Disc, side: 1 | -1 = 1) {
    if (d.state !== 'loaded') return;
    ejectSide = side;
    deck.load(null);
    loaded = null;
    glow.target = 0;
    d.state = 'ejecting';
    d.tween = { start: performance.now(), from: new THREE.Vector3(), phase: 'eject' };
    slotClick(undefined, true);
    drawScreen();
    announce();
    if (reduced) finishEject(d);
    wake();
  }

  function finishEject(d: Disc) {
    const at = fromPlayer(0, outsideY + (reduced ? R * 0.6 : 0));
    d.x = at.x;
    d.y = at.y;
    d.state = 'free';
    d.tween = null;
    // It leaves the slot moving up the player and a little to the side, and slides to a stop.
    const speed = reduced ? 0 : DISC_EJECT_SPEED;
    const dir = { x: 0.35 * ejectSide, y: 1 };
    const len = Math.hypot(dir.x, dir.y);
    const c = Math.cos(player.angle);
    const s = Math.sin(player.angle);
    d.vx = ((dir.x * c - dir.y * s) / len) * speed;
    d.vy = ((dir.x * s + dir.y * c) / len) * speed;
    d.order = discs.length;
    restack();
    // It drops from the slot's height to the paper.
    d.lift.value = slotZ - restZ(d);
    d.lift.target = 0;
    fitDisc(d);
  }

  /** Renumber the loose discs' stacking order from 0, keeping their order. */
  function restack() {
    const loose = discs.filter((d) => d.state !== 'loaded').sort((a, b) => a.order - b.order);
    loose.forEach((d, i) => (d.order = i));
  }

  function togglePlay() {
    if (!loaded || loaded.state !== 'loaded') return;
    if (deck.playing) {
      deck.pause();
      glow.target = SCREEN_PAUSED;
      announce();
    } else {
      glow.target = 1;
      void deck.play().then(() => {
        // A song that failed to load leaves the screen dimmed, as if paused.
        if (!deck.playing && loaded) glow.target = SCREEN_PAUSED;
        announce();
        wake();
      });
      announce();
    }
    wake();
  }

  // Keeping discs on the sheet and off the player.
  const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : clamp(v, lo, hi));
  const discRoom = () => R * Math.max(1, liftScale);
  function fitDisc(d: Disc) {
    const m = discRoom();
    d.x = within(d.x, m, sheetW - m);
    d.y = within(d.y, -sheetH + m, -m);
  }

  // The coffee mug, as circles in this canvas's units. It never moves, so they're worked out once,
  // at the font size the page opened with, like everything else here.
  const mugCircles = mugFootprint().map((c) => ({ x: c.x * rem, y: -c.y * rem, r: c.r * rem }));

  /** Push a disc out of the mug, which stays put, and bounce it off. Returns whether it hit. */
  function pushOffMug(d: Disc) {
    if (!mugSolid()) return false;
    let hit = false;
    for (const c of mugCircles) {
      const p = pushCircleOffCircle(d.x, d.y, R, c);
      if (!p) continue;
      d.x += p.nx * p.depth;
      d.y += p.ny * p.depth;
      const into = d.vx * p.nx + d.vy * p.ny;
      if (into < 0) {
        d.vx -= (1 + DISC_MUG_BOUNCE) * into * p.nx;
        d.vy -= (1 + DISC_MUG_BOUNCE) * into * p.ny;
        // Back in sheet rem, y down, for the mug: where it touched and how fast it came in.
        impact(view.sheet, (c.x + p.nx * c.r) / rem, -(c.y + p.ny * c.r) / rem, -into / rem);
      }
      hit = true;
    }
    return hit;
  }

  /** Push a loose disc out of the player, as a circle against the player's rounded outline. Returns whether it hit. */
  function pushOffPlayer(d: Disc) {
    const l = toPlayer(d.x, d.y);
    const hw = W / 2;
    const hh = L / 2;
    const r = W * PLAYER_CORNER;
    // The nearest point of the rounded rectangle to the disc's middle.
    const qx = clamp(l.x, -hw + r, hw - r);
    const qy = clamp(l.y, -hh + r, hh - r);
    let dx = l.x - qx;
    let dy = l.y - qy;
    let dist = Math.hypot(dx, dy);
    const inside = Math.abs(l.x) < hw && Math.abs(l.y) < hh && dist < r;
    if (!inside && dist >= R + r) return false;
    if (dist < 1e-6) {
      // Its middle is right inside the straight part: push it out the nearest side.
      const ex = hw - Math.abs(l.x);
      const ey = hh - Math.abs(l.y);
      if (ex < ey) [dx, dy] = [Math.sign(l.x) || 1, 0];
      else [dx, dy] = [0, Math.sign(l.y) || 1];
      dist = 0;
    } else {
      dx /= dist;
      dy /= dist;
    }
    const push = R + r - dist;
    const nx = l.x + dx * push;
    const ny = l.y + dy * push;
    const w = fromPlayer(nx, ny);
    d.x = w.x;
    d.y = w.y;
    // Bounce: the speed into the player turns round and loses some of itself.
    const c = Math.cos(player.angle);
    const s = Math.sin(player.angle);
    const wnx = dx * c - dy * s;
    const wny = dx * s + dy * c;
    const into = d.vx * wnx + d.vy * wny;
    if (into < 0) {
      d.vx -= (1 + DISC_PLAYER_BOUNCE) * into * wnx;
      d.vy -= (1 + DISC_PLAYER_BOUNCE) * into * wny;
    }
    return true;
  }

  /** A thrown disc slides on, slowing, bouncing off the sheet's edges and the player. Returns its speed. */
  function slide(d: Disc, dt: number) {
    if (reduced) d.vx = d.vy = 0;
    const speed = Math.hypot(d.vx, d.vy);
    if (speed > DISC_MAX_SPEED) {
      d.vx *= DISC_MAX_SPEED / speed;
      d.vy *= DISC_MAX_SPEED / speed;
    }
    d.x += d.vx * dt;
    d.y += d.vy * dt;
    const slow = Math.exp(-DISC_FRICTION * dt);
    d.vx *= slow;
    d.vy *= slow;
    const m = discRoom();
    if (d.x < m || d.x > sheetW - m) {
      d.x = within(d.x, m, sheetW - m);
      d.vx = (d.x < sheetW / 2 ? 1 : -1) * Math.abs(d.vx) * DISC_EDGE_BOUNCE;
    }
    if (d.y < -sheetH + m || d.y > -m) {
      d.y = within(d.y, -sheetH + m, -m);
      d.vy = (d.y < -sheetH / 2 ? 1 : -1) * Math.abs(d.vy) * DISC_EDGE_BOUNCE;
    }
    pushOffPlayer(d);
    pushOffMug(d);
    const now = Math.hypot(d.vx, d.vy);
    if (now < DISC_SLEEP_SPEED) d.vx = d.vy = 0;
    return now;
  }

  // The canvas is a box on the sheet round the player and the discs, as with the ID card: panning
  // moves it with the paper and draws nothing. It grows while things move and shrinks back once they
  // settle. Everything it has to hold is worked out here, in one place, so it can be limited later
  // when the player moves onto the canvas page and discs could be thrown far apart.
  const playerRoom = Math.hypot(W, L) / 2 + pad;
  const discPad = R * Math.max(liftScale, 1) + pad;
  const content = () => {
    let x0 = player.x - playerRoom;
    let x1 = player.x + playerRoom;
    let y0 = player.y - playerRoom;
    let y1 = player.y + playerRoom;
    for (const d of discs) {
      x0 = Math.min(x0, d.x - discPad);
      x1 = Math.max(x1, d.x + discPad);
      y0 = Math.min(y0, d.y - discPad);
      y1 = Math.max(y1, d.y + discPad);
    }
    return [x0, x1, y0, y1];
  };

  let viewX = 0;
  let viewY = 0;
  let viewW = 0;
  let viewH = 0;
  const ratioCap = matchMedia('(pointer: coarse)').matches ? PLAYER_MAX_PIXEL_RATIO_TOUCH : PLAYER_MAX_PIXEL_RATIO;
  const pixelRatio = () => Math.min(devicePixelRatio * (view.state().scale || 1), ratioCap);
  let ratio = pixelRatio();
  const gl = renderer.getContext();
  const [maxViewW, maxViewH] = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  const maxBuffer = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), maxViewW, maxViewH, 4096);
  let drawn = { left: NaN, top: NaN, w: 0, h: 0, ratio: 0 };
  let box: DOMRect | null = null;
  const onScreen = () => {
    box ??= canvas.getBoundingClientRect();
    return box.right > 0 && box.bottom > 0 && box.left < innerWidth && box.top < innerHeight;
  };

  /** Lay the canvas over everything it holds. Returns whether anything changed. */
  function frameView(settled = false, force = false) {
    const scale = view.state().scale;
    if (!scale) return false;
    const [x0, x1, y0, y1] = content();
    const block = PLAYER_VIEW_BLOCK;
    const fit = (v: number) => Math.ceil((v * k * (1 + PLAYER_VIEW_SPARE)) / block) * block;
    let w = drawn.w;
    let h = drawn.h;
    if (settled || force || !w || (x1 - x0) * k > w || (y1 - y0) * k > h) {
      w = settled || !w ? fit(x1 - x0) : Math.max(w, fit(x1 - x0));
      h = settled || !h ? fit(y1 - y0) : Math.max(h, fit(y1 - y0));
    }
    const inside = x0 * k >= drawn.left && x1 * k <= drawn.left + w && -y1 * k >= drawn.top && -y0 * k <= drawn.top + h;
    const sized = w === drawn.w && h === drawn.h && ratio === drawn.ratio;
    if (inside && sized && !settled && !force) return false;
    // On whole device pixels, so the browser never resamples the drawing.
    const step = devicePixelRatio * scale;
    const snap = (v: number) => Math.round(v * step) / step;
    const left = snap(((x0 + x1) / 2) * k - w / 2);
    const top = snap((-(y0 + y1) / 2) * k - h / 2);
    if (left === drawn.left && top === drawn.top && sized && !force) return false;
    if (!sized) {
      canvas.style.width = `${w}px`;
      canvas.style.height = `${h}px`;
      const r = Math.min(ratio, maxBuffer / Math.max(w, h), Math.sqrt(PLAYER_MAX_BUFFER_PIXELS / (w * h)));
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
    const distance = viewH / 2 / Math.tan(rad(PLAYER_FOV / 2));
    camera.position.set(viewX, viewY, distance);
    camera.near = distance - 400;
    camera.far = distance + 400;
    camera.updateProjectionMatrix();
    return true;
  }

  // Pointer handling, caught on the viewport on the way down like the ID card's, so the canvas
  // itself takes no clicks and everything under it still works.
  type Target = { kind: 'disc'; disc: Disc; dx: number; dy: number } | { kind: 'eject'; disc: Disc } | { kind: 'button' };
  let pending: { x: number; y: number; target: Target } | null = null;
  let held: { disc: Disc; dx: number; dy: number } | null = null;
  let hoverDisc: Disc | null = null;
  let hoverPlayer = false;
  let pointer = { x: 0, y: 0 };
  let lastMove = { x: 0, y: 0, t: 0 };
  let dragSpeed = { x: 0, y: 0 };
  const trail: { x: number; y: number; t: number }[] = [];
  let pressed = -1;
  let quietUntil = 0;
  let client = { clientX: 0, clientY: 0 };
  const setCursor = sheetCursor(view.viewport);
  const others = new Set<number>();

  const toPaper = (e: { clientX: number; clientY: number }) => {
    client = { clientX: e.clientX, clientY: e.clientY };
    const r = (box ??= canvas.getBoundingClientRect());
    return {
      x: viewX - viewW / 2 + ((e.clientX - r.left) / r.width) * viewW,
      y: viewY + viewH / 2 - ((e.clientY - r.top) / r.height) * viewH,
    };
  };

  const onPlayer = (x: number, y: number, margin = 0) => {
    const l = toPlayer(x, y);
    return Math.abs(l.x) <= W / 2 + margin && Math.abs(l.y) <= L / 2 + margin;
  };

  function hitTest(x: number, y: number): Target | null {
    // Loose discs, top of the stack first.
    const loose = discs.filter((d) => d.state === 'free').sort((a, b) => b.order - a.order);
    for (const d of loose) {
      if (Math.hypot(x - d.x, y - d.y) <= R * d.scale.value) return { kind: 'disc', disc: d, dx: d.x - x, dy: d.y - y };
    }
    // The loaded disc's edge above the top end.
    if (loaded?.state === 'loaded') {
      const l = toPlayer(x, y);
      if (l.y > L / 2 && Math.hypot(l.x, l.y - loadedY) <= R) return { kind: 'eject', disc: loaded };
    }
    const l = toPlayer(x, y);
    if (Math.hypot(l.x, l.y - ringY) <= buttonR * 1.1) return { kind: 'button' };
    return null;
  }

  onSheetPress(
    view.viewport,
    SHEET_PRESS_ORDER.musicPlayer,
    (e) => {
      // A press the other object on the sheet has already taken is left to it.
      const free = e.button === 0 && !e.defaultPrevented && pressed < 0 && others.size === 0;
      const pt = toPaper(e);
      const target = free && !(e.target as Element).closest(NOT_OURS) ? hitTest(pt.x, pt.y) : null;
      if (!target) {
        if (e.pointerType === 'touch' && e.pointerId !== pressed) others.add(e.pointerId);
        return;
      }
      try {
        view.viewport.setPointerCapture(e.pointerId);
      } catch {
        return;
      }
      e.preventDefault();
      // Audio unlocks only inside a press, so it's woken here, before any slide plays.
      unlockAudio();
      if (target.kind === 'disc') prepare(target.disc.track).catch(() => {});
      pressed = e.pointerId;
      pending = { x: e.clientX, y: e.clientY, target };
      pointer = pt;
      lastMove = { x: pt.x, y: pt.y, t: performance.now() };
      trail.length = 0;
      if (target.kind === 'button') press.target = 1;
      wake();
    },
  );

  window.addEventListener('pointermove', (e) => {
    if (pressed >= 0 && e.pointerId !== pressed) return;
    if (pressed < 0 && !view.viewport.contains(e.target as Node)) return;
    const pt = toPaper(e);
    pointer = pt;
    if (pending?.target.kind === 'disc' && Math.hypot(e.clientX - pending.x, e.clientY - pending.y) >= CARD_DRAG_THRESHOLD) {
      const { disc, dx, dy } = pending.target;
      pending = null;
      held = { disc, dx, dy };
      disc.state = 'held';
      disc.vx = disc.vy = 0;
      disc.order = discs.length;
      restack();
      disc.lift.target = liftHeight;
      disc.scale.target = liftScale;
      hoverDisc = null;
      setCursor('grabbing');
    }
    if (held) {
      const now = performance.now();
      const dt = Math.max(1, now - lastMove.t);
      dragSpeed.x = dragSpeed.x * DISC_DRAG_SMOOTHING + ((pt.x - lastMove.x) / dt) * (1 - DISC_DRAG_SMOOTHING);
      dragSpeed.y = dragSpeed.y * DISC_DRAG_SMOOTHING + ((pt.y - lastMove.y) / dt) * (1 - DISC_DRAG_SMOOTHING);
      lastMove = { x: pt.x, y: pt.y, t: now };
      trail.push(lastMove);
      while (trail.length > 2 && now - trail[0].t > DISC_THROW_WINDOW) trail.shift();
    } else if (!pending) {
      // Another object, or the sheet, has a button held down: leave it alone.
      if (performance.now() < quietUntil || e.buttons) return;
      const wasDisc = hoverDisc;
      const wasPlayer = hoverPlayer;
      const free = !(e.target as Element).closest(NOT_OURS);
      const hit = free ? hitTest(pt.x, pt.y) : null;
      hoverDisc = hit?.kind === 'disc' ? hit.disc : null;
      hoverPlayer = free && !hoverDisc && onPlayer(pt.x, pt.y);
      setCursor(hit ? (hit.kind === 'disc' ? 'grab' : 'pointer') : null);
      if (!wasDisc && !hoverDisc && !wasPlayer && !hoverPlayer) return;
    }
    wake();
  });

  const throwSpeed = () => {
    const now = performance.now();
    const a = trail[0];
    const b = trail[trail.length - 1];
    if (!a || !b || a === b || now - b.t > DISC_THROW_WINDOW / 2) return { x: 0, y: 0 };
    const dt = Math.max(b.t - a.t, 1) / 1000;
    const v = { x: (b.x - a.x) / dt, y: (b.y - a.y) / dt };
    return Number.isFinite(v.x) && Number.isFinite(v.y) ? v : { x: 0, y: 0 };
  };

  const release = (e: PointerEvent) => {
    others.delete(e.pointerId);
    if (e.pointerId !== pressed) return;
    pressed = -1;
    if (view.viewport.hasPointerCapture(e.pointerId)) view.viewport.releasePointerCapture(e.pointerId);
    const cancelled = e.type !== 'pointerup';
    // Phones count only the end of a tap as the gesture that may start sound, so audio is woken
    // here as well as on the press.
    if (!cancelled) unlockAudio();
    press.target = 0;
    if (pending && !cancelled) {
      // A press that never became a drag is a click.
      const t = pending.target;
      if (t.kind === 'disc') insert(t.disc);
      else if (t.kind === 'eject') eject(t.disc);
      else togglePlay();
    }
    if (held) {
      const d = held.disc;
      d.x = pointer.x + held.dx;
      d.y = pointer.y + held.dy;
      fitDisc(d);
      pushOffMug(d);
      d.lift.target = 0;
      d.scale.target = 1;
      d.state = 'free';
      held = null;
      if (!cancelled && onPlayer(d.x, d.y, R * DISC_DROP_MARGIN) && !busy()) {
        insert(d);
      } else {
        const v = reduced ? { x: 0, y: 0 } : throwSpeed();
        const speed = Math.hypot(v.x, v.y);
        const cap = speed > DISC_MAX_SPEED ? DISC_MAX_SPEED / speed : 1;
        d.vx = v.x * cap;
        d.vy = v.y * cap;
        // Let go half over the player without a throw, it would never slide, so nothing would push
        // it out of the metal.
        pushOffPlayer(d);
      }
    }
    pending = null;
    dragSpeed = { x: 0, y: 0 };
    setCursor(null);
    wake();
  };
  window.addEventListener('pointerup', release);
  window.addEventListener('pointercancel', release);
  view.viewport.addEventListener('lostpointercapture', release);
  window.addEventListener('resize', () => (box = null));
  window.addEventListener('scroll', () => (box = null), { capture: true, passive: true });
  view.viewport.addEventListener('pointerleave', () => {
    if (held || (!hoverDisc && !hoverPlayer)) return;
    hoverDisc = null;
    hoverPlayer = false;
    wake();
  });

  // The keyboard and screen reader buttons. A click from them is a press too, so audio unlocks.
  for (const d of discs) {
    d.button.addEventListener('click', () => {
      unlockAudio();
      if (d === loaded) eject(d);
      else insert(d);
    });
  }
  playControl.addEventListener('click', () => {
    unlockAudio();
    togglePlay();
  });

  /** Lay each button over its object. Done only once things settle, not every frame. */
  function placeControls() {
    const place = (el: HTMLElement, x: number, y: number, size: number) => {
      el.style.left = `${(x - size / 2) * k}px`;
      el.style.top = `${(-y - size / 2) * k}px`;
      el.style.width = el.style.height = `${size * k}px`;
    };
    for (const d of discs) place(d.button, d.x, d.y, D);
    const c = fromPlayer(0, ringY);
    place(playControl, c.x, c.y, buttonR * 2);
  }

  // Drawing
  const m = new THREE.Matrix4();
  const q = new THREE.Quaternion();
  const e3 = new THREE.Euler();
  const v3 = new THREE.Vector3();
  const s3 = new THREE.Vector3();
  const local = new THREE.Vector3();

  /** Where a disc is going in or out: its position in the world, for the time now. Returns whether it's done. */
  function tweenStep(d: Disc, now: number) {
    const t = d.tween!;
    if (t.phase === 'approach') {
      const p = Math.min(1, (now - t.start) / DISC_APPROACH_MS);
      const e = easeInOut(p);
      const to = fromPlayer(0, outsideY);
      d.x = t.from.x + (to.x - t.from.x) * e;
      d.y = t.from.y + (to.y - t.from.y) * e;
      // It rises on the way, so it never cuts through the player, and arrives at the slot's height.
      const z = t.from.z + (slotZ - t.from.z) * e + Math.sin(p * Math.PI) * T * DISC_ARC;
      d.lift.value = z - restZ(d);
      d.lift.velocity = 0;
      d.lift.target = d.lift.value;
      if (p >= 1) d.tween = { start: now, from: new THREE.Vector3(), phase: 'insert' };
      return false;
    }
    if (t.phase === 'insert') {
      const p = Math.min(1, (now - t.start) / DISC_INSERT_MS);
      const at = fromPlayer(0, outsideY + (loadedY - outsideY) * easeOut(p));
      d.x = at.x;
      d.y = at.y;
      if (p >= 1) finishInsert(d);
      return p >= 1;
    }
    const p = Math.min(1, (now - t.start) / DISC_EJECT_MS);
    const at = fromPlayer(0, loadedY + (outsideY - loadedY) * easeOut(p));
    d.x = at.x;
    d.y = at.y;
    if (p >= 1) finishEject(d);
    return p >= 1;
  }

  function placeDiscs() {
    // The player as drawn, for the discs riding in it.
    playerRoot.updateMatrixWorld(true);
    for (const d of discs) {
      const inside = d.state === 'loaded' || d.tween?.phase === 'insert' || d.tween?.phase === 'eject';
      if (inside) {
        // In the slot, it moves with the player's lean.
        const l = toPlayer(d.x, d.y);
        local.set(l.x, l.y, 0);
        v3.copy(local).applyMatrix4(playerLean.matrixWorld);
        q.setFromRotationMatrix(playerLean.matrixWorld);
        s3.setScalar(1);
      } else {
        const lean = (Math.abs(Math.sin(d.leanX.value)) + Math.abs(Math.sin(d.leanY.value))) * R * d.scale.value;
        v3.set(d.x, d.y, restZ(d) + d.lift.value + lean);
        e3.set(d.leanX.value, d.leanY.value, 0);
        q.setFromEuler(e3);
        s3.setScalar(d.scale.value);
      }
      m.compose(v3, q, s3);
      discMesh.setMatrixAt(d.index, m);
      // Shadows: a tight one at rest that gives way to the lifted one as it rises. None in the slot.
      const up = inside ? 0 : clamp(d.lift.value / liftHeight, 0, 1);
      const base = restZ(d) - discT / 2 - 0.1;
      for (const s of [d.contact, d.lifted]) {
        s.position.set(d.x, d.y, base);
        s.scale.setScalar(d.scale.value);
      }
      (d.contact.material as THREE.MeshBasicMaterial).opacity = 1 - up;
      (d.lifted.material as THREE.MeshBasicMaterial).opacity = up;
      d.contact.visible = !inside && up < 0.999;
      d.lifted.visible = !inside && up > 0.001;
    }
    discMesh.instanceMatrix.needsUpdate = true;
  }

  function stepSprings(dt: number) {
    let tx = 0;
    let ty = 0;
    if (hoverPlayer && !held) {
      const l = toPlayer(pointer.x, pointer.y);
      tx = -clamp(l.y / (L / 2), -1, 1) * PLAYER_HOVER_TILT;
      ty = clamp(l.x / (W / 2), -1, 1) * PLAYER_HOVER_TILT;
    }
    leanX.target = rad(tx);
    leanY.target = rad(ty);
    const springs: Spring[] = [leanX, leanY, press, glow];
    for (const d of discs) {
      let dx = 0;
      let dy = 0;
      if (held?.disc === d) {
        const fade = Math.exp((-dt * 1000) / DISC_DRAG_TILT_FADE);
        dragSpeed.x *= fade;
        dragSpeed.y *= fade;
        dy = clamp(dragSpeed.x * DISC_DRAG_TILT_PER_SPEED, -DISC_DRAG_TILT_MAX, DISC_DRAG_TILT_MAX);
        dx = clamp(-dragSpeed.y * DISC_DRAG_TILT_PER_SPEED, -DISC_DRAG_TILT_MAX, DISC_DRAG_TILT_MAX);
      } else if (hoverDisc === d) {
        dx = -clamp((pointer.y - d.y) / R, -1, 1) * DISC_HOVER_TILT;
        dy = clamp((pointer.x - d.x) / R, -1, 1) * DISC_HOVER_TILT;
      }
      d.leanX.target = rad(dx);
      d.leanY.target = rad(dy);
      const own = d.tween?.phase === 'approach' ? [d.leanX, d.leanY, d.scale] : [d.lift, d.leanX, d.leanY, d.scale];
      springs.push(...own);
    }
    for (const s of springs) {
      if (reduced) s.snap();
      else s.step(dt, CARD_SPRING.stiffness, CARD_SPRING.damping);
    }
    for (const d of discs) {
      if (d.lift.value < 0 && !d.tween) {
        d.lift.value = 0;
        d.lift.velocity = -d.lift.velocity * DISC_BOUNCE;
      }
    }
    return springs.some((s) => !s.settled);
  }

  function placePlayer() {
    const clearance = (Math.abs(Math.sin(leanX.value)) * L + Math.abs(Math.sin(leanY.value)) * W) * 0.5;
    playerLean.position.z = T / 2 + clearance;
    playerLean.rotation.set(leanX.value, leanY.value, 0);
    button.position.z = -press.value * T * PLAYER_BUTTON_TRAVEL;
    glass.emissiveIntensity = Math.max(0, glow.value);
  }

  // Draw only while something moves.
  let raf = 0;
  let last = 0;
  let stale = false;
  function frame(now: number) {
    raf = 0;
    const dt = Math.min(Math.max(0, now - last) / 1000, 0.05);
    last = now;
    let moving = !!held;
    for (const d of discs) {
      if (d.tween) {
        tweenStep(d, now);
        moving = true;
      } else if (d.state === 'held' && held) {
        d.x = pointer.x + held.dx;
        d.y = pointer.y + held.dy;
        fitDisc(d);
        // A held disc is carried below the mug's rim, so it stops against the mug's side.
        pushOffMug(d);
      } else if (d.state === 'free' && (d.vx || d.vy)) {
        if (slide(d, dt) > 0) moving = true;
      }
    }
    const springing = stepSprings(dt);
    placePlayer();
    placeDiscs();
    frameView();
    if (!moving && !springing) {
      frameView(true);
      placeControls();
    }
    stale = !onScreen();
    if (!stale) renderer.render(scene, camera);
    if (moving || springing) raf = requestAnimationFrame(frame);
  }
  function wake() {
    if (!raf) {
      last = performance.now();
      raf = requestAnimationFrame(frame);
    }
  }

  let sharpen = 0;
  const remakeBuffer = () => {
    ratio = pixelRatio();
    if (frameView(false, true) && !(stale = !onScreen())) renderer.render(scene, camera);
  };
  view.onChange(() => {
    quietUntil = performance.now() + PLAYER_PAN_QUIET;
    box = null;
    if (held) {
      pointer = toPaper(client);
      wake();
    } else if (hoverDisc || hoverPlayer) {
      hoverDisc = null;
      hoverPlayer = false;
      wake();
    }
    if (stale && !raf && onScreen()) {
      stale = false;
      renderer.render(scene, camera);
    }
    if (pixelRatio() !== ratio) {
      clearTimeout(sharpen);
      sharpen = window.setTimeout(remakeBuffer, PLAYER_PAN_QUIET);
    }
  });

  // A font size change resizes the sheet. Discs past its new edges are brought back inside.
  let sheetSize = `${view.sheet.offsetWidth}x${view.sheet.offsetHeight}`;
  new ResizeObserver(() => {
    const size = `${view.sheet.offsetWidth}x${view.sheet.offsetHeight}`;
    if (size === sheetSize) return;
    sheetSize = size;
    measureSheet();
    for (const d of discs) {
      if (d.state !== 'free') continue;
      fitDisc(d);
      pushOffPlayer(d);
      pushOffMug(d);
    }
    frameView(true, true);
    placeControls();
    wake();
  }).observe(view.sheet);

  // A lost graphics context comes back with the studio reflection blank, so it's drawn again.
  canvas.addEventListener('webglcontextrestored', () => {
    studios.dark.dispose();
    studios.lit.dispose();
    studios = makeStudios();
    scene.environment = studios.dark.texture;
    metal.envMap = studios.lit.texture;
    metal.needsUpdate = true;
    frameView(false, true);
    stale = !onScreen();
    if (!stale) renderer.render(scene, camera);
    wake();
  });

  discs.forEach((d) => {
    fitDisc(d);
    pushOffPlayer(d);
    pushOffMug(d);
  });
  placePlayer();
  placeDiscs();
  frameView(true, true);
  placeControls();
  await renderer.compileAsync(scene, camera);
  wake();

  if (import.meta.env.DEV) {
    const { registerStill } = await import('./still');
    const drawAt = (r: number) => {
      ratio = r;
      frameView(true, true);
      renderer.render(scene, camera);
    };
    registerStill('music-player', {
      canvas,
      sheet: view.sheet,
      scale: () => view.state().scale,
      place: options.place,
      shoot: drawAt,
      restore: () => drawAt(pixelRatio()),
    });
  }
}
