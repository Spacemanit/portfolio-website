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
// straddle the name, one above its middle and one below, so when the page opens on the name,
// prints show half cut off at the left and right edges of the screen and there is clearly more
// to find. On a 1280 to 1440 laptop those are the inner prints, and on wider screens the outer ones.
//
// The words for each section are in src/data/site.ts. The works come from the projects collection.

/** The middle of the name block, where the canvas opens. */
export const CANVAS_START = { x: 120, y: 60 };

/** Every print on the canvas is this tall. */
export const PRINT_HEIGHT = 14;
/** The gap between prints in a row. */
export const PRINT_GAP = 4;
/** From the top of one row of prints to the top of the next, so there's room for the captions. */
export const ROW_PITCH = 24;
/** From the top of a section's heading to the top of its first row. */
export const HEADING_TO_ROW = 10;
/** From the name to the edge of each section that faces it. */
const SECTION_GAP = 48;
/** The heading's top, chosen so the section's two rows sit evenly above and below the name. */
const SECTION_TOP = CANVAS_START.y - (ROW_PITCH + PRINT_HEIGHT) / 2 - HEADING_TO_ROW;

/**
 * Where the club ID card's middle lies when the page opens: in the gap below the name, a little
 * right of centre, with its strap looped off to the left. It can be moved anywhere on the sheet.
 */
export const ID_CARD_PLACE = { x: CANVAS_START.x + 8, y: 98 };

/**
 * Where the music player's middle lies: right of the ID card, below the intro, with its discs fanned
 * out towards the Branding prints and one dropped by the card. It stays put. The discs can be
 * thrown anywhere on the sheet.
 */
export const MUSIC_PLAYER_PLACE = { x: CANVAS_START.x + 26, y: 88 };

/**
 * Where the coffee mug stands: left of the ID card's strap. The player's discs fan out further
 * right than the mug reaches left, so it stands a little further out than the player, which
 * keeps the whole group centred under the name. It never moves.
 */
export const COFFEE_MUG_PLACE = { x: CANVAS_START.x - 28, y: 90 };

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
  /** The x of that edge. */
  edge: number;
  /** The top of the heading. */
  top: number;
  rows: PrintPlace[][];
}

export const CANVAS_AREAS: AreaPlace[] = [
  {
    id: 'product',
    side: 'left',
    edge: CANVAS_START.x - SECTION_GAP,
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
    edge: CANVAS_START.x + SECTION_GAP,
    top: SECTION_TOP,
    rows: [
      [
        { slug: 'plenova', rotate: -0.8 },
        { slug: 'plenova', print: 1, rotate: 0.5 },
      ],
      [
        { slug: 'pizzaloca', rotate: 0.9 },
        { slug: 'pizzaloca', print: 1, rotate: -0.4 },
      ],
    ],
  },
];
