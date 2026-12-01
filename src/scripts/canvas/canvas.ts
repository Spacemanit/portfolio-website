// Panning for a bounded sheet inside a fixed viewport. The sheet opens at the opening scale the page
// passes in (CANVAS_SCALE, or less on a small screen). With a mouse or trackpad it never zooms, and browser zoom (Ctrl + scroll, Ctrl + plus) is left alone, so it keeps
// working. On touch screens two fingers can pinch it larger, up to CANVAS_TOUCH_MAX_SCALE.
// The sheet is real DOM moved with a CSS transform, so text stays selectable and focus stays visible.
//
// Input:
//   wheel / two-finger scroll   pan (Shift turns vertical wheel into horizontal)
//   drag (mouse, pen, touch)    pan, with a little momentum on release. A finger that starts on a
//                               work card pans too; cards.ts takes it over if the finger holds still
//   two-finger touch            pan, and pinch between the opening scale and CANVAS_TOUCH_MAX_SCALE
//   arrow keys                  pan (Shift pans further)
//   0 or Home                   back to the middle at the opening scale

import { CANVAS_MOMENTUM_DECAY, CANVAS_NO_PAN, CANVAS_SCALE, CANVAS_TOUCH_MAX_SCALE, TOUCH_SLOP } from '../../config/canvas';
import { onTokensChange, readLength } from '../shared/tokens';

export interface CanvasState {
  x: number;
  y: number;
  scale: number;
}

export interface CanvasOptions {
  /** How much black may show past the sheet edge, in px. Defaults to the --canvas-edge token. */
  edge?: number;
  /** Element to centre on at load and on "back to the middle". Defaults to the sheet centre. */
  start?: HTMLElement | null;
  onChange?: (state: CanvasState) => void;
  /**
   * Remember where the visitor was in sessionStorage under this key when they leave, and put
   * them back there when they return. The spot is kept as a point on the sheet, so it still
   * lands in the right place if the window has been resized, along with any pinch.
   */
  restoreKey?: string;
  /** The saved spot is only used when this returns true. Anything else opens on the start element. */
  restoreWhen?: () => boolean;
  /** The scale the sheet opens at, and the smallest a pinch can go. Defaults to CANVAS_SCALE. Small screens open smaller. */
  scale?: number;
}

