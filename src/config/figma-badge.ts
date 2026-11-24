// Behaviour numbers for the Figma badge, a die-cast metal magnet in the shape of Figma's logo with
// the colours in glossy enamel (src/scripts/interactive/figma-badge.ts). Its sizes and colours are in tokens.css.
// It's on /test/desk only until it moves onto the canvas.

import type { Panel } from '../scripts/interactive/desk';

/** The same narrow lens as the other desk objects, so it shares their perspective. */
export const BADGE_FOV = 10;

/** It lies a few degrees off straight, put down by hand. Positive turns it anticlockwise. */
export const BADGE_ANGLE = 9;

/**
 * The traced outline used for presses and the shadow: the logo grown by --badge-margin, drawn into
 * a picture and its edge traced. `raster` is how many picture pixels go to a sheet px, and
 * `tolerance` is how far in sheet px the traced edge may stray when it's thinned to fewer points.
 */
export const BADGE_OUTLINE = { raster: 4, tolerance: 0.12 };

/** The traced outline fills the logo's sharp inside corners to a curve this share of --badge-height. */
export const BADGE_FILLET = 0.03;

/** How many straight steps each curve of the logo file is built from. Enough that no facet shows on the rim. */
export const BADGE_CURVE_STEPS = 32;

/**
 * The metal walls round each enamel pool. `rise` is how far they stand above the enamel, as a
 * share of the thickness. Their tops are rounded over as an arc reaching `arc` degrees at each
 * side, built from `steps` pieces, so the side facing the light catches the window as a white line
 * and the far side falls dark. A corner tighter than `miter` times the wall width is cut short.
 */
export const BADGE_WALL = { rise: 0.4, arc: 62, steps: 6, miter: 3 };

/**
 * The shadow each wall casts into the pool on its far side from the sun: how far it reaches and
 * how soft it is, in sheet px.
 */
export const BADGE_WALL_SHADOW = { reach: 0.9, blur: 1.4 };

/**
 * How domed the face looks: the slope its normals reach at --badge-height's half from the middle.
 * A little goes far, since a reflection turns twice as much as the face.
 */
export const BADGE_DOME = 0.12;

/** The black chrome: polished, so its walls show the room's highlights along their tops. */
export const BADGE_METAL_ROUGHNESS = 0.1;

/**
 * The enamel: hard and glossy. `shine` strengthens its reflection past what plain enamel gives,
 * since souvenir enamel is photographed and seen under bright light and the gloss is the point.
 * `saturate` multiplies the logo colours' saturation, `above` is how far over the pool's metal
 * floor it lies, and `grid` how finely its face is divided so the dome shading is smooth.
 */
export const BADGE_ENAMEL = { roughness: 0.04, shine: 2.2, saturate: 1.25, above: 0.04, grid: 16 };

/**
 * Each enamel pool's meniscus, where it climbs the wall: how far in from the wall it curves, in
 * sheet px, how high it climbs, in sheet px, and how many picture pixels go to a sheet px in its normal map.
 */
export const BADGE_POOL = { radius: 2.5, depth: 2, raster: 4 };

/** How many picture pixels go to a sheet px in the enamel, enough to stay sharp when lifted on a dense screen. */
export const BADGE_ENAMEL_RASTER = 8;

/**
 * Resting on the clutch on its back, it tips onto one edge by these degrees about the sheet's
 * axes. Positive x lifts the top, negative y lifts the left, towards the sun, so the raised rim
 * catches the light.
 */
export const BADGE_REST_TILT = { x: 2, y: -3 };

/** The room left round the badge's pre-drawn shadow for its blur, in CSS px. */
export const BADGE_SHADOW_PAD = 80;

/**
 * The room the badge reflects (--badge-studio, a dark grey), so the black metal stays black and
 * the enamel keeps its colour. A bright window up and to the left draws the white line along each
 * wall's lit side and round each pool's edge, and a strip on the right catches the other side.
 * See `Panel` in desk.ts.
 */
/**
 * Small lamps close overhead, which a glossy face shows as sharp white specks: in the sunk enamel,
 * along the walls' tops, and drifting across as the badge leans. They're real lights rather than
 * lamps in the room, because the room is blurred and a small lamp in it smears away. The domed
 * face turns each part of the badge to a different bit of the ceiling, so each lamp is placed
 * where one colour sees it: `angle` is how far it lies from straight up and `bearing` which way
 * (0 is up the page). Each is worked out for the badge resting at BADGE_REST_TILT and BADGE_ANGLE,
 * so a change to either moves the specks. `power` is kept low, so the lamps
 * add to the gloss and barely to the colour.
 */
export const BADGE_GLINTS = {
  power: 0.012,
  lamps: [
    { angle: 13.8, bearing: -68 },
    { angle: 7.9, bearing: -30 },
    { angle: 12.6, bearing: -109 },
    { angle: 3.2, bearing: -132 },
    { angle: 16.6, bearing: -143 },
  ],
};

export const BADGE_STUDIO: Panel[] = [
  { angle: 26, bearing: -45, w: 20, h: 60, power: 10, spin: 40 },
  { angle: 7, bearing: -40, w: 14, h: 14, power: 1.2 },
  { angle: 34, bearing: 125, w: 8, h: 50, power: 2.5, spin: -30 },
  { angle: 80, bearing: 180, w: 120, h: 50, power: 0.2 },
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
