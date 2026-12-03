// The 3D objects need three.js, which is large, so each shows its still picture first and the
// live canvas takes over once it has drawn (present.ts decides when they start). Without WebGL,
// or if a script fails to load, the canvas is hidden and the still stays.

import type { SheetView } from '../objects/desk';
import type { createPresentation } from './present';
import { HOME_CARD_ANGLE } from '../../config/home-layout';
import { STILL_ON_PHONE } from '../../config/desk-objects';
import { isOff } from '../shared/trial';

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
      load: (canvas: HTMLCanvasElement) =>
        import('../objects/figma-badge').then(({ mountFigmaBadge }) => mountFigmaBadge(canvas, { view, place: places.figmaBadge })),
    },
    {
      name: 'coffee-mug',
      arrive: 'set-down' as const,
      canvas: document.querySelector<HTMLCanvasElement>('[data-coffee-mug]'),
      load: (canvas: HTMLCanvasElement) =>
        import('../objects/coffee-mug').then(({ mountCoffeeMug }) =>
          mountCoffeeMug(canvas, { view, place: places.coffeeMug, latte: canvas.dataset.latte ?? '' }),
        ),
    },
  ];
  // A still-only object still joins the opening, so its picture is set down with the rest. Its
  // mount loads nothing and reports that nothing went live. The canvas isn't hidden, because a
  // hidden mug canvas tells the physics there's no mug to bump into (mugSolid).
  // ?off=objects on a trial page keeps every object as its still, for the blackout hunt.
  const stillOnly = isOff('objects') ? objects.map((o) => o.name) : document.documentElement.dataset.screen === 'phone' ? STILL_ON_PHONE : [];
  for (const { name, arrive, canvas, load } of objects) {
    if (!canvas) continue;
    const mount = stillOnly.includes(name) ? () => Promise.resolve(false) : () => load(canvas).then(() => true, failed(canvas));
    presentation.addObject(stillOf(name), canvas, mount, arrive);
  }
}
