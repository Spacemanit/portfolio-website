// Where everything sits on the canvas sheet. Numbers are in rem from the sheet's top-left corner,
// so the layout keeps its shape at every screen size and follows the browser font size. The sheet
// is --sheet-width by --sheet-height in tokens.css.
//
// Everything lands on a 2rem grid (--line), which isn't drawn on the paper, apart from print
// widths, which follow the images.
//
// The work isn't placed card by card. Each section is rows of prints that all share one height,
// so their tops and bottoms line up, with the same gap between every print. Widths follow each
// image's own shape, which is why the prints come in different sizes but still read as one set.
// WorkArea.astro works out the x positions from these rules.
//
// The two sections mirror each other either side of the name: UI/UX to the left, its rows lined
// up on their right edge, and Branding to the right, lined up on their left edge. Their two rows
// straddle the name, one above its middle and one below.
//
// The opening view is set for a 1920px laptop, which shows about 72rem either side of the name and
// 36rem above and below it. Its edges are composed as a pinwheel round the name, so the eye goes
// round it instead of along one strip: the mug cut off by the top-left corner, the ID card hanging
// in from the top, the Branding prints peeking in on the upper right, the player and a disc coming
// up from the bottom-right corner, and the UI/UX prints peeking in on the lower left. Each thing is
// cut at a different depth. Only a few rem of picture shows at the sides, never a caption, because
// a sliver of picture says there's more over there and a sliver of a word looks broken. The other
// row on each side starts just off screen. Ultrawide screens see further in, which can't be helped.

// The words for each section are in src/data/site.ts. The works come from the projects collection.

/** The middle of the name block, where the canvas opens. */
export const CANVAS_START = { x: 150, y: 82 };

/** Every print on the canvas is this tall. */
export const PRINT_HEIGHT = 14;
/** The gap between prints in a row. */
export const PRINT_GAP = 4;
/** From the top of one row of prints to the top of the next, so there's room for the captions. */
export const ROW_PITCH = 24;
/** From the top of a section's heading to the top of its first row. */
export const HEADING_TO_ROW = 10;
/** How far past the screen's side the row that's meant to be hidden starts, so none of it shows. */
const OFF_SCREEN = 74;
/** The heading's top, chosen so the section's two rows sit evenly above and below the name. */
const SECTION_TOP = CANVAS_START.y - (ROW_PITCH + PRINT_HEIGHT) / 2 - HEADING_TO_ROW;

/**
 * Where the club ID card's middle lies when the page opens: hanging in from the top edge, left of
 * the name's middle, with a little under half of it showing, photo and all, and the strap looped
 * away above. It can be moved anywhere on the sheet.
 */
export const ID_CARD_PLACE = { x: CANVAS_START.x - 12, y: CANVAS_START.y - 37 };

/**
 * Where the music player's middle lies: in the bottom-right corner, its top end with the slot and
 * its screen coming up into view, about two fifths of it. One disc has got away towards the
 * name, and another shows at the corner. It stays put. The discs can be thrown anywhere on the sheet.
 */
export const MUSIC_PLAYER_PLACE = { x: CANVAS_START.x + 58, y: CANVAS_START.y + 37 };

/**
 * Where the coffee mug stands: on the top-left corner of the screen, cut by both edges, so the
 * coffee, a stretch of rim and the handle show. It never moves.
 */
export const COFFEE_MUG_PLACE = { x: CANVAS_START.x - 72, y: CANVAS_START.y - 34.5 };

/**
 * Where the résumé's top-left corner lies, and how far it's turned in degrees: below the intro, a
 * left of the middle and clear of the view switcher, rising from the bottom edge with its header and the first sections
 * in view. Its name heading sits under the big name, so the page reads as the CV without a label.
 */
export const RESUME_PLACE = { x: CANVAS_START.x - 24, y: CANVAS_START.y + 26, rotate: -2 };

/**
 * Where the Figma badge's middle lies: up and to the right of the name, in the open paper between
 * it and the Branding prints, where it reads as a tool of that trade rather than a fifth disc.
 */
export const FIGMA_BADGE_PLACE = { x: CANVAS_START.x + 40, y: CANVAS_START.y - 19 };

/** The shape stand-ins take while a work has no image yet. */
export const STAND_IN_RATIO = 4 / 3;

export interface PrintPlace {
  /** The project's file name in src/content/projects. */
  slug: string;
  /** 0 is the cover, which carries the caption. 1 and up are the project's `prints`, in order. */
  print?: number;
  /** How the print lies on the paper when nobody has moved it, in degrees. Kept small. */
  rotate?: number;
}

export interface AreaPlace {
  id: 'product' | 'brand';
  /** Which side of the name the section sits on. Its rows line up on the edge facing the name. */
  side: 'left' | 'right';
  /** The x of that edge, for the row nearest the name. */
  edge: number;
  /** How far each row stands back from `edge`, away from the name. Missing rows stand at it. */
  shift?: number[];
  /** The rows, by index, that start off screen. Their images load after the opening. */
  laterRows?: number[];
  /** The top of the heading. */
  top: number;
  rows: PrintPlace[][];
}

