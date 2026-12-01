// When the prints' images load, and at what size. The page asks for files sized for the opening
// scale (WorkCard.astro), and the row on each side that starts off screen is lazy. This file loads
// that row once the 3D objects have loaded, and asks for bigger files after a pinch.

import { CANVAS_TOUCH_MAX_SCALE, PRINT_LATER_DELAY, PRINT_SHARPEN } from '../../config/canvas';
import { printSizes } from '../shared/print-sizes';

export function createPrints(viewport: HTMLElement, sheet: HTMLElement, state: () => { scale: number }) {
  const images = [...sheet.querySelectorAll<HTMLImageElement>('img[data-print-width]')];

  // Whether the image is on screen, or within `margin` screens of it.
  const near = (img: HTMLImageElement, margin: number) => {
    const v = viewport.getBoundingClientRect();
    const r = img.getBoundingClientRect();
    const mx = v.width * margin;
    const my = v.height * margin;
    return r.right > v.left - mx && r.left < v.right + mx && r.bottom > v.top - my && r.top < v.bottom + my;
  };

  // Switching a lazy image to eager starts its download at once.
  const load = (img: HTMLImageElement) => {
    if (img.loading === 'lazy') img.loading = 'eager';
  };

  // Raising the hint only matters once the pinch has stopped, so this waits for the sheet to hold still.
  let timer = 0;
  const sharpenNow = () => {
    // A composition can draw its prints bigger than their laid-out width (--work-scale), so they
    // outgrow their file at a smaller pinch.
    const work = Number(getComputedStyle(document.documentElement).getPropertyValue('--work-scale')) || 1;
    if (state().scale * work <= PRINT_SHARPEN.scale) return;
    for (const img of images) {
      if ('sharp' in img.dataset || !near(img, PRINT_SHARPEN.margin)) continue;
      img.dataset.sharp = '';
      // The browser keeps showing the smaller file until the bigger one has arrived.
      img.sizes = printSizes(Number(img.dataset.printWidth) * work, CANVAS_TOUCH_MAX_SCALE, { dense: false });
      load(img);
    }
  };

  return {
    /** Starts the lazy prints that are on screen already, as on an ultrawide screen. Call before the opening waits on them. */
    loadVisible() {
      images.filter((img) => near(img, 0)).forEach(load);
    },
    /** Loads the rest of the lazy prints once the browser is idle. */
    loadRest() {
      const go = () => images.forEach(load);
      if ('requestIdleCallback' in window) requestIdleCallback(go, { timeout: PRINT_LATER_DELAY.idle });
      else setTimeout(go, PRINT_LATER_DELAY.timer);
    },
    /** Call on every change to the sheet's position or scale. */
    sharpen() {
      if (state().scale <= PRINT_SHARPEN.scale) return;
      clearTimeout(timer);
      timer = window.setTimeout(sharpenNow, PRINT_SHARPEN.delay);
    },
  };
}
