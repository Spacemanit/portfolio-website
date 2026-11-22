// Behaviour numbers for the coffee mug on the sheet. Sizes and colours are tokens in
// src/styles/tokens.css. Shares are of the mug's rim diameter or height, as each comment says, so
// the whole mug scales with the two tokens.

import type { Panel } from '../scripts/interactive/desk';

/** The camera's field of view in degrees, narrow like the other objects', so the sheet looks flat. */
export const MUG_FOV = 10;

/** Which way the handle points, in degrees: 0 is to the right, negative turns it down the page. */
export const MUG_HANDLE_BEARING = -28;

/**
 * The mug's side, traced from Eklavya's photo: a nearly straight upper wall that rounds in to a
 * narrow foot. `foot` is the foot's radius as a share of the rim's, `power` how long the wall stays
 * straight before it rounds in (2 is a quarter ellipse, higher is squarer), and `wall` the glaze's
 * thickness at the lip as a share of the diameter. `samples` is how finely it's traced.
 */
export const MUG_PROFILE = { foot: 0.56, power: 2.6, wall: 0.059, samples: 40 };

/** How many steps the side is turned in, all the way round. */
export const MUG_TURNS = 128;

/** The gold line runs over the top of the lip, this many degrees either side of its crest. */
export const MUG_GOLD_ARC = 20;

/**
 * The handle, a thin round loop like the photo's. Its top and bottom meet the wall at these shares
 * of the height, it reaches out this share of the diameter past the wall, and its section is
 * `width` across and `depth` through, as shares of the diameter.
 */
export const MUG_HANDLE = { top: 0.84, bottom: 0.36, reach: 0.23, width: 0.088, depth: 0.073, samples: 48, sides: 16 };

/**
 * The handle as other things bump into it, seen from above: it runs out from `handleFrom` to
 * `handleTo` of the diameter from the mug's middle, and is two circles of `handleRadius` (a little
 * over half its section, so nothing slips between them). Measured from the curve above.
 */
export const MUG_FOOTPRINT = { handleFrom: 0.5, handleTo: 0.735, handleRadius: 0.06 };

/** The coffee's surface sits this share of the diameter below the top of the lip: nearly full, like the reference photo. */
export const MUG_FILL_DEPTH = 0.025;

/**
 * The inside of the mug darkens towards the coffee, where less of the room's light reaches it.
 * This is how dark it gets at the coffee's surface, as a share of its full colour.
 */
export const MUG_INNER_SHADE = 0.68;

/**
 * The rim's shadow on the coffee, on the side towards the sun. `strength` is how much of the
 * colour it takes away and `soft` how many CSS px its edge fades over.
 */
export const MUG_RIM_SHADOW = { strength: 0.25, soft: 2 };

/**
 * The wall's soft shade on the coffee, on the side towards the sun (up the page and a little left,
 * --sun-x and --sun-y in tokens.css), the same side the rim's shadow falls, so it agrees with the mug's own shadow on the
 * paper. `strength` is how much colour it takes at the wall nearest the sun, `width` how many CSS
 * px in it fades out over, and `reach` how far round the wall it goes: -1 is all the way round, 0
 * half way, 1 only the point nearest the sun.
 */
export const MUG_WALL_SHADE = { strength: 0.3, width: 18, reach: -0.15 };

/** How rough each surface is to the light, from 0 (a mirror) to 1 (chalk). */
export const MUG_GLAZE_ROUGHNESS = 0.1;
export const MUG_GOLD_ROUGHNESS = 0.28;
export const MUG_FOAM_ROUGHNESS = { foam: 0.68, brown: 0.5 };

/**
 * The coffee's surface, in CSS px: how high it domes in the middle, how far the white foam stands
 * above the brown, and how high and wide the meniscus is where it curves up to meet the glaze.
 */
export const MUG_FOAM_SHAPE = { dome: 1.6, lift: 0.5, meniscus: 1.2, meniscusWidth: 2.2 };

/**
 * Drawing the pointer round the coffee stirs it. `gain` is how much of the pointer's turn about the
 * middle the milk takes up, per move. It slows by `friction` per second (an exponential decay), up
 * to `max` radians a second, and stops below `sleep`. While it turns, the middle runs ahead of the
 * edge by `twist` seconds of turning.
 */
export const MUG_STIR = { gain: 1.2, friction: 1.4, max: 2.5, sleep: 0.003, twist: 0.25 };

/**
 * The slosh. Foam is thick, so it sways slowly and settles fast rather than splashing. The
 * surface tilts like a real cup's first sloshing mode: `frequency` in
 * sloshes a second and `damping` as a share of critical, so it settles in about two seconds.
 * `enter` is the tilt speed a pointer crossing into the mug gives it, in slope per second, and
 * `tap` the same for a tap. `max` is the steepest it may lean, so it never looks like spilling.
 */
export const MUG_SLOSH = { frequency: 1.8, damping: 0.22, enter: 0.5, tap: 0.65, max: 0.07 };

