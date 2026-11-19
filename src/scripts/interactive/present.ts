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
  // The wait is counted from when the page opened, not from when this script arrived. On a
  // connection so slow that the wait is already over, the work just shows, with no landing.
  const late = performance.now() >= PRESENT_MAX_WAIT;
  if (late) root.classList.remove('is-presenting');
  const active = root.classList.contains('is-presenting');
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const objects: { el: HTMLElement; ready: Promise<unknown> }[] = [];
  let revealed = false;

  // Every way of moving the sheet is stopped before the canvas script sees it. Listening on the
  // window in the capture phase comes first, ahead of the canvas and the ID card.
  const stop = (e: Event) => {
    if (!viewport.contains(e.target as Node)) return;
    // Ctrl or Cmd + wheel is the browser's own zoom, which the canvas never takes either.
    if (e instanceof WheelEvent && (e.ctrlKey || e.metaKey)) return;
    e.preventDefault();
    e.stopImmediatePropagation();
  };
  const PAN_KEYS = new Set(['ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown', 'Home', '0']);
  const stopKeys = (e: KeyboardEvent) => {
    // Modified keys are the browser's (Alt + Left is Back, Ctrl + 0 resets zoom), and keys in a
    // field or an open dialog aren't panning.
    if (!PAN_KEYS.has(e.key) || e.ctrlKey || e.metaKey || e.altKey) return;
    if ((e.target as HTMLElement).closest('input, select, textarea, [contenteditable], dialog[open]')) return;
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

  // Clears the inline transition once the element's own transition of `property` has ended.
  // Children transition too (a caption's underline), and their events bubble up here.
  const clearAfter = (el: HTMLElement, property: string) => {
    const done = (e: TransitionEvent) => {
      if (e.target !== el || e.propertyName !== property) return;
      el.style.transition = '';
      el.removeEventListener('transitionend', done);
    };
    el.addEventListener('transitionend', done);
  };

  // A print fades in as it lands. Until then it's at opacity 0 and takes no clicks, so nobody
  // opens a work they can't see yet.
  const fadeIn = (el: HTMLElement) => {
    el.style.transition = 'opacity var(--duration-present-fade) var(--ease-out)';
    el.style.opacity = '';
    el.style.pointerEvents = '';
    clearAfter(el, 'opacity');
  };

  // The card is thrown, not dropped: it slides in from the left a short way and stops, as it
  // does when let go while moving.
  const slideIn = (el: HTMLElement) => {
    if (reduceMotion) {
      el.style.transition = 'opacity var(--duration-present-fade) var(--ease-out)';
      clearAfter(el, 'opacity');
    } else {
      el.style.translate = 'calc(var(--present-card-slide) * -1) 0';
      void el.offsetWidth;
      el.style.transition = 'opacity var(--duration-present-fade) var(--ease-out), translate var(--duration-open) var(--ease-out)';
      el.style.translate = '';
      clearAfter(el, 'translate');
    }
    el.style.opacity = '';
  };

  const reveal = () => {
    if (revealed) return;
    revealed = true;

    // The prints and section headings, nearest the name first, measured where they show now, so
    // a print dragged on an earlier visit counts from where it lies.
    const centre = (el: HTMLElement) => {
      const r = el.getBoundingClientRect();
      return { x: r.left + r.width / 2, y: r.top + r.height / 2 };
    };
    const o = centre(start);
    const distance = (el: HTMLElement) => {
      const c = centre(el);
      return Math.hypot(c.x - o.x, c.y - o.y);
    };
    const objectEls = new Set(objects.map((obj) => obj.el));
    const flat = [...sheet.querySelectorAll<HTMLElement>('[data-present]')]
      .filter((el) => !objectEls.has(el))
      .map((el) => ({ el, d: distance(el) }))
      .sort((a, b) => a.d - b.d)
      .map((it) => it.el);

    // Hide them by opacity before the class comes off, so nothing flashes on in between, then
    // make the browser take that in before any of them starts to fade.
    flat.forEach((el) => {
      el.style.opacity = '0';
      el.style.pointerEvents = 'none';
    });
    objectEls.forEach((el) => (el.style.opacity = '0'));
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

    // The 3D objects land after the last print, or whenever they're ready if that's later. The
    // sheet stays locked until then: the ID card takes presses from the viewport, not from its
    // canvas, so it could otherwise be picked up while still invisible.
    const after = flat.length * stagger;
    setTimeout(unlock, after);
    const due = performance.now() + after;
    for (const obj of objects) {
      obj.ready.then(() => setTimeout(() => slideIn(obj.el), Math.max(0, due - performance.now())));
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
      const cap = setTimeout(reveal, PRESENT_MAX_WAIT - performance.now());
      Promise.all([...images, ...objects.map((o) => o.ready)]).then(() => {
        clearTimeout(cap);
        reveal();
      });
    },
  };
}
