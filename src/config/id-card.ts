// Behaviour numbers for the club ID card and its lanyard. Sizes and colours are tokens in
// src/styles/tokens.css. These are the unitless numbers for how the card and the strap move.

/** Used only when the card front hasn't loaded: a CR80 card is 54 by 85.6 mm. */
export const ID_CARD_ASPECT = 85.6 / 54;

/** Corner radius as a share of the card's width. A CR80 card's corners are 3.18 mm. */
export const ID_CARD_CORNER = 3.18 / 54;

/**
 * The punched slot the clip goes through: its width and height as shares of the card's width,
 * and how far its middle sits below the top edge, also as a share of the width. It sits in the
 * dark band above the photo, the way the real card is punched.
 */
export const ID_CARD_SLOT = { width: 0.3, height: 0.05, fromTop: 0.055 };

/**
 * The camera's field of view in degrees. A narrow lens looks nearly straight down like the rest
 * of the sheet, so a flat card shows its print, and a leaning one catches the light.
 */
export const ID_CARD_FOV = 10;

/** The most device pixels drawn per CSS px, however far the sheet is zoomed. Past it only memory grows. */
export const ID_CARD_MAX_PIXEL_RATIO = 3;

/**
 * The canvas is a box round the card and strap. It's sized up to whole blocks of this many sheet
 * px, with this share to spare, so a strap moving about inside it rarely needs a new buffer.
 */
export const ID_CARD_VIEW_BLOCK = 64;
export const ID_CARD_VIEW_SPARE = 0.25;

/**
 * How long in ms the sheet must be still before a pinch remakes the card's buffer at the new size,
 * and before a resting pointer can lean the card again after a pan.
 */
export const ID_CARD_PAN_QUIET = 150;

/** How far a picked-up card rises off the paper, as a share of its width. */
export const ID_CARD_LIFT = 0.12;

/** A hovered card leans towards the pointer by up to this many degrees, so the shine moves across it. */
export const ID_CARD_HOVER_TILT = 6;

/** While dragged, the card leans with its speed: degrees per CSS px per ms, up to the limit. */
export const ID_CARD_DRAG_TILT_PER_SPEED = 6;
export const ID_CARD_DRAG_TILT_MAX = 14;

/** How fast that lean fades once the pointer stops moving: the time in ms for it to fall by about two thirds. */
export const ID_CARD_DRAG_TILT_FADE = 90;

/** When a dropped card meets the paper it bounces back up with this share of its speed. */
export const ID_CARD_BOUNCE = 0.28;

/** The strap's whole length, both strands together, in card heights. */
export const LANYARD_LENGTH = 4.2;

/** How many points the strap is simulated with. More bends more smoothly and costs more. */
export const LANYARD_POINTS = 110;

/**
 * How far a segment of strap can be pushed shorter before it shoves its neighbour, as a share of
 * its length. Webbing doesn't compress, but a little give stops a pushed strap from jittering.
 */
export const LANYARD_SQUASH = 0.92;

/** Passes over the strap's constraints each step. More keeps it from stretching. */
export const LANYARD_ITERATIONS = 14;

/**
 * Where the strap lies flipped over: the middle of each half twist, as a share of its length,
 * and how long the twist is in strap widths.
 */
export const LANYARD_TWISTS = [0.3, 0.64];
export const LANYARD_TWIST_LENGTH = 4.5;
