// Values CSS variables can't reach. Everything about how the site looks is in src/styles/tokens.css.

/** A phone is a screen whose short side is under this many CSS pixels. Phones are 430 or less, tablets 744 or more. */
export const PHONE_SHORT_SIDE = 600;

/**
 * While work is on the canvas only, every visitor stays on it, phones included, and the canvas
 * hides its "Simple view" link. A saved choice of simple view is ignored too, because a visitor
 * who once picked it would have no link back. Set it to false to bring back the phone redirect
 * and the link.
 */
export const CANVAS_ONLY = true;

/** The browser bar colour in the HTML head. It has to be a plain colour, and it must match --paper in tokens.css. The check script compares the two. */
export const THEME_COLOR = '#afc4dd';
