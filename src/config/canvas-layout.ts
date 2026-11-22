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

// Phones (PHONE_VIEW in canvas.ts) see 40rem across, so 20rem either side of the name, and
// between about 71rem (an iPhone SE) and 87rem (recent phones) top to bottom. Their opening is
// its own pinwheel: the ID card up and left with its strap looped off the top, the mug up and
// right, the player rising from the bottom with its stray disc pointing at the name, the Branding
// prints peeking in on the upper right and the UI/UX prints on the lower left. The objects are
// placed from the screen's top or bottom edge at load, but never closer to the name than
// `nearest`, so on a short phone they get cut by the edge instead of running into the text.

/** The objects on a phone, in rem from the name's middle. The y comes from the screen's edge. */
export const PHONE_PLACES = {
  // y = min(nearest, -half + fromTop), where half is half the visible height in sheet rem.
  idCard: { x: -7, fromTop: 14, nearest: -26 },
  coffeeMug: { x: 13, fromTop: 15, nearest: -26 },
  // y = max(nearest, half - fromBottom).
  musicPlayer: { x: 7, fromBottom: 1.5, nearest: 30 },
};

/**
 * The work on a phone. Only the x changes. The row nearest the screen's side peeks in 3rem (its
 * edge 17rem from the name, with the screen's side at 20), and the other row starts 2rem past the side.
 */
export const PHONE_AREAS: AreaPlace[] = CANVAS_AREAS.map((area) =>
  area.side === 'left'
    ? { ...area, edge: CANVAS_START.x - 17, shift: [6, 0] }
    : { ...area, edge: CANVAS_START.x + 17, shift: [0, 6] },
);
