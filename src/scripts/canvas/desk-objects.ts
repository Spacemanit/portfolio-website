// The 3D objects need three.js, which is large, so each shows its still picture first and the
// live canvas takes over once it has drawn (present.ts decides when they start). Without WebGL,
// or if a script fails to load, the canvas is hidden and the still stays.

import type { SheetView } from '../objects/desk';
import type { createPresentation } from './present';
import { HOME_CARD_ANGLE } from '../../config/home-layout';
import { OBJECT_FRUGAL_MEMORY, OBJECT_INTENT, STILL_ON_PHONE } from '../../config/desk-objects';
import { isOff, onTrial } from '../shared/trial';

type Place = { x: number; y: number };

/** Hand each object on the home sheet to the presentation, which starts it when its turn comes. */
export function mountDeskObjects(
  presentation: ReturnType<typeof createPresentation>,
  view: SheetView,
  places: { idCard: Place; coffeeMug: Place; figmaBadge: Place },
) {
  const stillOf = (name: string) => document.querySelector<HTMLImageElement>(`[data-still="${name}"]`);
  const failed = (scene: HTMLCanvasElement) => () => {
    scene.hidden = true;
    return false;
  };

  // The ID card starts first. The badge and the mug are only decoration, so a reader skips them.
  // The mug starts last.
  const objects = [
    {
      name: 'id-card',
      arrive: 'slide' as const,
      canvas: document.querySelector<HTMLCanvasElement>('[data-id-card]'),
      preload: () => import('../objects/id-card'),
      load: (canvas: HTMLCanvasElement) =>
        import('../objects/id-card').then(({ mountIdCard }) =>
          mountIdCard(canvas, {
            front: canvas.dataset.front ?? '',
            strap: canvas.dataset.strap ?? '',
            view,
            place: places.idCard,
            angle: HOME_CARD_ANGLE,
          }),
        ),
    },
    {
      name: 'figma-badge',
      arrive: 'set-down' as const,
      canvas: document.querySelector<HTMLCanvasElement>('[data-figma-badge]'),
      preload: () => import('../objects/figma-badge'),
      load: (canvas: HTMLCanvasElement) =>
        import('../objects/figma-badge').then(({ mountFigmaBadge }) => mountFigmaBadge(canvas, { view, place: places.figmaBadge })),
    },
    {
      name: 'coffee-mug',
      arrive: 'set-down' as const,
      canvas: document.querySelector<HTMLCanvasElement>('[data-coffee-mug]'),
      preload: () => import('../objects/coffee-mug'),
      load: (canvas: HTMLCanvasElement) =>
        import('../objects/coffee-mug').then(({ mountCoffeeMug }) =>
          mountCoffeeMug(canvas, { view, place: places.coffeeMug, latte: canvas.dataset.latte ?? '' }),
        ),
    },
  ];
  // A still-only object still joins the opening, so its picture is set down with the rest. Its
  // mount loads nothing and reports that nothing went live. The canvas isn't hidden, because a
  // hidden mug canvas tells the physics there's no mug to bump into (mugSolid).
  // ?off=objects on a trial page keeps every object as its still, for the blackout hunt. So does a
  // visitor who has asked the browser to save data, or a device with little memory, on a trial page.
  const stillOnly = isOff('objects') || (onTrial() && frugal()) ? objects.map((o) => o.name) : document.documentElement.dataset.screen === 'phone' ? STILL_ON_PHONE : [];
  // On a trial page each object waits as its picture until someone reaches for it.
  const lazy = onTrial();
  for (const { name, arrive, canvas, load } of objects) {
    if (!canvas) continue;
    const still = stillOf(name);
    const live = () => load(canvas).then(() => true, failed(canvas));
    // Only an object with a picture can wait for a reach: the picture is what gets reached for.
    const waits = lazy && !!still;
    const mount = stillOnly.includes(name) ? () => Promise.resolve(false) : waits ? () => reachFor(still).then(live) : live;
    presentation.addObject(still, canvas, mount, arrive, waits);
  }

  // The 3D code downloads once the opening is over and the browser has a moment, so a reach only
  // waits for the scene to build. A module that's already loading isn't fetched twice.
  if (lazy) {
    presentation.landed.then(() =>
      setTimeout(() => {
        const fetchAll = () => objects.filter((o) => !stillOnly.includes(o.name)).forEach((o) => o.preload().catch(() => {}));
        if ('requestIdleCallback' in window) requestIdleCallback(fetchAll, { timeout: OBJECT_INTENT.preloadAfter * 2 });
        else fetchAll();
      }, OBJECT_INTENT.preloadAfter),
    );
  }
}

/**
 * Whether the visitor's browser asks for less: Save-Data is on, or the device reports
 * OBJECT_FRUGAL_MEMORY GB of memory or less. Both are Chromium-only, so elsewhere this is false.
 */
function frugal() {
  const nav = navigator as Navigator & { connection?: { saveData?: boolean }; deviceMemory?: number };
  return !!nav.connection?.saveData || (nav.deviceMemory ?? Infinity) <= OBJECT_FRUGAL_MEMORY;
}

/**
 * Resolves the first time someone reaches for the object whose picture is `target`: a mouse moving
 * within OBJECT_INTENT.reach px of it, or a press on it. The objects take no keyboard input, so
 * there's no keyboard reach.
 */
function reachFor(target: HTMLElement) {
  const viewport = document.querySelector<HTMLElement>('[data-viewport]') ?? document.body;
  return new Promise<void>((resolve) => {
    // Measuring the picture forces the browser to finish styling the frame, which made every mouse
    // move during a pan cost a style pass per object. So a held button skips the check (the press
    // was already checked), and a hovering mouse reuses a measurement for OBJECT_INTENT.remeasure ms.
    let r = target.getBoundingClientRect();
    let measured = performance.now();
    const near = (e: PointerEvent) => {
      if (e.type === 'pointermove' && e.timeStamp - measured > OBJECT_INTENT.remeasure) {
        r = target.getBoundingClientRect();
        measured = e.timeStamp;
      } else if (e.type === 'pointerdown') r = target.getBoundingClientRect();
      const m = e.type === 'pointermove' ? OBJECT_INTENT.reach : 0;
      return e.clientX > r.left - m && e.clientX < r.right + m && e.clientY > r.top - m && e.clientY < r.bottom + m;
    };
    const check = (e: PointerEvent) => {
      if (e.type === 'pointermove' && (e.pointerType !== 'mouse' || e.buttons)) return;
      if (near(e)) done();
    };
    const done = () => {
      viewport.removeEventListener('pointermove', check);
      viewport.removeEventListener('pointerdown', check, true);
      resolve();
    };
    viewport.addEventListener('pointermove', check, { passive: true });
    // Capture, so a press that the sheet or a print takes for itself still counts.
    viewport.addEventListener('pointerdown', check, true);
  });
}
