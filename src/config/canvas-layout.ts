// Where everything sits on the canvas sheet. All numbers are in rem, measured from the sheet's
// top-left corner, so the layout keeps its shape at every screen size and follows the browser
// font size. The sheet itself is --sheet-width by --sheet-height in tokens.css (180rem by 110rem),
// and the name block sits in its middle.
//
// The words for each section are in src/data/site.ts. The works come from the projects collection.

export interface WorkPlace {
  /** The project's file name in src/content/projects. */
  slug: string;
  /** Top-left corner of the card. */
  x: number;
  y: number;
  /** Width of the image. Its height follows the image's own shape. */
  width: number;
  /** How the card lies on the paper when nobody has moved it, in degrees. */
  rotate: number;
  /** Width over height of the grey stand-in, used only until the real image arrives. */
  ratio: number;
}

export interface AreaPlace {
  id: 'product' | 'brand';
  /** Where the middle of the heading's top edge sits. */
  heading: { x: number; y: number };
  works: WorkPlace[];
}

// UI/UX on the left of the name, branding on the right. The cards lie loosely rather than on a
// grid, at slightly different angles, the way prints left on a desk do. The space under the
// branding cards is kept free for Morpheus and OSCA later.
export const CANVAS_AREAS: AreaPlace[] = [
  {
    id: 'product',
    heading: { x: 37, y: 16 },
    works: [
      { slug: 'udemy-redesign', x: 9, y: 29, width: 31, rotate: -1.5, ratio: 16 / 10 },
      { slug: 'lume', x: 45, y: 26, width: 19, rotate: 2, ratio: 4 / 5 },
      { slug: 'wivme', x: 12, y: 52, width: 24, rotate: 1.25, ratio: 4 / 3 },
      { slug: 'music-player', x: 42, y: 63, width: 20, rotate: -2.5, ratio: 1 },
    ],
  },
  {
    id: 'brand',
    heading: { x: 143, y: 16 },
    works: [
      { slug: 'plenova', x: 116, y: 31, width: 28, rotate: -1, ratio: 4 / 3 },
      { slug: 'pizzaloca', x: 150, y: 51, width: 20, rotate: 2.5, ratio: 1 },
    ],
  },
];
