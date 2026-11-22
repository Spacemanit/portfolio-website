// The `sizes` hint for a print's image. WorkCard.astro writes it into the page for the opening
// scale, and prints.ts raises it after a pinch, so the sum is kept here for both.
//
// The browser picks an image from the width a print takes on screen, times the screen's own pixel
// density. It doesn't know the sheet is scaled, so the hint does the sum for it:
//   low-density    PRINT_IMAGE_DENSITY pixels per screen pixel
//   high-density   the screen's own density is already enough, so just the width on screen
import { PRINT_IMAGE_DENSITY } from '../../config/canvas';

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * `width` is the print's width on the sheet in rem, `scale` the sheet's scale to size it for.
 * After a pinch the print is already shown larger, so `dense: false` leaves out the extra pixels
 * for low-density screens.
 */
export function printSizes(width: number, scale: number, { dense = true } = {}) {
  const onScreen = width * scale;
  if (!dense) return `${round(onScreen)}rem`;
  return `(max-resolution: 1.5dppx) ${round(onScreen * PRINT_IMAGE_DENSITY)}rem, ${round(onScreen)}rem`;
}
