// The opening on a fresh visit. The page shows the paper and the name on their own while the
// prints decode and the ID card draws its first frame. Then the prints are set down on the paper
// one after another from the name outwards, each landing like a print dropped by hand, and the
// card slides in last.
//
// An inline script in index.astro decides whether this runs, before anything is painted: it adds
// .is-presenting to <html>, which hides everything marked [data-present]. Coming back from a case
// study it doesn't, so everything is already there. Without JavaScript nothing is hidden, and if
// this script never runs, a CSS fallback shows the work after --present-fallback.
//
// While it waits the sheet can't be panned, so nobody wanders off onto empty paper. The view
// switcher sits outside the canvas and keeps working, for anyone who'd rather not wait.

import { PRESENT_MAX_WAIT, PRESENT_STAGGER, PRESENT_TILT } from '../../config/canvas';

interface Options {
  viewport: HTMLElement;
  sheet: HTMLElement;
  /** The name block. Prints land in order of their distance from it. */
  start: HTMLElement;
  /** Lands a print on the drop spring (cards.ts). */
  setDown: (el: HTMLElement, tilt: number) => void;
}

const frames = () => new Promise<void>((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve())));

export function createPresentation({ viewport, sheet, start, setDown }: Options) {
  const root = document.documentElement;
  const active = root.classList.contains('is-presenting');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const objects: { el: HTMLElement; ready: Promise<unknown> }[] = [];
  let revealed = false;

  // Every way of moving the sheet is stopped before the canvas script sees it. Listening on the
  // window in the capture phase comes first, ahead of the canvas and the ID card.
  const stop = (e: Event) => {
    if (!viewport.contains(e.target as Node)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const PAN_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', '0']);
  const stopKeys = (e: KeyboardEvent) => {
    if (!PAN_KEYS.has(e.key) || (e.target as HTMLElement).closest('input, select, textarea, [contenteditable], dialog[open]')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const lockEvents = ['pointerdown', 'wheel'] as const;
  const lock = () => {
    lockEvents.forEach((type) => window.addEventListener(type, stop, { capture: true, passive: false }));
    window.addEventListener('keydown', stopKeys, { capture: true });
  };
  const unlock = () => {
    lockEvents.forEach((type) => window.removeEventListener(type, stop, { capture: true }));
    window.removeEventListener('keydown', stopKeys, { capture: true });
  };

  // A print fades in as it lands. Its inline opacity was set to 0 before the page let it show.
  const fadeIn = (el: HTMLElement) => {
    el.style.transition = 'opacity var(--duration-present-fade) ease-out';
    el.style.opacity = '';
    el.addEventListener('transitionend', () => (el.style.transition = ''), { once: true });
  };

  // The card is thrown, not dropped: it slides a short way and stops, as it does when let go
  // while moving. It slides in from the side its strap trails to.
  const slideIn = (el: HTMLElement) => {
    if (!reduceMotion) {
      el.style.translate = 'calc(var(--present-card-slide) * -1) 0';
      void el.offsetWidth;
      el.style.transition = 'opacity var(--duration-present-fade) ease-out, translate var(--duration-open) var(--ease-out)';
      el.style.translate = '';
    } else {
      el.style.transition = 'opacity var(--duration-present-fade) ease-out';
    }
    el.style.opacity = '';
    setTimeout(() => (el.style.transition = ''), 1000);
  };

  const reveal = () => {
    if (revealed) return;
    revealed = true;
    unlock();

    // The prints and section headings, nearest the name first. Both sit straight on the sheet,
    // so their offsets are sheet positions.
    const ox = start.offsetLeft;
    const oy = start.offsetTop;
    const distance = (el: HTMLElement) => Math.hypot(el.offsetLeft + el.offsetWidth / 2 - ox, el.offsetTop + el.offsetHeight / 2 - oy);
    const objectEls = new Set(objects.map((o) => o.el));
    const flat = [...sheet.querySelectorAll<HTMLElement>('[data-present]')]
      .filter((el) => !objectEls.has(el))
      .map((el) => ({ el, d: distance(el) }))
      .sort((a, b) => a.d - b.d)
      .map((it) => it.el);

    // Hide them by opacity before the class comes off, so nothing flashes on in between, then
    // make the browser take that in before any of them starts to fade.
    [...flat, ...objectEls].forEach((el) => (el.style.opacity = '0'));
    root.classList.remove('is-presenting');
    void sheet.offsetWidth;

    const stagger = reduceMotion ? 0 : PRESENT_STAGGER;
    flat.forEach((el, i) => {
      // Lean each print a different way, a different amount, so the set doesn't look stamped.
      const tilt = (i % 2 ? 1 : -1) * PRESENT_TILT * (0.5 + ((i * 0.618) % 1) * 0.5);
      setTimeout(() => {
        fadeIn(el);
        if (el.matches('[data-card]')) setDown(el, tilt);
      }, i * stagger);
    });

    // The 3D objects land after the last print, or whenever they're ready if that's later.
    const after = flat.length * stagger;
    for (const o of objects) {
      const due = performance.now() + after;
      o.ready.then(() => setTimeout(() => slideIn(o.el), Math.max(0, due - performance.now())));
    }
  };

  if (active) lock();

  return {
    active,
    /**
     * A 3D object that has to be drawn before the page presents itself. `ready` settles once its
     * first frame is on the canvas, or once it has failed and hidden itself.
     */
    addObject(el: HTMLElement, ready: Promise<unknown>) {
      if (!active) return;
      objects.push({ el, ready: ready.then(frames, frames) });
    },
    /** Start waiting, once every object has been added. */
    begin() {
      if (!active) return;
      const images = [...sheet.querySelectorAll<HTMLImageElement>('[data-present] img')].map((img) => img.decode().catch(() => {}));
      const cap = setTimeout(reveal, PRESENT_MAX_WAIT);
      Promise.all([...images, ...objects.map((o) => o.ready)]).then(() => {
        clearTimeout(cap);
        reveal();
      });
    },
  };
}
