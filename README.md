# Eklavya Nathani, portfolio

The portfolio of Eklavya Nathani, a UI/UX designer. The whole site is printed on flecked recycled paper with a very slight yellow tint, and it has two views:

- **Interactive view** opens first on desktop and tablets. It is one bounded sheet torn from a spiral notebook, with the works, an about and contact area, the résumé and a vinyl player laid out on it. The sheet shows at 85% of its size and visitors pan it. Only touch screens can pinch it larger, up to 150%. Panning lives in `src/scripts/canvas.ts` and is wired up on the test page so far. Dragging, sound and the opening pen animation come next.
- **Simple view** opens first on phones. It is a plain list: name, about, contact, then every project as a card. Projects with a case study open their own page.

A small switcher at the bottom of the screen moves between the views. `?view=simple` in the URL opens simple view directly, and the last choice is remembered.

Settled decisions, the stack and the working rules are in `CLAUDE.md`. Planning notes (the idea board, the content guide and the design rules) are kept locally and aren't part of this repo.

## Running it

Requires Node 22.23.4 or newer.

```sh
npm install
npm run dev       # local server at http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
npm run check     # type-check .astro and .ts files
```

## Branches and deploying

- `dev` is where all work goes. Push here.
- `prod` is the live site. Nobody pushes to it directly. It only moves when `dev` is merged into it through a pull request.

Every change to `prod` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to GitHub Pages. In the repo settings, set Pages > Source to "GitHub Actions" and add the custom domain there. Under Settings > Environments > github-pages, make sure `prod` is allowed to deploy.

## Folder structure

```
.
├── .github/workflows/deploy.yml   Build and publish to GitHub Pages
├── astro.config.mjs               Astro config (MDX integration)
├── tsconfig.json                  Strict TypeScript
├── CLAUDE.md                      Settled decisions, the stack and the working rules
├── public/
│   ├── Eklavya-Nathani-Resume.pdf The résumé download
│   ├── favicon.svg
│   └── textures/                  Paper textures: recycled board (the live one), fine, mottled,
│                                  cold-press, and brown spots for the test page
└── src/
    ├── assets/projects/           Project images, optimised at build time
    ├── components/
    │   ├── case-study/Decision.astro   One design decision with a margin note
    │   ├── ContactLine.astro      Email, résumé and LinkedIn
    │   ├── InteractiveView.astro  The paper sheet and everything on it
    │   ├── ProjectCard.astro      One card in simple view
    │   ├── SimpleView.astro       The plain list view
    │   └── Switcher.astro         The switcher between the two views
    ├── config/canvas.ts           Canvas behaviour: the 85% scale, the touch zoom limit, pan steps
    ├── content.config.ts          The projects collection and its fields
    ├── content/projects/          One file per project
    ├── data/
    │   ├── site.ts                Name, email, awards, links, credits
    │   ├── test-fonts.json        Fonts for the test page, with their real weights and italics
    │   └── test-papers.json       Paper colours and textures for the test page
    ├── scripts/canvas.ts          Panning for the sheet, plus pinch zoom on touch screens
    ├── layouts/
    │   ├── Base.astro             The HTML shell, and the script that picks the view
    │   └── CaseStudy.astro        The shared case study layout
    ├── pages/
    │   ├── index.astro            Home: both views and the tab
    │   ├── test.astro             Canvas test page for tuning fonts, paper and ink. It ships with the site
    │   └── work/[slug].astro      One page per case study
    └── styles/
        ├── base.css               Fonts, paper, focus, reduced motion
        └── tokens.css             Colours, fonts, type sizes and spacing
```

Planning notes, research, screenshots, scratch mockups and the source résumé stay on the local machine. `.gitignore` keeps them out of the repo.

## Adding a project

1. Put the image in `src/assets/projects/`.
2. Add a file to `src/content/projects/`, named with the URL you want (for example `my-project.md`):

   ```yaml
   ---
   title: My project
   type: product          # product or brand
   role: Designer
   line: One line on the problem or result.
   years: '2026'
   order: 10              # position in the list, lowest first
   size: standard         # feature, standard or small
   cover: ../../assets/projects/my-project.webp
   coverAlt: What the image shows
   ---
   ```

3. Add the project to the `works` list in `src/components/InteractiveView.astro` with its place on the sheet.

## Writing a case study

Set `caseStudy: true`, use `.mdx` instead of `.md`, and write the text under the front matter. The page appears at `/work/<file name>/`. Start with the result, then the process. Each design decision goes in a `Decision`:

```mdx
import Decision from '../../components/case-study/Decision.astro';

## Result

What happened, in a few lines.

<Decision title="Filters moved above the results" focus="0.3 0.25 2" note="seen first now">
  Why, and the option you rejected.
</Decision>
```

`focus` is the point of the screenshot to zoom into, from 0 to 1 across and down, then how far to zoom. `note` is the handwritten margin note.

## Before every publish

- No placeholder text and no lorem ipsum.
- Every link works.
- The same email everywhere.
- Alt text on every image.
- The current year is right.
- Anything Eklavya didn't make is credited.

This lists every placeholder and lorem ipsum left in the source:

```sh
grep -rnE "\[[a-zA-Z][^]]*\]|lorem" src/content src/data src/components
```

## Credits

- Paper textures: [Paper002](https://ambientcg.com/view?id=Paper002) (recycled board, used on the site), [Paper001](https://ambientcg.com/view?id=Paper001) and [Paper006](https://ambientcg.com/view?id=Paper006) from ambientCG, CC0.
- Fonts: EB Garamond and DM Sans under the SIL Open Font License, and Homemade Apple under the Apache License 2.0. All are self-hosted through Fontsource.
