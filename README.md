# Eklavya Nathani, portfolio

The portfolio of Eklavya Nathani, a UI/UX designer. The whole site is a sheet of yellow-tinted notebook paper, and it has two views:

- **Interactive view** opens first on desktop. It is one bounded sheet torn from a spiral notebook, with the works, notes, hackathon tickets and a vinyl player laid out on it. In this first pass the sheet is static. Pan, zoom, dragging, sound and the name animation come next.
- **Simple view** opens first on phones. It is a plain list: name, about, contact, then every project as a card. Projects with a case study open their own page.

A torn paper tab at the bottom of the screen switches between the views. `?view=simple` in the URL opens simple view directly, and the last choice is remembered.

The plan and settled decisions are in `CLAUDE.md`. Ideas and open questions are in `idea-board.md`. Design rules are in `DESIGN.md`. What goes on the site and in what order comes from `portfolio-site-guide.md`.

## Running it

Requires Node 22.23.4 or newer.

```sh
npm install
npm run dev       # local server at http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
npm run check     # type-check .astro and .ts files
```

## Deploying

Every push to `main` runs `.github/workflows/deploy.yml`, which builds the site and publishes it to GitHub Pages. In the repo settings, set Pages > Source to "GitHub Actions", then add the custom domain there.

## Folder structure

```
.
├── .github/workflows/deploy.yml   Build and publish to GitHub Pages
├── astro.config.mjs               Astro config (MDX integration)
├── tsconfig.json                  Strict TypeScript
├── CLAUDE.md                      Settled decisions and the stack
├── DESIGN.md                      Design rules: colour, type, motion, accessibility, copy
├── idea-board.md                  Ideas, reference findings, open questions
├── portfolio-site-guide.md        Content structure and order
├── public/
│   ├── Eklavya-Nathani-Resume.pdf The résumé download
│   ├── favicon.svg
│   └── textures/paper.webp        Tileable paper texture
├── scratch/                       Mockups from earlier rounds, kept for reference
└── src/
    ├── assets/projects/           Project images, optimised at build time
    ├── components/
    │   ├── case-study/Decision.astro   One design decision with a margin note
    │   ├── ContactLine.astro      Email, résumé and LinkedIn
    │   ├── InteractiveView.astro  The paper sheet and everything on it
    │   ├── ProjectCard.astro      One card in simple view
    │   ├── SimpleView.astro       The plain list view
    │   └── Switcher.astro         The torn tab that switches views
    ├── content.config.ts          The projects collection and its fields
    ├── content/projects/          One file per project
    ├── data/site.ts               Name, email, awards, links, credits
    ├── layouts/
    │   ├── Base.astro             The HTML shell, and the script that picks the view
    │   └── CaseStudy.astro        The shared case study layout
    ├── pages/
    │   ├── index.astro            Home: both views and the tab
    │   └── work/[slug].astro      One page per case study
    └── styles/
        ├── base.css               Fonts, paper, ruled lines, focus, reduced motion
        └── tokens.css             Colours, fonts and the ruled grid
```

`research/` and `Information/` hold research notes, screenshots and the source résumé. They stay out of git.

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

From `portfolio-site-guide.md`:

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

- Paper texture: [Paper001](https://ambientcg.com/view?id=Paper001) from ambientCG, CC0.
- Fonts: [Shantell Sans](https://fonts.google.com/specimen/Shantell+Sans) and [Atkinson Hyperlegible Next](https://fonts.google.com/specimen/Atkinson+Hyperlegible+Next), both under the SIL Open Font License.