export const CANVAS_AREAS: AreaPlace[] = [
  {
    id: 'product',
    side: 'left',
    // The lower row peeks in 4rem. Its inner print's caption ends further left than that.
    edge: CANVAS_START.x - 68,
    shift: [OFF_SCREEN - 68, 0],
    laterRows: [0],
    top: SECTION_TOP,
    rows: [
      [
        { slug: 'udemy-redesign', rotate: -0.6 },
        { slug: 'lume', rotate: 0.8 },
      ],
      [
        { slug: 'wivme', rotate: 0.5 },
        { slug: 'music-player', rotate: -0.9 },
      ],
    ],
  },
  {
    id: 'brand',
    side: 'right',
    // The upper row peeks in 6rem. It leads with the labels print, which has no caption, so only
    // picture shows. The cover and its caption are next to it, a pan away.
    edge: CANVAS_START.x + 66,
    shift: [0, OFF_SCREEN - 66],
    laterRows: [1],
    top: SECTION_TOP,
    rows: [
      [
        { slug: 'plenova', print: 1, rotate: 0.5 },
        { slug: 'plenova', rotate: -0.8 },
      ],
      [
        { slug: 'pizzaloca', rotate: 0.9 },
        { slug: 'pizzaloca', print: 1, rotate: -0.4 },
      ],
    ],
  },
];

// The opening is two compositions, chosen by the screen's shape: `wide` for a landscape screen and
// `tall` for a portrait one (OPENING_FIT in canvas.ts sets the scale). Neither is placed by hand
// for each screen size. Everything near the screen's edge is placed from that edge, so it peeks
// in by the same amount on every screen, and the script at the top of <main> in index.astro works
// the places out before the first paint.
//
// An `Edge` places a thing from the screen's edge on one axis. Its distance from the name is
// `half - inset`, where `half` is half the screen in sheet rem at the opening scale, held between
// `nearest` (so on a small screen it gets cut by the edge instead of running into the text) and
// `far`. `side` says which edge: -1 is left or top, 1 is right or bottom. A plain number stays that
// far from the name on every screen.
//
// The wide insets are the places above, measured on the 1920px laptop they were composed for
// (72rem either side of the name, 36rem above and below), and `far` is the place itself. So that
// laptop and anything bigger look exactly as before, and smaller or shorter screens pull the
// pinwheel in towards their edges. The tall one is its own pinwheel: the ID card up and left with
// its strap looped off the top, the mug up and right, the player rising from the bottom with its
// stray disc pointing at the name, the Branding prints peeking in on the upper right and the UI/UX
// prints on the lower left.

export interface Edge {
  side: -1 | 1;
  inset: number;
  nearest: number;
  far?: number;
}
type Axis = number | Edge;

export interface Composition {
  /** Each 3D object's middle, from the name's middle. */
  idCard: { x: Axis; y: Axis };
  coffeeMug: { x: Axis; y: Axis };
  musicPlayer: { x: Axis; y: Axis };
  figmaBadge: { x: Axis; y: Axis };
  /** The résumé's top-left corner, from the name's middle, and its turn in degrees. */
  resume: { x: Axis; y: Axis; rotate: number };
  /** The edge each section's rows line up on (CANVAS_AREAS), from the name's middle. The whole section moves with it. */
  product: Edge;
  brand: Edge;
}

const from = (place: number, start: number) => Math.abs(place - start);

export const OPENING_LAYOUT: { wide: Composition; tall: Composition } = {
  wide: {
    idCard: { x: ID_CARD_PLACE.x - CANVAS_START.x, y: { side: -1, inset: -1, nearest: 20, far: from(ID_CARD_PLACE.y, CANVAS_START.y) } },
    coffeeMug: {
      x: { side: -1, inset: 0, nearest: 30, far: from(COFFEE_MUG_PLACE.x, CANVAS_START.x) },
      y: { side: -1, inset: 1.5, nearest: 15, far: from(COFFEE_MUG_PLACE.y, CANVAS_START.y) },
    },
    musicPlayer: {
      x: { side: 1, inset: 14, nearest: 20, far: from(MUSIC_PLAYER_PLACE.x, CANVAS_START.x) },
      y: { side: 1, inset: -1, nearest: 22, far: from(MUSIC_PLAYER_PLACE.y, CANVAS_START.y) },
    },
    figmaBadge: { x: FIGMA_BADGE_PLACE.x - CANVAS_START.x, y: FIGMA_BADGE_PLACE.y - CANVAS_START.y },
    resume: {
      x: RESUME_PLACE.x - CANVAS_START.x,
      y: { side: 1, inset: 14, nearest: 12, far: from(RESUME_PLACE.y, CANVAS_START.y) },
      rotate: RESUME_PLACE.rotate,
    },
    product: { side: -1, inset: 4, nearest: 27, far: from(CANVAS_AREAS[0].edge, CANVAS_START.x) },
    brand: { side: 1, inset: 6, nearest: 27, far: from(CANVAS_AREAS[1].edge, CANVAS_START.x) },
  },
  tall: {
    idCard: { x: -7, y: { side: -1, inset: 14, nearest: 26 } },
    coffeeMug: { x: 13, y: { side: -1, inset: 15, nearest: 26 } },
    musicPlayer: { x: 7, y: { side: 1, inset: 1.5, nearest: 30 } },
    // The badge sits under the mug, right of the name, and the résumé rises from the bottom left
    // of the player, cut by the screen's left side.
    figmaBadge: { x: 12, y: { side: -1, inset: 28, nearest: 13 } },
    resume: { x: { side: -1, inset: -3, nearest: 16 }, y: { side: 1, inset: 22, nearest: 12 }, rotate: -3 },
    // The nearest row on each side peeks in 3rem. The other row starts 3rem past the screen's side.
    product: { side: -1, inset: 3, nearest: 14.5 },
    brand: { side: 1, inset: 3, nearest: 14.5 },
  },
};
