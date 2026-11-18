// Canvas behaviour numbers. Lengths such as the edge allowance and the arrow-key steps are rem
// tokens in src/styles/tokens.css; these are the unitless numbers for how the canvas moves.

/** The sheet opens at this scale, 85% of its natural size. With a mouse or trackpad it stays there. */
export const CANVAS_SCALE = 0.85;

/** How quickly a flick slows down. Closer to 1 glides further. */
export const CANVAS_MOMENTUM_DECAY = 0.92;

/**
 * On touch screens, two fingers can pinch the canvas up to this scale and back down to
 * CANVAS_SCALE. Phones and tablets have no Ctrl + plus, and the canvas blocks the browser's
 * own pinch zoom, so without this their visitors couldn't make the text bigger.
 */
export const CANVAS_TOUCH_MAX_SCALE = 1.5;
