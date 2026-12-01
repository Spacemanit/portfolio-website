// The box on the sheet that a thrown object's canvas covers, shared by the ID card, the music
// player and the Figma badge. Panning moves the box with the paper as a finished picture and draws
// nothing. It's kept a little larger than what it holds. While things move it slides along with
// them, and grows when they outgrow it, but it never shrinks mid-move, because every new size
// costs a new drawing buffer. Once everything settles it shrinks back round them.
//
// Each object is built at its token sizes when the page opened. If the browser's font size changes
// afterwards, the sheet and the tokens change with it, so the scene is drawn at that ratio, k,
// instead of being rebuilt.

import * as THREE from 'three';
import type { DeskObject } from './desk-object';
import type { SheetView } from './desk';
import { readLength } from '../shared/tokens';

export interface ViewBoxSpec {
  canvas: HTMLCanvasElement;
  view: SheetView;
  obj: DeskObject;
  camera: THREE.PerspectiveCamera;
  fov: number;
  /** How far in front of and behind the paper the camera sees, in world units. */
  depth: number;
  /** Sizes are rounded up to whole blocks of this many sheet px, with this share to spare. */
  block: number;
  spare: number;
  /** A size token the object was built from, and its length when it was, so k can be read. */
  token: string;
  size: number;
  /** What the canvas has to hold, as drawn: [minX, maxX, minY, maxY] in world units. */
  content: () => [number, number, number, number];
}

export type ViewBox = ReturnType<typeof createViewBox>;

export function createViewBox(spec: ViewBoxSpec) {
  const { canvas, view, obj, camera } = spec;
  // The box in world units: its middle and its size.
  let viewX = 0;
  let viewY = 0;
  let viewW = 0;
  let viewH = 0;
  let drawn = { left: NaN, top: NaN, w: 0, h: 0, ratio: 0 };

  const box = {
    k: 1,
    /** The sheet's size in world units. */
    sheetW: view.sheet.offsetWidth,
    sheetH: view.sheet.offsetHeight,
    /**
     * The last place a pointer was on screen, so a wheel pan, which sends no moves, can still work
     * out where on the sheet the pointer now is.
     */
    client: { clientX: 0, clientY: 0 },

    measure() {
      box.k = readLength(spec.token) / spec.size || 1;
      box.sheetW = view.sheet.offsetWidth / box.k;
      box.sheetH = view.sheet.offsetHeight / box.k;
    },

    /**
     * Lay the canvas over what it holds, and point the camera at it. `settled` lets the box shrink
     * to fit, and `force` redoes it even if nothing seems to have changed. Returns whether anything
     * changed, so nothing is drawn for nothing.
     */
    frame(settled = false, force = false) {
      const ratio = obj.ratio();
      const scale = view.state().scale;
      if (!scale) return false;
      const { k } = box;
      const [x0, x1, y0, y1] = spec.content();
      const cw = x1 - x0;
      const ch = y1 - y0;
      // Sizes in sheet px, rounded up to a whole block so small changes don't each need a new buffer.
      const fit = (v: number) => Math.ceil((v * k * (1 + spec.spare)) / spec.block) * spec.block;
      let w = drawn.w;
      let h = drawn.h;
      if (settled || force || !w || cw * k > w || ch * k > h) {
        w = settled || !w ? fit(cw) : Math.max(w, fit(cw));
        h = settled || !h ? fit(ch) : Math.max(h, fit(ch));
      }
      // Only move the box when what it holds is near its edge, or it's being refitted.
      const inside = x0 * k >= drawn.left && x1 * k <= drawn.left + w && -y1 * k >= drawn.top && -y0 * k <= drawn.top + h;
      const sized = w === drawn.w && h === drawn.h && ratio === drawn.ratio;
      if (inside && sized && !settled && !force) return false;
      // The sheet sits on whole device pixels, so the canvas is placed on whole device pixels within
      // it. Anywhere between them, the browser would resample the drawing and soften it.
      const px = devicePixelRatio * scale;
      const snap = (v: number) => Math.round(v * px) / px;
      const left = snap(((x0 + x1) / 2) * k - w / 2);
      const top = snap((-(y0 + y1) / 2) * k - h / 2);
      if (left === drawn.left && top === drawn.top && sized && !force) return false;
      if (!sized) {
        canvas.style.width = `${w}px`;
        canvas.style.height = `${h}px`;
        // Never past what the GPU can hold, in width or in total memory. A bigger box draws a
        // little softer instead.
        const r = Math.min(ratio, obj.maxBuffer / Math.max(w, h), Math.sqrt(obj.maxBufferPixels / (w * h)));
        // The buffer is sized in device pixels here, rounded to the nearest, because three.js would
        // round down and leave it a fraction smaller than the canvas, which the browser then
        // resamples.
        obj.renderer.setPixelRatio(1);
        obj.renderer.setSize(Math.round(w * r), Math.round(h * r), false);
      }
      canvas.style.transform = `translate(${left}px, ${top}px)`;
      drawn = { left, top, w, h, ratio };
      obj.resetBox();
      viewW = w / k;
      viewH = h / k;
      viewX = left / k + viewW / 2;
      viewY = -(top / k + viewH / 2);
      camera.aspect = viewW / viewH;
      // Far enough back that the paper fills the canvas at one world unit per CSS px.
      const distance = viewH / 2 / Math.tan(THREE.MathUtils.degToRad(spec.fov / 2));
      camera.position.set(viewX, viewY, distance);
      camera.near = distance - spec.depth;
      camera.far = distance + spec.depth;
      camera.updateProjectionMatrix();
      return true;
    },

    /** Where a point on screen is on the paper, in world units. */
    toPaper(e: { clientX: number; clientY: number }) {
      box.client = { clientX: e.clientX, clientY: e.clientY };
      // The canvas sits inside a scaled sheet, so measure against its drawn size.
      const r = obj.box();
      return {
        x: viewX - viewW / 2 + ((e.clientX - r.left) / r.width) * viewW,
        y: viewY + viewH / 2 - ((e.clientY - r.top) / r.height) * viewH,
      };
    },
  };
  box.measure();
  return box;
}
