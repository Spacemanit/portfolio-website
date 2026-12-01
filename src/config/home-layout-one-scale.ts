// One-scale sizing, on the home page since 2026-12-02. The name, role and intro have one size in rem for each
// composition, and the whole sheet scales as one picture. The home page instead gives text a
// smallest size on screen, so on phones the text stayed the same pixel size while the prints and
// objects around it shrank or grew with the screen, and every phone looked different.
//
// The phone composition differs from the home page's in that it fits the screen's width only,
// its work is drawn bigger, and its rows are spaced for that. On the other screens less of the
// nearest print shows at the edge.
import { HOME_LAYOUT, checkBeside, type HomeComposition } from './home-layout';

/**
 * How far in from the screen's edge each section's nearest print reaches, in rem, on the screens
 * other than phones. The home page's 7 to 9.5 showed about half a print and half its caption,
 * which crowded the edges. This shows about a third, enough to see that it's a print.
 */
const PEEK: Partial<Record<HomeComposition['name'], number>> = { wide: 5.5, landscape: 5, upright: 4.5 };

const peek = (c: HomeComposition, inset: number): HomeComposition => ({
  ...c,
  product: { ...c.product, edge: { side: -1, inset } },
  brand: { ...c.brand, edge: { side: 1, inset } },
});

export const HOME_LAYOUT_ONE_SCALE: HomeComposition[] = HOME_LAYOUT.map((c) => {
  // On an upright tablet the UI/UX arrow's note touched the name, and the résumé's corner sat
  // under the Résumé slip. Both are on the home page too.
  if (c.name === 'upright') {
    return {
      ...peek(c, PEEK.upright ?? 0),
      // The home page has the résumé at (-24, 14) and the arrow at x -16.5.
      resume: { ...c.resume, x: -25.5, y: 16.5 },
      pointers: c.pointers && { ...c.pointers, product: { ...c.pointers.product, x: -18 } },
    };
  }
  if (c.name !== 'phone') return peek(c, PEEK[c.name] ?? 0);
  return {
    ...c,
    // A phone shows the frame's 42rem across, at 0.54 on a 360px screen and 0.65 on a 440px one.
    fit: 'width',
    // About two thirds of the screen's width for a print, so the work can be seen before it's opened.
    work: 1.4,
    // The scaled gap between prints was wider than the prints needed, so it gives some back.
    workGap: -1,
    product: { edge: c.product.edge, rows: [-23, 5.56] },
    brand: { edge: c.brand.edge, rows: [-17, 11.56] },
  };
});

checkBeside(HOME_LAYOUT_ONE_SCALE);
