// The opening is laid out for the size the page loaded at: the composition, the scale, and the
// prints measured from the screen's edges. Kept after a resize, a narrower window leaves the work
// where the wide one put it, far off past the edges, so the layout falls apart. The 3D objects
// keep their places deep in their physics and can't simply be moved, so once the size settles
// the page reloads laid out for the new size, skipping the entrance. An open work or the résumé
// reopens from the address.

import { OPENING_RELOAD_KEY } from '../../config/canvas';
import { HOME_LAYOUT, HOME_RECOMPOSE } from '../../config/home-layout';

/** Reload the page in the composition for its new size once a resize has settled. */
export function reloadOnResize(viewport: HTMLElement) {
  const laidOut = { w: viewport.clientWidth, h: viewport.clientHeight };
  const current = Number(document.documentElement.dataset.composition);
  // Without a composition from ChooseComposition every resize would look like a switch and reload.
  if (!Number.isFinite(current)) return;
  const pick = (aspect: number) => HOME_LAYOUT.findIndex((c) => aspect >= c.minAspect);
  const recompose = () => {
    const w = viewport.clientWidth;
    const h = viewport.clientHeight;
    if (!w || !h) return;
    const aspect = w / h;
    const next = pick(aspect);
    // A new composition has to clear the line by the margin, checked in the direction it moved.
    const switches = next !== current && pick(next < current ? aspect - HOME_RECOMPOSE.margin : aspect + HOME_RECOMPOSE.margin) === next;
    const resized = Math.abs(w - laidOut.w) >= HOME_RECOMPOSE.width || Math.abs(h - laidOut.h) >= HOME_RECOMPOSE.height;
    if (!switches && !resized) return;
    try {
      sessionStorage.setItem(OPENING_RELOAD_KEY, '1');
    } catch {
      // Without storage the entrance just plays again.
    }
    location.reload();
  };
  let settle = 0;
  addEventListener('resize', () => {
    clearTimeout(settle);
    settle = window.setTimeout(recompose, HOME_RECOMPOSE.settle);
  });
}
