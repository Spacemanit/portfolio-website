// Helpers shared by the 3D objects that lie on the paper. Each object builds its own scene, but
// they draw shadows, rounded outlines and studio reflections the same way, so they look like they
// sit on the same desk under the same light.

import * as THREE from 'three';
import { readLength, readNumber, readValue, type Shadow } from '../shared/tokens';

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

/**
 * The one sun over the sheet, from --sun-x and --sun-y in tokens.css: a direction with x right,
 * y up the page and z up off the paper. It isn't normalised.
 */
export function sun() {
  return { x: readNumber('--sun-x'), y: readNumber('--sun-y'), z: 1 };
}

/**
 * The one shadow on the sheet, read from the tokens once: shadowRule()(height) is what something
 * `height` CSS px off the paper casts. It falls away from the sun by the height (plus
 * --shadow-rest) times --shadow-length, and its blur grows with the height. x and y are in screen
 * directions (y down), and the blur is a CSS blur radius, as in a box-shadow, so it matches the
 * --shadow-lifted token the prints use. Keep the rule when it's needed every frame, since reading
 * the tokens again each time is slow.
 */
export function shadowRule() {
  const light = sun();
  const rest = readLength('--shadow-rest');
  const length = readNumber('--shadow-length');
  const blur = readLength('--shadow-blur');
  const soften = readNumber('--shadow-soften');
  const color = readValue('--shadow-color');
  return (height: number): Shadow => {
    // Nothing lies perfectly flat, so everything casts from a little higher than it is.
    const h = height + rest;
    return { x: (-light.x / light.z) * length * h, y: (light.y / light.z) * length * h, blur: blur + soften * h, spread: 0, color };
  };
}

/** The one shadow for a single height, for things drawn once. */
export const sunShadow = (height: number) => shadowRule()(height);

/**
 * Any CSS colour, such as the shadow's, split into a three.js colour and its alpha. The browser
 * reads it by painting one pixel, so hex, rgb() with percentages and named colours all work.
 */
export function splitAlpha(css: string) {
  const ctx = document.createElement('canvas').getContext('2d', { willReadFrequently: true })!;
  ctx.canvas.width = ctx.canvas.height = 1;
  ctx.fillStyle = css;
  ctx.fillRect(0, 0, 1, 1);
  const [r, g, b, a] = ctx.getImageData(0, 0, 1, 1).data;
  return { color: new THREE.Color().setRGB(r / 255, g / 255, b / 255, THREE.SRGBColorSpace), alpha: a / 255 };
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
 * A drawn shadow for an object that turns. The sun doesn't turn with the object, so each layer is
 * drawn centred and moved by its own offset on the paper, not inside the picture: the shadow falls
 * down and to the right however the object lies, the way the prints' CSS shadows do. One quad per
 * layer, so the cost is a quad or two more than a single picture.
 */
export class TurningShadow {
  readonly meshes: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>[];
  private readonly offsets: { x: number; y: number }[];

  constructor(w: number, h: number, r: number, layers: Shadow[], pad: number) {
    const geometry = new THREE.PlaneGeometry(w + pad * 2, h + pad * 2);
    this.offsets = layers.map((s) => ({ x: s.x, y: s.y }));
    this.meshes = layers.map(
      (s) =>
        new THREE.Mesh(
          geometry,
          new THREE.MeshBasicMaterial({ map: shadowTexture(w, h, r, [{ ...s, x: 0, y: 0 }], pad), transparent: true, depthWrite: false }),
        ),
    );
  }

  /** Put it under an object whose middle is at (x, y) in the world, turned by `angle`. */
  place(x: number, y: number, z: number, angle = 0, scale = 1) {
    this.meshes.forEach((m, i) => {
      // Down the page on screen is down in y in the world.
      m.position.set(x + this.offsets[i].x * scale, y - this.offsets[i].y * scale, z);
      m.rotation.z = angle;
      m.scale.setScalar(scale);
    });
  }

  set opacity(value: number) {
    for (const m of this.meshes) m.material.opacity = value;
  }

  set visible(value: boolean) {
    for (const m of this.meshes) m.visible = value;
  }

  set renderOrder(value: number) {
    for (const m of this.meshes) m.renderOrder = value;
  }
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
 * colour, and the panels are added in the order given. `size` is the px per cube face it's drawn at.
 */
export function studioEnvironment(pmrem: THREE.PMREMGenerator, background: string, panels: Panel[], size = 256) {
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
  const target = pmrem.fromScene(room, 0.02, 0.1, 100, { size });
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
    viewport.addEventListener(
      'pointerdown',
      (e) => {
        // One object going wrong mustn't stop the others under it hearing the press.
        for (const q of list) {
          try {
            q.handle(e);
          } catch (err) {
            reportError(err);
          }
        }
      },
      { capture: true },
    );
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

/** Call `resized` when the sheet changes size, as it does with the browser's font size. */
export function onSheetResize(view: SheetView, resized: () => void) {
  let size = `${view.sheet.offsetWidth}x${view.sheet.offsetHeight}`;
  // The observer also reports once when it starts, which is skipped, since nothing has changed.
  new ResizeObserver(() => {
    const now = `${view.sheet.offsetWidth}x${view.sheet.offsetHeight}`;
    if (now === size) return;
    size = now;
    resized();
  }).observe(view.sheet);
}

/** Turn an angle difference into the short way round, between -π and π. */
export const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a));
