// The layout being tried on /test/overhaul. It replaces the rules in canvas-layout.ts with a few
// fixed compositions, one for each type of screen, each placed by hand.
//
// A screen gets the composition for its shape (its width over its height). Each composition
// has a frame, the patch of sheet in rem it was drawn for, and the sheet opens at the scale that
// fits that frame on the screen, so the composition looks the same on every screen of its type.
// Screens of one type still differ a little in shape, so things that sit near an edge are measured
// from that edge: a print peeks in by the same amount and the badge stays wholly in view. Things
// near the name are a fixed distance from it.
//
// Every place is in rem from the middle of the screen at the opening, which is also where Home
// takes the visitor back to. The name block sits a little above it (`nameY`), where the eye puts
// the middle of a page.

/**
 * Where the opening's middle starts on the sheet. The page then cuts the sheet to what's on it and
 * moves this to match, so it only holds when the page's scripts don't run.
 */
export const OVERHAUL_START = { x: 144, y: 75 };

/**
 * The bare paper past the outermost thing, in rem, on every side and every screen. It's a little
 * over a print's height: enough that the edge of the sheet frames the work rather than crowding it,
 * and little enough that a pan past the last print soon meets the deckle.
 */
export const OVERHAUL_MARGIN = 16;

/**
 * The prints at 0.85 of the home page's size on the sheet. The sheet opens about an eighth bigger
 * than the home page's on a laptop, so on screen they come out a little under the home page's.
 */
export const OVERHAUL_METRICS = { printHeight: 11.9, gap: 3.4, rowPitch: 20.4, headingToRow: 8.5 };

/**
 * How far the ID card is turned, anticlockwise, in degrees. It's the same on every screen because
 * the card's still picture is drawn turned, and there's one picture.
 */
export const OVERHAUL_CARD_ANGLE = 28;

/** The scale is held between these, so a huge monitor doesn't blow the sheet up and a phone stays readable. */
export const OVERHAUL_SCALE = { min: 0.5, max: 1 };

/**
 * A place on one axis. A plain number is that far from the middle of the screen. `{ side, inset }`
 * is measured from the screen's edge: `side` -1 is the left or top edge and 1 the right or bottom,
 * and `inset` how far in from it the thing's middle (or for the résumé, its top-left corner) lies.
 * A negative inset is past the edge.
 */
export type Axis = number | { side: -1 | 1; inset: number };

export interface OverhaulComposition {
  /** Picked for screens whose width over height is at least this. The list is checked in order. */
  minAspect: number;
  /** The patch of sheet, in rem, the composition was drawn for. The opening scale fits it on the screen. */
  frame: { w: number; h: number };
  /** The name block's middle, above the screen's middle. */
  nameY: number;
  /** Which intro column it uses: the wide one or the narrow one for portrait screens. */
  column: 'wide' | 'tall';
  idCard: { x: Axis; y: Axis };
  coffeeMug: { x: Axis; y: Axis };
  figmaBadge: { x: Axis; y: Axis };
  /** The résumé's top-left corner and its turn in degrees. */
  resume: { x: Axis; y: Axis; rotate: number };
  /**
   * Each work section: the x of the edge its rows line up on (the side facing the name), and each
   * row's top. Every row lines its nearest print up on that edge.
   */
  product: { edge: Axis; rows: number[] };
  brand: { edge: Axis; rows: number[] };
}

// The compositions, widest first.
//
// Each frame is about 68rem tall on landscape screens, so a laptop opens at about 0.9, a little
// closer than the home page, and there's less bare paper round everything.
//
// Nothing mirrors anything. The mug stands at the upper left, between the corner and the name. The
// ID card hangs at the upper right, its strap looping up off the top. The résumé lies low and far
// left, near the lower UI/UX print, and the Figma badge sits just past the end of the intro. The
// objects are placed from the middle, so the group keeps its shape on every screen of a type. Only
// the prints are placed from the sides, so half of the nearest one always shows. A section's two
// rows sit a row apart, and the UI/UX rows sit a little higher than the Branding ones.
export const OVERHAUL_LAYOUT: OverhaulComposition[] = [
  {
    // Laptops, desktop monitors and ultrawides.
    minAspect: 1.6,
    frame: { w: 112, h: 68 },
    nameY: -2,
    column: 'wide',
    idCard: { x: { side: 1, inset: 18 }, y: { side: -1, inset: 11 } },
    coffeeMug: { x: -31, y: -20 },
    figmaBadge: { x: 25, y: 20 },
    resume: { x: -47, y: 10, rotate: -4 },
    product: { edge: { side: -1, inset: 9.5 }, rows: [-17, 3.4] },
    brand: { edge: { side: 1, inset: 9.5 }, rows: [-11, 9.4] },
  },
  {
    // Tablets on their side and 4:3 or 3:2 laptops.
    minAspect: 1.15,
    frame: { w: 96, h: 68 },
    nameY: -2,
    column: 'wide',
    idCard: { x: { side: 1, inset: 15 }, y: { side: -1, inset: 11 } },
    coffeeMug: { x: -28, y: -21 },
    figmaBadge: { x: 22, y: 18 },
    resume: { x: -34, y: 11, rotate: -4 },
    product: { edge: { side: -1, inset: 8.5 }, rows: [-18, 2.4] },
    brand: { edge: { side: 1, inset: 8.5 }, rows: [-11, 9.4] },
  },
  {
    // Tablets upright. The rows sit above and below the name block, so the prints peek in beside open paper.
    minAspect: 0.7,
    frame: { w: 64, h: 92 },
    nameY: -4,
    column: 'tall',
    idCard: { x: { side: 1, inset: 12 }, y: { side: -1, inset: 13 } },
    coffeeMug: { x: -17, y: -25 },
    figmaBadge: { x: 17, y: 22 },
    resume: { x: -24, y: 14, rotate: -4 },
    product: { edge: { side: -1, inset: 7 }, rows: [-40, 18] },
    brand: { edge: { side: 1, inset: 7 }, rows: [-14, 30] },
  },
  {
    // Phones upright. A phone shows about 40rem across, which is only the name and a little either
    // side, so the opening keeps to the name and a pinwheel of things cut by the edges: the mug in
    // the top-left corner with its stain off screen, the card hanging top right, the caption-less
    // Plenova labels print peeking in on the right, and the résumé rising from the bottom left with
    // its header showing. The badge and the other rows lie just below, a swipe away. Nothing that
    // shows can be a cut word, so a print peeks in only if it has no caption, and the section
    // headings stay off screen.
    minAspect: 0,
    frame: { w: 40, h: 80 },
    nameY: -4,
    column: 'tall',
    idCard: { x: { side: 1, inset: 11 }, y: { side: -1, inset: 12 } },
    coffeeMug: { x: { side: -1, inset: 2 }, y: { side: -1, inset: 3 } },
    figmaBadge: { x: 10, y: 19 },
    resume: { x: -18, y: 14, rotate: -4 },
    product: { edge: { side: -1, inset: 13 }, rows: [70, 90.4] },
    brand: { edge: { side: 1, inset: 4 }, rows: [29, 90] },
  },
];
