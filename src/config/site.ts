// Values CSS variables can't reach. Everything about how the site looks is in src/styles/tokens.css.

/** A phone is a screen whose short side is under this many CSS pixels. Phones are 430 or less, tablets 744 or more. */
export const PHONE_SHORT_SIDE = 600;

/**
 * Whether the canvas shows the "Simple view" link. It's off while work is on the canvas only.
 * While it's off, the canvas also ignores a saved choice of simple view, because a visitor who
 * once picked it would have no link back.
 */
export const CANVAS_SWITCHER = false;

/** The browser bar colour in the HTML head. It has to be a plain colour, and it must match --paper in tokens.css. The check script compares the two. */
export const THEME_COLOR = '#fefbef';
