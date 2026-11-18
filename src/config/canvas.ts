// Canvas behaviour numbers. Design values live in src/styles/tokens.css; these are about how the canvas moves.

/** The sheet opens at this scale, 85% of its natural size. With a mouse or trackpad it stays there. */
export const CANVAS_SCALE = 0.85;

/** How much black may show past the sheet edge while panning, in px. */
export const CANVAS_EDGE = 64;

/** Arrow key pan steps, in px. Shift uses the larger one. */
export const CANVAS_KEY_STEP = 96;
export const CANVAS_KEY_STEP_LARGE = 288;

/** How quickly a flick slows down. Closer to 1 glides further. */
export const CANVAS_MOMENTUM_DECAY = 0.92;

/**
 * On touch screens, two fingers can pinch the canvas up to this scale and back down to
 * CANVAS_SCALE. Phones and tablets have no Ctrl + plus, and the canvas blocks the browser's
 * own pinch zoom, so without this their visitors couldn't make the text bigger.
 */
export const CANVAS_TOUCH_MAX_SCALE = 1.5;
