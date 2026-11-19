// Picking up, dragging and dropping the work cards on the canvas.
//
// A card is a real link or button, so a click still opens it. What decides between a click and
// a drag is movement:
//   mouse or pen   press and move a few px and the card lifts. Let go without moving and it's a click.
//   finger         hold still for CARD_HOLD_DELAY and the card lifts. A quick tap is a click, and a
//                  swipe pans the sheet as usual.
// A lifted card grows a little and casts the site's one shadow, tilts with its speed while it's
// dragged, and settles back down on a spring when dropped. It stays where it was dropped for the
// rest of the visit, and the last card touched is always on top. The same drop sets the cards
// down when the page first opens (present.ts).

import {
  CARD_DRAG_THRESHOLD,
  CARD_HOLD_DELAY,
  CARD_SPRING,
  CARD_TILT_MAX,
  CARD_TILT_PER_SPEED,
  TOUCH_SLOP,
} from '../../config/canvas';
import { readNumber } from '../shared/tokens';
import { Spring } from './spring';

interface CanvasControl {
  state: () => { scale: number };
  dropPointer: (id: number) => void;
}

interface Card {
  el: HTMLElement;
  slug: string;
  /** Where it has been moved to, in rem from where the layout put it. */
  dx: number;
  dy: number;
  rest: number;
  angle: Spring;
  size: Spring;
}

const clamp = (v: number, min: number, max: number) => Math.min(max, Math.max(min, v));

