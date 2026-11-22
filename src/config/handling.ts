// How the desk's objects are handled. Prints, discs and the ID card are all moved by the same
// hand, so they share how a drag tilts them and how a throw takes its speed. What differs is the
// material: friction, bounce and weight stay with each object's own config.

/**
 * While dragged, a thing tilts with its speed: this many degrees per CSS px per ms, up to the
 * most. The tilt fades as the pointer stops, taking this many ms to fall by about two thirds.
 */
export const DRAG_TILT_PER_SPEED = 2;
export const DRAG_TILT_MAX = 4;
export const DRAG_TILT_FADE = 90;

/** A throw takes the pointer's speed over this many ms before it was let go. */
export const THROW_WINDOW = 80;

/** How far glossy things lean towards a hovering pointer, in degrees. Prints are matte paper and don't lean. */
export const HOVER_LEAN = 4;
