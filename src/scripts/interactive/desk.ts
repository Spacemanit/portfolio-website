// Helpers shared by the 3D objects that lie on the paper: the club ID card and the music player.
// Each object builds its own scene, but they draw shadows, rounded outlines and studio reflections
// the same way, so they look like they sit on the same desk under the same light.

import * as THREE from 'three';
import type { Shadow } from '../shared/tokens';

const rad = THREE.MathUtils.degToRad;

/**
 * Fill a shape blurred by `deviation` px. Safari ignores the canvas `filter`, so the blur comes
 * from the canvas shadow instead: the shape is drawn far off to the side and only its shadow is
 * cast back into place. Shadows ignore the canvas transform, so `scale` sizes them by hand.
 */
export function blurredFill(ctx: CanvasRenderingContext2D, color: string, deviation: number, scale: number, shape: () => void) {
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
export function roundedRect(path: THREE.Path, w: number, h: number, r: number, cx = 0, cy = 0) {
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
 * Only its opacity changes as the object lifts. `pad` is the room left round the shape for the blur.
 */
export function shadowTexture(w: number, h: number, r: number, layers: Shadow[], pad: number) {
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
 * One soft box in a studio: `angle` degrees off straight up, towards `bearing` degrees (0 is up
 * the page, 90 is to the right), `w` by `h` degrees in size, at `power` times white at its
 * brightest, turned by `spin` degrees.
 */
export interface Panel {
  angle: number;
  bearing: number;
  w: number;
  h: number;
  power: number;
  spin?: number;
}

/**
 * What glossy plastic and metal reflect. Real product shots are lit with a few soft boxes in a
 * dark room, so a glossy surface only shines where a box is reflected and keeps its true colour
 * everywhere else. Built in code, so there's no image to download. `background` is the room's
 * colour, and the panels are added in the order given.
 */
export function studioEnvironment(pmrem: THREE.PMREMGenerator, background: string, panels: Panel[]) {
  const room = new THREE.Scene();
  room.background = new THREE.Color(background);
  const plane = new THREE.PlaneGeometry(1, 1);
  const materials: THREE.Material[] = [];
  // Soft boxes, not hard-edged sheets: bright in the middle and feathered out to the dark room,
  // so a reflection crossing a surface fades in and out instead of cutting across it.
  const glow = document.createElement('canvas');
  glow.width = glow.height = 128;
  {
    const ctx = glow.getContext('2d')!;
    ctx.fillStyle = 'black';
    ctx.fillRect(0, 0, 128, 128);
    blurredFill(ctx, 'white', 22, 1, () => ctx.roundRect(40, 40, 48, 48, 18));
  }
  const glowMap = new THREE.CanvasTexture(glow);
  for (const { angle, bearing, w, h, power, spin = 0 } of panels) {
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
  }
  const target = pmrem.fromScene(room, 0.02);
  plane.dispose();
  glowMap.dispose();
  materials.forEach((m) => m.dispose());
  return target;
}

export function loadImage(src: string) {
  return new Promise<HTMLImageElement>((resolve, reject) => {
    const img = new Image();
    img.decoding = 'async';
    // Loaded isn't decoded: without this the image can decode on the main thread the first time
    // it's uploaded. Safari sometimes rejects decode() on a good image, so a failure still resolves
    // rather than leaving the object blank.
    img.onload = () =>
      img
        .decode()
        .catch(() => {})
        .then(() => resolve(img));
    img.onerror = reject;
    img.src = src;
  });
}

/**
 * The sheet a desk object lies on and how it's panned. On the canvas page it's the panned sheet;
 * on a test page it's the page itself.
 */
export interface SheetView {
  /** The fixed box the sheet is panned inside. Presses on the object are caught here. */
  viewport: HTMLElement;
  /** The sheet itself, which the canvas sits in. The object stays inside it. */
  sheet: HTMLElement;
  /** The sheet's pan in viewport px and its scale. */
  state: () => { x: number; y: number; scale: number };
  /** Calls back on every pan, pinch and resize, in the frame the sheet moves. */
  onChange: (callback: () => void) => void;
}

/** Wait until the sheet and viewport have a size. A sheet that isn't laid out yet has none. */
export async function sheetReady(view: SheetView) {
  const ready = () => view.sheet.offsetWidth && view.viewport.clientWidth;
  if (ready()) return;
  await new Promise<void>((resolve) => {
    const wait = new ResizeObserver(() => {
      if (!ready()) return;
      wait.disconnect();
      resolve();
    });
    wait.observe(view.sheet);
    wait.observe(view.viewport);
  });
}

const pressQueues = new WeakMap<HTMLElement, { order: number; handle: (e: PointerEvent) => void }[]>();

/**
 * Catch presses on the viewport on their way down, for an object on the sheet. Where objects
 * overlap, the one drawn on top must win, and a capture listener's place in line would otherwise
 * be whichever object finished loading first. So every object goes through one listener, in
 * `order`, highest first. An object that takes a press calls `preventDefault()`, and the rest
 * leave a press that's already taken.
 */
export function onSheetPress(viewport: HTMLElement, order: number, handle: (e: PointerEvent) => void) {
  let queue = pressQueues.get(viewport);
  if (!queue) {
    const list: { order: number; handle: (e: PointerEvent) => void }[] = [];
    queue = list;
    pressQueues.set(viewport, list);
    viewport.addEventListener('pointerdown', (e) => list.forEach((q) => q.handle(e)), { capture: true });
  }
  queue.push({ order, handle });
  queue.sort((a, b) => b.order - a.order);
}

const cursors = new WeakMap<HTMLElement, { rest: string; owner: object | null }>();

/**
 * The viewport's cursor, shared by the objects on the sheet. Each sets it for its own parts and
 * hands it back with `null`, which only puts back the sheet's own cursor if this object was the one
 * that last set it. Without this, an object the pointer had just left reset the cursor another had
 * just set.
 */
export function sheetCursor(viewport: HTMLElement) {
  let shared = cursors.get(viewport);
  if (!shared) {
    shared = { rest: viewport.style.cursor, owner: null };
    cursors.set(viewport, shared);
  }
  const s = shared;
  const me = {};
  return (cursor: string | null) => {
    if (cursor) {
      s.owner = me;
      if (viewport.style.cursor !== cursor) viewport.style.cursor = cursor;
    } else if (s.owner === me) {
      s.owner = null;
      viewport.style.cursor = s.rest;
    }
  };
}
