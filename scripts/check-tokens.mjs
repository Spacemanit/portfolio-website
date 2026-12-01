// Part of `npm run check`. Fails when:
//  - the theme colour in src/config/theme.ts doesn't match --paper in tokens.css, or
//  - a hex colour shows up in a component or page instead of coming from tokens.css.
// The /test page is left out, because it is a tuning tool with colours of its own.
import { readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';

const root = new URL('..', import.meta.url).pathname;
const problems = [];

const tokens = readFileSync(join(root, 'src/styles/tokens.css'), 'utf8');
const site = readFileSync(join(root, 'src/config/theme.ts'), 'utf8');
const paper = /--paper:\s*(#[0-9a-f]{3,8})/i.exec(tokens)?.[1];
const theme = /THEME_COLOR\s*=\s*'(#[0-9a-f]{3,8})'/i.exec(site)?.[1];
if (!paper || !theme) problems.push('Could not read --paper from tokens.css or THEME_COLOR from config/theme.ts.');
else if (paper.toLowerCase() !== theme.toLowerCase()) problems.push(`THEME_COLOR ${theme} doesn't match --paper ${paper}.`);

const skip = new Set(['src/styles/tokens.css', 'src/pages/test/index.astro', 'src/config/theme.ts']);
const walk = (dir) =>
  readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    return statSync(path).isDirectory() ? walk(path) : [path];
  });

for (const file of walk(join(root, 'src'))) {
  const rel = relative(root, file);
  if (skip.has(rel) || !/\.(astro|css)$/.test(rel)) continue;
  readFileSync(file, 'utf8')
    .split('\n')
    .forEach((line, i) => {
      if (/#[0-9a-f]{6}\b|#[0-9a-f]{3}\b(?![\w-])/i.test(line.replace(/&#\d+;|href="#[^"]*"/g, ''))) problems.push(`${rel}:${i + 1} has a raw colour. Put it in tokens.css.`);
    });
}

if (problems.length) {
  console.error(problems.join('\n'));
  process.exit(1);
}
console.log('Tokens check passed.');
