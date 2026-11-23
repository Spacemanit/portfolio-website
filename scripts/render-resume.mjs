// Runs before every build and dev start. It draws each page of the résumé PDF in public/ as a
// PNG in src/assets/resume/, so swapping the PDF and pushing is the whole update: the paper on the
// desk and the reading view both come from these pictures. Doing it in the browser with pdf.js
// would cost every visitor about 400 KB of script, so it's done here once.
//
// The pictures are generated, so they're git-ignored. Nothing is redrawn if they're newer than
// the PDF.
import { mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';
import { createCanvas } from '@napi-rs/canvas';
import { getDocument } from 'pdfjs-dist/legacy/build/pdf.mjs';

const root = new URL('..', import.meta.url).pathname;
const pdfPath = join(root, 'public/Eklavya-Nathani-Resume.pdf');
const outDir = join(root, 'src/assets/resume');
// Wide enough for the reading view at 2x (--viewer-width is 64rem, the page shows narrower).
const PAGE_WIDTH_PX = 2400;

const pdfTime = statSync(pdfPath).mtimeMs;
mkdirSync(outDir, { recursive: true });
const existing = readdirSync(outDir).filter((f) => /^page-\d+\.png$/.test(f));
if (existing.length && existing.every((f) => statSync(join(outDir, f)).mtimeMs > pdfTime)) process.exit(0);

const pdf = await getDocument({ data: new Uint8Array(readFileSync(pdfPath)), isEvalSupported: false }).promise;
for (const f of existing) rmSync(join(outDir, f));
for (let n = 1; n <= pdf.numPages; n++) {
  const page = await pdf.getPage(n);
  const base = page.getViewport({ scale: 1 });
  const viewport = page.getViewport({ scale: PAGE_WIDTH_PX / base.width });
  const canvas = createCanvas(Math.round(viewport.width), Math.round(viewport.height));
  const ctx = canvas.getContext('2d');
  // A PDF page has no background of its own. White here, and the site tints it to --paper-slip.
  ctx.fillStyle = 'white';
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  await page.render({ canvasContext: ctx, canvas, viewport }).promise;
  writeFileSync(join(outDir, `page-${n}.png`), canvas.toBuffer('image/png'));
}
console.log(`render-resume: drew ${pdf.numPages} page${pdf.numPages === 1 ? '' : 's'} of the résumé`);
