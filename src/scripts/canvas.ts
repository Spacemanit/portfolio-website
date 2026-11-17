// Pan and zoom for a bounded sheet inside a fixed viewport.
// The sheet is real DOM moved with a CSS transform, so text stays selectable and focus stays visible.
//
// Input:
//   wheel / two-finger scroll   pan (Shift turns vertical wheel into horizontal)
//   Ctrl or Cmd + wheel, pinch  zoom around the pointer
//   drag (mouse, pen, touch)    pan, with a little momentum on release
//   two-finger touch            pinch zoom and pan
//   arrow keys                  pan (Shift pans further)
//   + and -                     zoom around the middle of the screen
//   0 or Home                   back to the middle at 100%

export interface CanvasState {
  x: number;
  y: number;
  scale: number;
}

export interface CanvasOptions {
  /** Largest zoom. 1.5 means body text at 150%. */
  maxScale?: number;
  /** How much black may show past the sheet edge, in px. */
  edge?: number;
  /** Space around the sheet when zoomed all the way out, in px. */
  fitMargin?: number;
  /** Element to centre on at load and on "back to the middle". Defaults to the sheet centre. */
  start?: HTMLElement | null;
  onChange?: (state: CanvasState) => void;
}

export function createCanvas(viewport: HTMLElement, sheet: HTMLElement, options: CanvasOptions = {}) {
  const maxScale = options.maxScale ?? 1.5;
  const edge = options.edge ?? 64;
  const fitMargin = options.fitMargin ?? 32;
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');

  let x = 0;
  let y = 0;
  let scale = 1;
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

  const minScale = () => Math.min(1, (vw - 2 * fitMargin) / sw, (vh - 2 * fitMargin) / sh);
  const clampScale = (s: number) => Math.min(maxScale, Math.max(minScale(), s));

  // Keep the sheet on screen. If it fits the screen on this axis, centre it.
  const clampAxis = (pos: number, view: number, size: number) => {
    const scaled = size * scale;
    if (scaled <= view) return (view - scaled) / 2;
    return Math.min(edge, Math.max(view - scaled - edge, pos));
  };

  // Wheel and pointer events can fire several times a frame, so only write the transform once per frame.
  let frame = 0;
  const render = () => {
    frame = 0;
    sheet.style.transform = `translate3d(${x}px, ${y}px, 0) scale(${scale})`;
    options.onChange?.({ x, y, scale });
  };
  const schedule = () => {
    if (!frame) frame = requestAnimationFrame(render);
  };

  // Only keep will-change on while the sheet is moving. If it stays on, Chrome keeps the text
  // as a blurry bitmap after you zoom, so it gets switched off once things settle.
  let settle = 0;
  const markActive = () => {
    sheet.style.willChange = 'transform';
    clearTimeout(settle);
    settle = window.setTimeout(() => (sheet.style.willChange = 'auto'), 200);
  };

  const set = (nx: number, ny: number, ns = scale) => {
    scale = clampScale(ns);
    x = clampAxis(nx, vw, sw);
    y = clampAxis(ny, vh, sh);
    markActive();
    schedule();
  };

  /** Zoom by a factor, keeping the point (cx, cy) in viewport px still. */
  const zoomAt = (factor: number, cx: number, cy: number) => {
    const ns = clampScale(scale * factor);
    const k = ns / scale;
    set(cx - (cx - x) * k, cy - (cy - y) * k, ns);
  };

  /** Put sheet point (px, py) in the middle of the screen. */
  const centreOn = (px: number, py: number, s = scale) => {
    const ns = clampScale(s);
    scale = ns;
    set(vw / 2 - px * ns, vh / 2 - py * ns, ns);
  };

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
    if (options.start) {
      // Measure at scale 1 so the start element's position is exact.
      const p = sheetPointOf(options.start);
      centreOn(p.x, p.y, 1);
    } else {
      centreOn(sw / 2, sh / 2, 1);
    }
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
      const dt = Math.min(32, now - last);
      last = now;
      const decay = Math.pow(0.92, dt / 16);
      vx *= decay;
      vy *= decay;
      if (Math.hypot(vx, vy) < 0.02) return stopMomentum();
      set(x + vx * dt, y + vy * dt);
      momentum = requestAnimationFrame(step);
    };
    momentum = requestAnimationFrame(step);
  };

  const local = (clientX: number, clientY: number) => {
    const r = viewport.getBoundingClientRect();
    return { x: clientX - r.left, y: clientY - r.top };
  };

  // Wheel, trackpad scroll and trackpad pinch (Chrome and Firefox send pinch as Ctrl + wheel)
  viewport.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      stopMomentum();
      const unit = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? vh : 1;
      let dx = e.deltaX * unit;
      let dy = e.deltaY * unit;
      if (e.ctrlKey || e.metaKey) {
        const p = local(e.clientX, e.clientY);
        zoomAt(Math.exp(-dy * 0.01), p.x, p.y);
        return;
      }
      if (e.shiftKey && dx === 0) {
        dx = dy;
        dy = 0;
      }
      set(x - dx, y - dy);
    },
    { passive: false },
  );

  // Safari sends trackpad pinch as gesture events
  let gestureScale = 1;
  viewport.addEventListener('gesturestart', (e) => {
    e.preventDefault();
    gestureScale = 1;
  });
  viewport.addEventListener('gesturechange', (e) => {
    e.preventDefault();
    const g = e as unknown as { scale: number; clientX: number; clientY: number };
    const p = local(g.clientX, g.clientY);
    zoomAt(g.scale / gestureScale, p.x, p.y);
    gestureScale = g.scale;
  });

  // Pointer events cover mouse, pen and touch in one go. Two fingers down means pinch.
  const pointers = new Map<number, { x: number; y: number }>();
  let samples: { t: number; dx: number; dy: number }[] = [];

  const noPan = 'a, button, input, select, textarea, label, summary, [data-select], [data-no-pan]';

  viewport.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    if ((e.target as Element).closest(noPan)) return;
    viewport.setPointerCapture(e.pointerId);
    pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
    stopMomentum();
    samples = [];
    viewport.classList.add('is-panning');
  });

  viewport.addEventListener('pointermove', (e) => {
    const prev = pointers.get(e.pointerId);
    if (!prev) return;

    if (pointers.size === 1) {
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      set(x + dx, y + dy);
      samples.push({ t: e.timeStamp, dx, dy });
      samples = samples.filter((s) => e.timeStamp - s.t < 100);
      return;
    }

    if (pointers.size === 2) {
      const [a, b] = [...pointers.values()];
      const midBefore = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
      const distBefore = Math.hypot(a.x - b.x, a.y - b.y);
      pointers.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const [c, d] = [...pointers.values()];
      const midAfter = { x: (c.x + d.x) / 2, y: (c.y + d.y) / 2 };
      const distAfter = Math.hypot(c.x - d.x, c.y - d.y);
      set(x + midAfter.x - midBefore.x, y + midAfter.y - midBefore.y);
      const p = local(midAfter.x, midAfter.y);
      if (distBefore > 0) zoomAt(distAfter / distBefore, p.x, p.y);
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
    if (recent.length > 1) {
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
    if (e.ctrlKey || e.metaKey || e.altKey) return;
    const step = e.shiftKey ? 288 : 96;
    const handled = (() => {
      switch (e.key) {
        case 'ArrowLeft': set(x + step, y); return true;
        case 'ArrowRight': set(x - step, y); return true;
        case 'ArrowUp': set(x, y + step); return true;
        case 'ArrowDown': set(x, y - step); return true;
        case '+':
        case '=': zoomAt(1.2, vw / 2, vh / 2); return true;
        case '-':
        case '_': zoomAt(1 / 1.2, vw / 2, vh / 2); return true;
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
  sheet.addEventListener('focusin', (e) => {
    const el = e.target as HTMLElement;
    const r = el.getBoundingClientRect();
    const v = viewport.getBoundingClientRect();
    const pad = 48;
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

  window.addEventListener('resize', () => {
    measure();
    set(x, y);
  });

  measure();
  sheet.style.transformOrigin = '0 0';
  recentre();

  return {
    recentre,
    zoomBy: (factor: number) => zoomAt(factor, vw / 2, vh / 2),
    remeasure: () => {
      measure();
      set(x, y);
    },
    state: (): CanvasState => ({ x, y, scale }),
  };
}
