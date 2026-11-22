// The host the 3D objects on the sheet (the ID card, the music player and the mug) share. Each
// object file keeps what makes it that object: the scene, the models, the physics, how its canvas
// is laid out and what the pointer does. Everything that is the same for all three lives here: the
// renderer, the pixel ratio and what the GPU can hold, the frame loop, the adaptive resolution, the
// canvas's cached place on screen, the pan and pinch handling, a lost graphics context, and the
// dev-only hook that remakes the still pictures.

import * as THREE from 'three';
import { DESK_OBJECT_ADAPTIVE as ADAPTIVE } from '../../config/desk-objects';
import type { SheetView } from './desk';

type PointerKind = 'move' | 'up' | 'cancel';

export interface PointerHub {
  /** Run `handler` on every window `pointermove`, `pointerup` or `pointercancel`, in the order they were added. */
  on: (kind: PointerKind, handler: (e: PointerEvent) => void) => void;
}

const handlers: Record<PointerKind, ((e: PointerEvent) => void)[]> = { move: [], up: [], cancel: [] };

/**
 * One `pointermove`, one `pointerup` and one `pointercancel` listener on the window, added the
 * first time any object asks for that kind. Presses go through `onSheetPress` in desk.ts instead,
 * which has an order for objects that overlap.
 */
export const pointerHub: PointerHub = {
  on(kind, handler) {
    const list = handlers[kind];
    if (!list.length) window.addEventListener(`pointer${kind}`, (e) => list.forEach((h) => h(e as PointerEvent)));
    list.push(handler);
  },
};

export interface DeskObjectSpec {
  canvas: HTMLCanvasElement;
  view: SheetView;
  /** Names the object's still picture, and its hook for making it. */
  name: 'id-card' | 'music-player' | 'coffee-mug';
  /** Where the object stands on the sheet, in rem, for the still's box. */
  place: { x: number; y: number };
  /** Multisampling costs four times the buffer memory, so it's only used on screens less dense than this. */
  antialiasBelow: number;
  /** The most device pixels per CSS px, on a mouse device and on a touch one. */
  maxRatio: number;
  maxRatioTouch: number;
  /** The most device pixels the drawing buffer may hold. */
  maxBufferPixels: number;
  /** How long in ms the sheet must be still before a pinch remakes the buffer. */
  panQuiet: number;
  /**
   * Lay out the canvas and the camera for this pixel ratio (also `obj.ratio()`). `settled` lets the
   * canvas shrink to fit and `force` redoes it even if nothing seems to have changed. Returns false
   * if nothing changed, so nothing is drawn for nothing.
   */
  fit: (ratio: number, opts: { settled: boolean; force: boolean }) => boolean;
  /** Advance the object by `dt` seconds. Returns true while anything still moves. */
  step: (dt: number, now: number) => boolean;
  /** Draw one frame. */
  draw: () => void;
  /** Called after a lost graphics context comes back: draw the studio reflections again. */
  restore: () => void;
  /** Called on every pan, pinch and resize of the sheet, after the host has cleared its cached box. */
  onPan?: () => void;
  /** Called when the reduced-motion setting changes. */
  onReduced?: (reduced: boolean) => void;
}

export interface DeskObject {
  renderer: THREE.WebGLRenderer;
  /** Start drawing frames, if they aren't already. */
  wake: () => void;
  /** Whether any of the canvas is in the window. */
  onScreen: () => boolean;
  /** Where the canvas is on screen, read once and kept until the canvas or the sheet moves. */
  box: () => DOMRect;
  resetBox: () => void;
  /** The live prefers-reduced-motion setting. */
  reduced: () => boolean;
  /** The device pixels per CSS px the buffer was last made at. */
  ratio: () => number;
  /** Whether the sheet has just been panned or pinched and the object should leave the pointer alone. */
  quiet: () => boolean;
  /** The most pixels the GPU can draw across, in either direction. */
  maxBuffer: number;
  /** The most pixels the buffer may hold. */
  maxBufferPixels: number;
  /** Remake the buffer at the pixel ratio needed now, and draw into it. */
  remake: () => void;
  /** Lay the canvas out at the current ratio. Returns whether anything changed. */
  fit: (settled?: boolean, force?: boolean) => boolean;
  /** Offer the still-making hook. Call once the object has drawn for the first time. */
  register: () => void;
  pointer: PointerHub;
}