export function createCanvas(viewport: HTMLElement, sheet: HTMLElement, options: CanvasOptions = {}) {
  // Lengths written in rem in tokens.css, read back as pixels. They're read again whenever the
  // window or the browser font size changes.
  let edge = 0;
  let keyStep = 0;
  let keyStepLarge = 0;
  let fitMargin = 0;
  const readTokens = () => {
    edge = options.edge ?? readLength('--canvas-edge');
    keyStep = readLength('--canvas-key-step');
    keyStepLarge = readLength('--canvas-key-step-large');
    fitMargin = readLength('--canvas-fit-margin');
  };
  readTokens();
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const openScale = options.scale ?? CANVAS_SCALE;

  let x = 0;
  let y = 0;
  let scale = openScale;
  let vw = 0;
  let vh = 0;
  let sw = 0;
  let sh = 0;

  const measure = () => {
    vw = viewport.clientWidth;
    vh = viewport.clientHeight;
    sw = sheet.offsetWidth;
    sh = sheet.offsetHeight;
  };

  // Keep the sheet on screen. If it fits the screen on this axis, centre it.
  const clampAxis = (pos: number, view: number, size: number) => {
    const scaled = size * scale;
    if (scaled <= view) return (view - scaled) / 2;
    return Math.min(edge, Math.max(view - scaled - edge, pos));
  };

  // Wheel and pointer events can fire several times a frame, so only write the transform once per frame.
  // Positions are rounded to whole device pixels: a sheet sitting between pixels gets resampled
  // every frame, and its text and images shimmer while it moves.
  let frame = 0;
  const snap = (v: number) => Math.round(v * devicePixelRatio) / devicePixelRatio;
  const render = () => {
    cancelAnimationFrame(frame);
    frame = 0;
    sheet.style.transform = `translate3d(${snap(x)}px, ${snap(y)}px, 0) scale(${scale})`;
    options.onChange?.({ x, y, scale });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  // The sheet stays on its own GPU layer for good, through will-change in the CSS of each page
  // that uses this (index.astro and test/index.astro), so panning only moves a picture that was drawn
  // once. Switching the layer off between pans, as this used to,
  // made the browser redraw the whole sheet at the start of every pan, which is what stuttered.
  // The one time it must be redrawn is after a pinch changes the scale, or the text stays blurry
  // at the old size. Dropping the layer for a frame makes the browser draw it again, sharp.
  let resharpen = 0;
  const redrawSharp = () => {
    clearTimeout(resharpen);
    resharpen = window.setTimeout(() => {
      sheet.style.willChange = 'auto';
      // Two frames: the first draws without the layer, the second puts it back at the new scale.
      requestAnimationFrame(() => requestAnimationFrame(() => (sheet.style.willChange = '')));
    }, 150);
  };

  const set = (nx: number, ny: number) => {
    x = clampAxis(nx, vw, sw);
    y = clampAxis(ny, vh, sh);
    schedule();
  };

  /** Pinch zoom by a factor, keeping the point (cx, cy) in viewport px still. Touch only. */
  const zoomAt = (factor: number, cx: number, cy: number) => {
    const ns = Math.min(CANVAS_TOUCH_MAX_SCALE, Math.max(openScale, scale * factor));
    const k = ns / scale;
    scale = ns;
    set(cx - (cx - x) * k, cy - (cy - y) * k);
    redrawSharp();
  };

  /** Put sheet point (px, py) in the middle of the screen. */
  const centreOn = (px: number, py: number) => set(vw / 2 - px * scale, vh / 2 - py * scale);

  const sheetPointOf = (el: HTMLElement) => {
    const r = el.getBoundingClientRect();
    const v = viewport.getBoundingClientRect();
    return {
      x: (r.left + r.width / 2 - v.left - x) / scale,
      y: (r.top + r.height / 2 - v.top - y) / scale,
    };
  };

  const recentre = () => {
    stopMomentum();
    // Measure first, at whatever scale is showing, then go back to the opening scale.
    const p = options.start ? sheetPointOf(options.start) : { x: sw / 2, y: sh / 2 };
    scale = openScale;
    centreOn(p.x, p.y);
  };

  // After a drag the sheet keeps gliding a little, like flicking paper across a desk.
  let momentum = 0;
  const stopMomentum = () => {
    cancelAnimationFrame(momentum);
    momentum = 0;
  };
  const startMomentum = (vx: number, vy: number) => {
    if (reduceMotion.matches) return;
    let last = performance.now();
    const step = (now: number) => {
      // Same as in cards.ts: the first frame can be stamped slightly before `last`.
      const dt = Math.max(0, Math.min(32, now - last));
      last = now;
      const decay = Math.pow(CANVAS_MOMENTUM_DECAY, dt / 16);
      vx *= decay;
      vy *= decay;
      if (Math.hypot(vx, vy) < 0.02) return stopMomentum();
      // This already runs in a frame, so draw now rather than waiting for the next one.
      set(x + vx * dt, y + vy * dt);
      render();
      momentum = requestAnimationFrame(step);
    };
    momentum = requestAnimationFrame(step);
  };

  // Wheel and trackpad scroll pan. Ctrl or Cmd + wheel (and trackpad pinch, which browsers send
  // the same way) is browser zoom, so it's left for the browser to handle.
  viewport.addEventListener(
    'wheel',
    (e) => {
      if (e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      stopMomentum();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1;
      let dx = e.deltaX * unit;
      let dy = e.deltaY * unit;
      if (e.shiftKey && dx === 0) {
        dx = dy;
        dy = 0;
      }
      set(x - dx, y - dy);
    },
    { passive: false },
  );

  // Pointer events cover mouse, pen and touch in one go. Two fingers pan by their midpoint.
  // `captured` is false for a finger that landed on a work card. The card needs the touch for
  // itself if the finger is held still (a tap opens it, a hold lifts it), so the viewport only
  // takes the pointer once the finger has clearly started to pan.
  const pointers = new Map<number, { x: number; y: number; touch: boolean; startX: number; startY: number; captured: boolean }>();
  let samples: { t: number; dx: number; dy: number }[] = [];


  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    // Any press stops a glide, even one on a card or a button. Otherwise the sheet keeps sliding
    // under a card that's being dragged, and the card drifts away from the pointer.
    stopMomentum();
    // A 3D object on the sheet, such as the ID card, cancels the press it takes for itself. It
    // still reaches here so the glide above stops under it.
    if (e.defaultPrevented) return;
    // A mouse or pen on a card drags the card. A finger on a card pans, unless it holds still.
    const blocker = (e.target as Element).closest(CANVAS_NO_PAN);
    const fingerOnCard = e.pointerType === 'touch' && !!blocker?.matches('[data-card]');
    if (blocker && !fingerOnCard) return;
    if (!fingerOnCard) viewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, {
      x: e.clientX,
      y: e.clientY,
      touch: e.pointerType === 'touch',
      startX: e.clientX,
      startY: e.clientY,
      captured: !fingerOnCard,
    });
    samples = [];
    viewport.classList.add('is-panning');
  });

  viewport.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;

    if (!prev.captured && Math.hypot(e.clientX - prev.startX, e.clientY - prev.startY) > TOUCH_SLOP) {
      // The finger is panning, not tapping the card, so the card shouldn't get a click at the end.
      viewport.setPointerCapture(e.pointerId);
      prev.captured = true;
    }

    if (pointers.size === 1) {
      // A finger on a card that hasn't moved past the slop may still be a tap or a hold, so the
      // sheet stays put. Once it does pan, the first step catches the sheet up to the finger.
      if (!prev.captured) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { ...prev, x: e.clientX, y: e.clientY });
      set(x + dx, y + dy);
      samples.push({ t: e.timeStamp, dx, dy });
      samples = samples.filter((s) => e.timeStamp - s.t < 100);
      return;
    }

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const midBefore = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const distBefore = Math.hypot(a.x - b.x, a.y - b.y);
      pointers.set(e.pointerId, { ...prev, x: e.clientX, y: e.clientY });
      const [c, d] = [...pointers.values()];
      const midAfter = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
      set(x + midAfter.x - midBefore.x, y + midAfter.y - midBefore.y);
      // Only fingers zoom. A mouse and a pen together shouldn't.
      if (c.touch && d.touch && distBefore > 0) {
        const v = viewport.getBoundingClientRect();
        zoomAt(Math.hypot(c.x - d.x, c.y - d.y) / distBefore, midAfter.x - v.left, midAfter.y - v.top);
      }
    }
  });

  const release = (e: PointerEvent) => {
    if (!pointers.delete(e.pointerId)) return;
    if (pointers.size > 0) {
      samples = [];
      return;
    }
    viewport.classList.remove('is-panning');
    const recent = samples.filter((s) => e.timeStamp - s.t < 100);
    // A drag that ended slowly, or paused before letting go, shouldn't glide.
    if (recent.length > 1 && e.timeStamp - recent[recent.length - 1].t < 50) {
      const span = Math.max(16, e.timeStamp - recent[0].t);
      const vx = recent.reduce((sum, s) => sum + s.dx, 0) / span;
      const vy = recent.reduce((sum, s) => sum + s.dy, 0) / span;
      startMomentum(vx, vy);
    }
  };
  viewport.addEventListener('pointerup', release);
  viewport.addEventListener('pointercancel', release);

  // Keyboard controls. These stay out of the way while someone is typing in a field.
  window.addEventListener('keydown', (e) => {
    const target = e.target as HTMLElement;
    if (target.closest('input, select, textarea, [contenteditable]')) return;
    // While a work is open full screen, the arrows and Home belong to it, not the sheet behind.
    if (target.closest('dialog[open]')) return;
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? keyStepLarge : keyStep;
    const handled = (() => {
      switch (e.key) {
        case 'ArrowLeft': set(x + step, y); return true;
        case 'ArrowRight': set(x - step, y); return true;
        case 'ArrowUp': set(x, y + step); return true;
        case 'ArrowDown': set(x, y - step); return true;
        case '0':
        case 'Home': recentre(); return true;
        default: return false;
      }
    })();
    if (handled) {
      e.preventDefault();
      stopMomentum();
    }
  });

  // Tabbing to something off screen brings it into view.
  // Only keyboard focus counts. Pressing a card with the mouse focuses it too, and the sheet
  // jumping away just as someone grabs a card would be wrong.
  sheet.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    if (!el.matches(':focus-visible')) return;
    const r = el.getBoundingClientRect();
    const v = viewport.getBoundingClientRect();
    const pad = fitMargin;
    const visible = r.left >= v.left + pad && r.right <= v.right - pad && r.top >= v.top + pad && r.bottom <= v.bottom - pad;
    if (!visible) {
      const p = sheetPointOf(el);
      centreOn(p.x, p.y);
    }
  });

  // Focusing something inside an overflow:hidden box makes the browser scroll that box,
  // which fights the transform. Undo it straight away.
  viewport.addEventListener('scroll', () => {
    viewport.scrollTop = 0;
    viewport.scrollLeft = 0;
  });

  onTokensChange(() => {
    readTokens();
    measure();
    set(x, y);
  });

  measure();
  // When the window or a foldable's screen changes size, the spot that was in the middle stays in
  // the middle. Without this the sheet kept its old offset from the top-left corner, so a narrower
  // screen lost the name off its right side.
  // It keeps its own record of the last size, since other listeners measure the new one first.
  let lastW = vw;
  let lastH = vh;
  new ResizeObserver(() => {
    const mx = (lastW / 2 - x) / scale;
    const my = (lastH / 2 - y) / scale;
    measure();
    if (vw === lastW && vh === lastH) return;
    lastW = vw;
    lastH = vh;
    centreOn(mx, my);
  }).observe(viewport);
  sheet.style.transformOrigin = '0 0';
  // Apply the scale before the first centring, so the start element is measured at the size it will show.
  render();
  recentre();

  if (options.restoreKey) {
    const key = options.restoreKey;
    // The spot is kept from the opening's middle, which the home page sets per screen as it cuts the
    // sheet, so coming back on a screen cut differently still lands on the same work.
    const origin = () => {
      const css = getComputedStyle(document.documentElement);
      const rem = parseFloat(css.fontSize) || 16;
      return { x: (Number(css.getPropertyValue('--opening-start-x')) || 0) * rem, y: (Number(css.getPropertyValue('--opening-start-y')) || 0) * rem };
    };
    try {
      const saved = options.restoreWhen && !options.restoreWhen() ? null : JSON.parse(sessionStorage.getItem(key) ?? 'null');
      if (saved && Number.isFinite(saved.x) && Number.isFinite(saved.y)) {
        // The inline restore script in index.astro clamps the pinch the same way, so nothing moves when this takes over.
        if (Number.isFinite(saved.scale)) scale = Math.min(CANVAS_TOUCH_MAX_SCALE, Math.max(openScale, saved.scale));
        const o = origin();
        centreOn(saved.x + o.x, saved.y + o.y);
      }
    } catch {
      // A missing or broken saved spot just means the opening view.
    }
    window.addEventListener('pagehide', () => {
      try {
        const o = origin();
        sessionStorage.setItem(key, JSON.stringify({ x: (vw / 2 - x) / scale - o.x, y: (vh / 2 - y) / scale - o.y, scale }));
      } catch {
        // Storage can be blocked. The visitor just lands in the middle next time.
      }
    });
  }
  // Draw the opening spot now, not on the next frame. Centring only schedules a frame, and the
  // browser could paint the page in between with the sheet still at its corner.
  render();

  return {
    recentre,
    /** Stop panning with this pointer, with no glide afterwards. A card calls it when a held finger lifts it. */
    dropPointer: (id: number) => {
      if (!pointers.delete(id)) return;
      samples = [];
      if (pointers.size === 0) viewport.classList.remove('is-panning');
    },
    remeasure: () => {
      measure();
      set(x, y);
    },
    state: (): CanvasState => ({ x, y, scale }),
  };
}
