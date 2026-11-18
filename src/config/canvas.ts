// Canvas behaviour numbers. Design values live in src/styles/tokens.css; these are about how the canvas moves.

/** The canvas never zooms. The sheet is always shown at this scale, 85% of its natural size. */
export const CANVAS_SCALE = 0.85;

/** How much black may show past the sheet edge while panning, in px. */
export const CANVAS_EDGE = 64;

/** Arrow key pan steps, in px. Shift uses the larger one. */
export const CANVAS_KEY_STEP = 96;
export const CANVAS_KEY_STEP_LARGE = 288;

/** How quickly a flick slows down. Closer to 1 glides further. */
export const CANVAS_MOMENTUM_DECAY = 0.92;