export function createDeskObject(spec: DeskObjectSpec): DeskObject {
  const { canvas, view } = spec;
  // No tone mapping: a print must come out in the exact colours it was designed in, and every tone
  // curve shifts them, darkening the near-blacks most.
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: devicePixelRatio < spec.antialiasBelow, alpha: true });
  renderer.setClearColor(0x000000, 0);
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.toneMapping = THREE.NoToneMapping;

  // Read live, so turning reduced motion on takes effect straight away.
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  let reduced = reduceMotion.matches;
  reduceMotion.addEventListener('change', () => {
    reduced = reduceMotion.matches;
    spec.onReduced?.(reduced);
  });

  // Device pixels per CSS px of the canvas. It follows the sheet's scale, but only once a pinch has
  // stopped (see view.onChange), so a pinch doesn't reallocate the buffer every frame. A slow
  // device lowers the cap (see judge), and it climbs back to the ceiling once frames are quick again.
  const ratioCeiling = matchMedia('(pointer: coarse)').matches ? spec.maxRatioTouch : spec.maxRatio;
  let ratioCap = ratioCeiling;
  const pixelRatio = () => Math.min(devicePixelRatio * (view.state().scale || 1), ratioCap);
  let ratio = pixelRatio();
  // Many phone GPUs can't draw into a buffer wider than this, and silently shrink a bigger one.
  const gl = renderer.getContext();
  const [maxViewW, maxViewH] = gl.getParameter(gl.MAX_VIEWPORT_DIMS) as Int32Array;
  const maxBuffer = Math.min(gl.getParameter(gl.MAX_RENDERBUFFER_SIZE), maxViewW, maxViewH, 4096);

  // Where the canvas sits on screen. Reading it forces layout, so it's kept until the canvas or the
  // sheet moves rather than read on every pointer move.
  let box: DOMRect | null = null;
  const getBox = () => (box ??= canvas.getBoundingClientRect());
  const onScreen = () => {
    const b = getBox();
    return b.right > 0 && b.bottom > 0 && b.left < innerWidth && b.top < innerHeight;
  };
  window.addEventListener('resize', () => (box = null));
  window.addEventListener('scroll', () => (box = null), { capture: true, passive: true });

  let quietUntil = 0;
  // An object that settled off screen isn't drawn, so it's drawn once it comes back into view.
  let stale = false;

  const fit = (settled = false, force = false) => spec.fit(ratio, { settled, force });

  // Draw only while something moves.
  let raf = 0;
  let last = 0;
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
  // How many that takes. It doubles each time the device turns out too slow again, so one that's on
  // the edge settles instead of switching between sharp and soft.
  let quickNeeded = ADAPTIVE.quickFrameCount;
  // Frames to leave out of the count: the first after a wake, whose gap runs from before it was
  // asked for, and the first few after a new buffer, which are slow to make.
  let unjudged = 0;
  let sharpen = 0;

  /** Remake the buffer at the pixel ratio needed now, and draw into it. */
  const remake = () => {
    ratio = pixelRatio();
    unjudged = ADAPTIVE.settleFrames;
    // A new buffer starts out blank, so it's drawn at once rather than shown empty for a frame.
    if (fit(false, true) && !(stale = !onScreen())) spec.draw();
  };

  const sharpenSoon = () => {
    clearTimeout(sharpen);
    sharpen = window.setTimeout(remake, spec.panQuiet);
  };

  /** Change the pixel ratio cap, and remake the buffer if that changes what's drawn. */
  const setRatioCap = (cap: number) => {
    ratioCap = cap;
    frames = quickFrames = 0;
    if (pixelRatio() === ratio) return;
    // Mid-pinch the buffer waits until the sheet is still, like any other pinch.
    if (performance.now() < quietUntil) sharpenSoon();
    else remake();
  };

  function judge(gap: number) {
    if (unjudged > 0) {
      unjudged--;
      return;
    }
    // A switched-away tab or a stalled page leaves one huge gap that says nothing about the
    // device, and two frames can land almost together.
    if (gap > ADAPTIVE.frameGapMax || gap < ADAPTIVE.frameGapMin) return;
    recent.push(gap);
    if (recent.length > 5) recent.shift();
    if (recent.length === 5) quickest = Math.min(quickest, [...recent].sort((a, b) => a - b)[2]);
    frameMs = frames ? frameMs * 0.9 + gap * 0.1 : gap;
    frames++;
    const slow = frameMs > ADAPTIVE.slowFrame && frameMs > quickest * ADAPTIVE.slowFrameRatio;
    if (slow) {
      quickFrames = 0;
      if (frames >= ADAPTIVE.slowFrameCount && ratioCap > ADAPTIVE.ratioFloor) {
        if (ratioCap < ratioCeiling) quickNeeded *= 2;
        setRatioCap(Math.max(ADAPTIVE.ratioFloor, Math.min(ratioCap, ratio) - ADAPTIVE.ratioStep));
      }
    } else if (++quickFrames >= quickNeeded && ratioCap < ratioCeiling) {
      setRatioCap(Math.min(ratioCeiling, ratioCap + ADAPTIVE.ratioStep));
    }
  }

  function frame(now: number) {
    raf = 0;
    // A frame's timestamp is when the frame began, which can be before the wake that asked for it,
    // so the gap is kept from going negative and leaving the physics owing time it never steps off.
    const gap = Math.max(0, now - last);
    const dt = Math.min(gap / 1000, 0.05);
    last = now;
    const moving = spec.step(dt, now);
    // Off screen it still settles, but nobody would see it drawn.
    stale = !onScreen();
    if (!stale) spec.draw();
    if (moving) {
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

  // A pan moves the canvas with the sheet and needs nothing more than a fresh box. A pinch changes
  // how many pixels the object needs, but the browser scales the canvas with the sheet meanwhile,
  // so the buffer is only remade, sharp at the new size, once the pinch has stopped.
  view.onChange(() => {
    quietUntil = performance.now() + spec.panQuiet;
    box = null;
    spec.onPan?.();
    if (stale && !raf && onScreen()) {
      stale = false;
      spec.draw();
    }
    if (pixelRatio() !== ratio) sharpenSoon();
  });

  // A phone short on memory can take the graphics context away and give it back later. While it's
  // gone the still picture shows again. three.js uploads the textures again by itself, but the
  // reflection maps were drawn on the GPU and would come back black, so the object draws them again.
  // three.js's own handler runs first, since it was added when the renderer was made.
  const still = () => document.querySelector<HTMLElement>(`[data-still="${spec.name}"]`);
  canvas.addEventListener('webglcontextlost', (e) => {
    e.preventDefault();
    const s = still();
    if (s) s.hidden = false;
  });
  canvas.addEventListener('webglcontextrestored', () => {
    spec.restore();
    fit(false, true);
    stale = !onScreen();
    if (!stale) spec.draw();
    const s = still();
    if (s) s.hidden = true;
    // Anything that was still moving when the context went carries on.
    wake();
  });

  // The still pictures are made from the live objects, in development only.
  const register = () => {
    if (!import.meta.env.DEV) return;
    import('./still').then(({ registerStill }) => {
      const drawAt = (r: number) => {
        ratio = r;
        spec.fit(r, { settled: true, force: true });
        spec.draw();
      };
      registerStill(spec.name, {
        canvas,
        sheet: view.sheet,
        scale: () => view.state().scale,
        place: spec.place,
        shoot: drawAt,
        restore: () => drawAt(pixelRatio()),
      });
    });
  };

  return {
    renderer,
    wake,
    onScreen,
    box: getBox,
    resetBox: () => (box = null),
    reduced: () => reduced,
    ratio: () => ratio,
    quiet: () => performance.now() < quietUntil,
    maxBuffer,
    maxBufferPixels: spec.maxBufferPixels,
    remake,
    fit,
    register,
    pointer: pointerHub,
  };
}