/**
 * When the mug slides in with the opening, the coffee answers the slide's real slowing down: this
 * many times the tilt a real cup would get, so the short slide still shows. `gravity` is in CSS px
 * a second squared, at about 16 px to the centimetre.
 */
export const MUG_LANDING = { gain: 2.5, gravity: 15700 };

/**
 * The foam slides with the slosh, so the latte art drifts: this many CSS px for each unit of slope.
 * It drifts back as the coffee settles.
 */
export const MUG_DRIFT = 40;

/**
 * Ripples spread from under the pointer. `speed` in CSS px a second, `wavelength` in CSS px,
 * `width` how long the wave train is in CSS px, `slope` the steepest a fresh ripple leans, and
 * `fade` how fast it dies away, per second. A new one starts each time the pointer has moved
 * `spacing` CSS px across the coffee, and at most `count` run at once. `flow` is how far a wave
 * pushes the milk along with it, in CSS px per CSS px of wave height.
 */
export const MUG_RIPPLE = { speed: 60, wavelength: 20, width: 14, slope: 0.05, fade: 3.2, spacing: 30, count: 6, life: 1.6, flow: 1.2 };

/**
 * Something hitting the mug's side or landing on its rim sloshes the coffee away from where it hit.
 * At `speed` rem a second or faster it gives the tilt speed `slosh` (in slope per second) and a
 * ripple of `ripple` times a pointer's, starting `edge` of the way out to the coffee's rim on that
 * side. Below `least` of that it's only resting against the mug, so nothing happens.
 */
export const MUG_IMPACT = { speed: 40, slosh: 0.9, ripple: 1.6, edge: 0.9, least: 0.05 };

/** A tap is a press that moves less than this many CSS px and lasts less than this many ms. */
export const MUG_TAP = { distance: 8, time: 400 };

/**
 * The mug's shadow on the paper, drawn once. It's the sheet's one shadow (sunShadow in desk.ts),
 * cast from every height of the mug, so the handle's loop shows as a hole in it. `steps` is how
 * many heights of the body are cast, and `handleSteps` how many points along the handle. `ambient`
 * is a soft dark round the foot, as a share of the shadow's colour, and `ambientBlur` its blur as
 * a share of the diameter.
 */
export const MUG_SHADOW = { steps: 16, handleSteps: 20, ambient: 0.35, ambientBlur: 0.14 };

/**
 * The faint ring stain, from the mug's wet foot set down once before. It lies `distance` rim radii
 * from the mug's middle towards `bearing` degrees (0 up the page, 90 right), so it overlaps the
 * mug's foot. It lies up and to the left, because the mug opens on the top-left corner of the
 * screen, and half a ring cut off by the screen's edge reads as a smudge. This way it's all off
 * screen until someone pans there. `size` is its radius as a share of the foot's. `wobble` is how far its
 * edge wanders, as a share of its radius, and `gap` how faint its faintest stretch gets.
 */
export const MUG_STAIN = { distance: 1.2, bearing: 315, size: 1, wobble: 0.012, gap: 0.25, seed: 7 };

/**
 * The soft boxes the glaze and foam reflect, in the same dark room as the ID card, so the navy
 * stays navy and the lip shines where a box is reflected. One broad box sits close to overhead, so
 * the foam has a faint sheen for the slosh to slide across. See `Panel` in desk.ts.
 */
export const MUG_STUDIO: Panel[] = [
  { angle: 22, bearing: -40, w: 30, h: 70, power: 2.4, spin: 40 },
  { angle: 6, bearing: -40, w: 16, h: 22, power: 0.9, spin: 40 },
  { angle: 24, bearing: 120, w: 9, h: 44, power: 1, spin: -30 },
  { angle: 80, bearing: 180, w: 120, h: 50, power: 0.15 },
];

/** The gold reflects a brighter room, the same as the ID card's clip metal. */
export const MUG_METAL_STUDIO: Panel[] = [{ angle: 4, bearing: -40, w: 40, h: 40, power: 2.6 }, ...MUG_STUDIO];

/** Device pixels per CSS px at most, and less on touch screens. */
export const MUG_MAX_PIXEL_RATIO = 2.5;
export const MUG_MAX_PIXEL_RATIO_TOUCH = 2;

/** The most device pixels the drawing buffer may hold. Past it the mug is drawn a little softer. */
export const MUG_MAX_BUFFER_PIXELS = 3_000_000;

/** Screens this dense or denser skip multisampling. */
export const MUG_ANTIALIAS_BELOW = 2;

/** How long in ms the sheet must be still before a pinch remakes the buffer, and before hover works again after a pan. */
export const MUG_PAN_QUIET = 150;

/** The slosh steps at this many times a second. */
export const MUG_STEP_RATE = 120;

/** It stops drawing once the tilt and its speed are both below this. */
export const MUG_SLEEP = 0.0004;
