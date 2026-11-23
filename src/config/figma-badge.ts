// Behaviour numbers for the Figma badge, a die-cut clear acrylic piece with Figma's logo printed on
// its back face (src/scripts/interactive/figma-badge.ts). Its sizes and colours are in tokens.css.
// It's on /test/desk only until it moves onto the canvas.

import type { Panel } from '../scripts/interactive/desk';

/** The same narrow lens as the other desk objects, so it shares their perspective. */
export const BADGE_FOV = 10;

/** It lies a few degrees off straight, put down by hand. Positive turns it anticlockwise. */
export const BADGE_ANGLE = 9;

/**
 * The outline is the logo grown by --badge-margin, found by drawing the logo into a picture and
 * tracing its edge. `raster` is how many picture pixels go to a sheet px, and `tolerance` is how
 * far in sheet px the traced edge may stray from the picture when it's thinned to fewer points.
 */
export const BADGE_OUTLINE = { raster: 4, tolerance: 0.12 };

/**
 * The logo's shapes meet at sharp inside corners, which the rounded-over edge can't follow, so
 * the cut fills them in to a curve with a radius of this share of --badge-height.
 */
export const BADGE_FILLET = 0.03;

/** How many picture pixels go to a sheet px in the printed logo, enough to stay sharp when lifted on a dense screen. */
export const BADGE_PRINT_RASTER = 6;

/**
 * The rounded-over edge of the cut, as a share of the thickness: how far it reaches in and how
 * many steps it's drawn in. This rim is what catches the soft boxes and reads as the clear edge.
 */
export const BADGE_BEVEL = { share: 0.3, segments: 3 };

/**
 * The plastic. Its top face is drawn by adding its reflections over what's under it, so it never
 * dims the print and only shines where a soft box is reflected. The cut edge is a pale, partly
 * opaque band, the way thick acrylic edges look lit. The print is matte ink.
 */
export const BADGE_ROUGHNESS = 0.05;
export const BADGE_EDGE_OPACITY = 0.55;
export const BADGE_PRINT_ROUGHNESS = 0.6;

/** Light gets through the clear plastic, so its shadow is this share as dark. The printed logo blocks it all. */
export const BADGE_SHADOW_CLEAR = 0.4;

/** The room left round the badge's pre-drawn shadow for its blur, in CSS px. */
export const BADGE_SHADOW_PAD = 80;

/**
 * The soft boxes the plastic reflects, in a mid grey room (--badge-studio). Clear acrylic only
 * shows its reflections, so the boxes are bright and narrow: a long strip up the left and a small
 * square overhead give the glints that tell plastic from a sticker. See `Panel` in desk.ts.
 */
export const BADGE_STUDIO: Panel[] = [
  { angle: 24, bearing: -50, w: 12, h: 70, power: 5, spin: 40 },
  { angle: 10, bearing: 30, w: 10, h: 10, power: 3 },
  { angle: 50, bearing: 120, w: 16, h: 90, power: 1.4, spin: -30 },
];

/**
 * Throwing, the same feel as a disc: friction per second (an exponential decay), the fastest
 * throw in CSS px a second, the share of speed kept off the sheet's edge and the mug, the bounce
 * back off the paper when dropped, the smoothing on the drag speed that leans it, and the speed
 * below which it stops.
 */
export const BADGE_FRICTION = 6;
export const BADGE_MAX_SPEED = 1600;
export const BADGE_EDGE_BOUNCE = 0.5;
export const BADGE_MUG_BOUNCE = 0.4;
export const BADGE_BOUNCE = 0.25;
export const BADGE_DRAG_SMOOTHING = 0.6;
export const BADGE_SLEEP_SPEED = 6;

/** Device pixels per CSS px at most, less on touch screens, and the most the buffer may hold. */
export const BADGE_MAX_PIXEL_RATIO = 2.5;
export const BADGE_MAX_PIXEL_RATIO_TOUCH = 2;
export const BADGE_MAX_BUFFER_PIXELS = 2_000_000;

/** Screens this dense or denser skip multisampling. */
export const BADGE_ANTIALIAS_BELOW = 2;

/** The canvas box is sized up to whole blocks of this many sheet px, with this share to spare. */
export const BADGE_VIEW_BLOCK = 64;
export const BADGE_VIEW_SPARE = 0.25;

/** How long in ms the sheet must be still before a pinch remakes the buffer, and before hover works again after a pan. */
export const BADGE_PAN_QUIET = 150;