export function createCards(sheet: HTMLElement, canvas: CanvasControl, storageKey = 'card-positions-v2') {
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)');
  const liftScale = readNumber('--card-lift-scale') || 1;
  const rem = () => parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;

  let saved: Record<string, { dx: number; dy: number; z: number }> = {};
  try {
    saved = JSON.parse(sessionStorage.getItem(storageKey) ?? '{}') ?? {};
  } catch {
    // Nothing saved, or storage is blocked. Every card starts where the layout put it.
  }

  // Cards start above the name block and the headings. Each pick-up goes one higher.
  let topZ = 3;
  const cards = [...sheet.querySelectorAll<HTMLElement>('[data-card]')].map((el): Card => {
    const slug = el.dataset.card!;
    const rest = Number(el.dataset.rotate) || 0;
    const s = saved[slug];
    if (s?.z) {
      el.style.zIndex = String(s.z);
      topZ = Math.max(topZ, s.z);
    }
    return { el, slug, dx: s?.dx ?? 0, dy: s?.dy ?? 0, rest, angle: new Spring(rest), size: new Spring(1) };
  });

  const draw = (c: Card) => {
    const size = c.size.value;
    c.el.style.transform = `translate(${c.dx}rem, ${c.dy}rem) rotate(${c.angle.value}deg) scale(${size})`;
    // The shadow fades in with the lift, from nothing at rest to full at the lifted size.
    const lift = liftScale > 1 ? clamp((size - 1) / (liftScale - 1), 0, 1) : 0;
    c.el.style.setProperty('--lift', lift.toFixed(3));
  };
  cards.forEach(draw);

  const save = () => {
    const out: typeof saved = {};
    for (const c of cards) {
      if (c.dx || c.dy || c.el.style.zIndex) out[c.slug] = { dx: c.dx, dy: c.dy, z: Number(c.el.style.zIndex) || 0 };
    }
    try {
      sessionStorage.setItem(storageKey, JSON.stringify(out));
    } catch {
      // Storage can be blocked. The cards just go back to the layout next time.
    }
  };

  // One animation loop for every card that is still moving. It stops when they've all settled.
  const moving = new Set<Card>();
  let frame = 0;
  let last = 0;
  const tick = (now: number) => {
    // The first frame's timestamp can be a touch earlier than the performance.now() that
    // started the loop. A negative step would push the springs the wrong way for a frame.
    const dt = Math.max(0, Math.min(0.032, (now - last) / 1000));
    last = now;
    for (const c of moving) {
      // When the pointer stops, the tilt eases back, as if the card swings level under the hand.
      if (c.el.classList.contains('is-held')) c.angle.target = c.rest + (c.angle.target - c.rest) * Math.pow(0.9, dt * 60);
      if (reduceMotion.matches) {
        c.angle.snap();
        c.size.snap();
      } else {
        c.angle.step(dt, CARD_SPRING.stiffness, CARD_SPRING.damping);
        c.size.step(dt, CARD_SPRING.stiffness, CARD_SPRING.damping);
      }
      draw(c);
      if (c.angle.settled && c.size.settled && !c.el.classList.contains('is-held')) {
        c.angle.snap();
        c.size.snap();
        draw(c);
        moving.delete(c);
        c.el.style.willChange = '';
      }
    }
    frame = moving.size ? requestAnimationFrame(tick) : 0;
  };
  const animate = (c: Card) => {
    moving.add(c);
    c.el.style.willChange = 'transform';
    if (!frame) {
      last = performance.now();
      frame = requestAnimationFrame(tick);
    }
  };

  const lift = (c: Card) => {
    c.el.classList.add('is-held');
    c.el.style.zIndex = String(++topZ);
    c.size.target = liftScale;
    animate(c);
  };

  const drop = (c: Card) => {
    c.el.classList.remove('is-held');
    c.size.target = 1;
    c.angle.target = c.rest;
    animate(c);
    save();
  };

  // A click that ends a drag or a hold mustn't open the work.
  let swallowClickUntil = 0;

  // A work's prints answer a hover together, so pointing at Pizzaloca's logo underlines the
  // Pizzaloca caption beside its business cards.
  const prints = (el: HTMLElement) => sheet.querySelectorAll<HTMLElement>(`[data-work="${el.dataset.work}"]`);

  for (const c of cards) {
    const { el } = c;

    el.addEventListener('pointerenter', (e) => {
      if (e.pointerType === 'mouse') prints(el).forEach((p) => p.classList.add('is-hover'));
    });
    el.addEventListener('pointerleave', (e) => {
      if (e.pointerType === 'mouse') prints(el).forEach((p) => p.classList.remove('is-hover'));
    });

    el.addEventListener('dragstart', (e) => e.preventDefault());
    // Long-pressing a link opens the system menu on Android. The hold lifts the card instead.
    el.addEventListener('contextmenu', (e) => {
      if (el.classList.contains('is-held') || matchMedia('(pointer: coarse)').matches) e.preventDefault();
    });
    el.addEventListener(
      'click',
      (e) => {
        if (performance.now() < swallowClickUntil) {
          e.preventDefault();
          e.stopImmediatePropagation();
        }
      },
      { capture: true },
    );

    el.addEventListener('pointerdown', (e) => {
      if (e.pointerType === 'mouse' && e.button !== 0) return;
      if (moving.has(c) && el.classList.contains('is-held')) return;

      const touch = e.pointerType === 'touch';
      const id = e.pointerId;
      const startX = e.clientX;
      const startY = e.clientY;
      let lastX = startX;
      let lastY = startY;
      let lastT = e.timeStamp;
      let speed = 0;
      let state: 'waiting' | 'held' | 'gone' = 'waiting';
      let holdTimer = 0;

      // The card's middle may not leave the sheet, so a card can't be lost past the edge.
      const bounds = () => {
        const r = rem();
        const cx = (el.offsetLeft + el.offsetWidth / 2) / r;
        const cy = (el.offsetTop + el.offsetHeight / 2) / r;
        return { minX: -cx, maxX: sheet.offsetWidth / r - cx, minY: -cy, maxY: sheet.offsetHeight / r - cy };
      };
      let b = bounds();
      // The root font size, read once per drag. Reading it on every move would make the browser
      // recalculate styles each time, straight after draw() has changed a transform.
      let r = rem();

      const pickUp = () => {
        state = 'held';
        b = bounds();
        r = rem();
        el.setPointerCapture(id);
        lift(c);
      };

      if (touch) {
        holdTimer = window.setTimeout(() => {
          if (state !== 'waiting') return;
          canvas.dropPointer(id);
          pickUp();
          navigator.vibrate?.(8);
        }, CARD_HOLD_DELAY);
      } else {
        el.setPointerCapture(id);
      }

      const move = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        const moved = Math.hypot(ev.clientX - startX, ev.clientY - startY);

        if (state === 'waiting') {
          if (touch) {
            // The finger moved before the hold finished: this is a pan, and the canvas has it.
            if (moved > TOUCH_SLOP) end();
            return;
          }
          if (moved <= CARD_DRAG_THRESHOLD) return;
          pickUp();
        }
        if (state !== 'held') return;

        const scale = canvas.state().scale;
        c.dx = clamp(c.dx + (ev.clientX - lastX) / scale / r, b.minX, b.maxX);
        c.dy = clamp(c.dy + (ev.clientY - lastY) / scale / r, b.minY, b.maxY);

        // Smooth the horizontal speed a little, so the tilt doesn't flicker with every event.
        const dt = Math.max(1, ev.timeStamp - lastT);
        speed = speed * 0.75 + ((ev.clientX - lastX) / dt) * 0.25;
        if (!reduceMotion.matches) {
          c.angle.target = c.rest + clamp(speed * CARD_TILT_PER_SPEED, -CARD_TILT_MAX, CARD_TILT_MAX);
        }
        lastX = ev.clientX;
        lastY = ev.clientY;
        lastT = ev.timeStamp;
        draw(c);
      };

      const up = (ev: PointerEvent) => {
        if (ev.pointerId !== id) return;
        if (state === 'held') {
          swallowClickUntil = performance.now() + 100;
          drop(c);
        }
        end();
      };

      // A second finger means a pinch, so a hold that hasn't lifted the card yet is off.
      const other = (ev: PointerEvent) => {
        if (ev.pointerId !== id && state === 'waiting') end();
      };

      const end = () => {
        state = 'gone';
        clearTimeout(holdTimer);
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', up);
        window.removeEventListener('pointercancel', up);
        window.removeEventListener('pointerdown', other);
      };

      window.addEventListener('pointerdown', other);
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', up);
      window.addEventListener('pointercancel', up);
    });
  }

  return {
    // The full-screen view grows out of the card, so it needs to find it.
    cardFor: (slug: string) => cards.find((c) => c.slug === slug)?.el ?? null,
    /**
     * Set a card down as if it had just been let go a little above the paper: it starts lifted,
     * leaning `tilt` degrees off its resting angle, and lands on the same spring as a drop.
     */
    setDown: (el: HTMLElement, tilt: number) => {
      const c = cards.find((card) => card.el === el);
      if (!c || el.classList.contains('is-held')) return;
      if (!reduceMotion.matches) {
        c.size.value = liftScale;
        c.angle.value = c.rest + tilt;
      }
      c.size.target = 1;
      c.angle.target = c.rest;
      draw(c);
      animate(c);
    },
  };
}
