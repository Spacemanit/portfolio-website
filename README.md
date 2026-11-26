# Eklavya Nathani, portfolio

The portfolio of Eklavya Nathani, a UI/UX designer. It has two views, each on its own page:

- **Interactive view** (`/`) opens first on desktop and tablets. It is one bounded sheet of flecked paper with a slight yellow tint. Visitors pan around it, and touch screens can pinch it up to 150%. The name, the role line and a short text sit in the middle. UI/UX work lies to the left and branding work to the right. Visitors can drag any print around. Case studies open their own page, and the other works open full screen on the canvas. Either way the clicked print grows into the page. The résumé, the music player, the mug and a Figma badge lie on the desk too. The about area comes next.
- **Simple view** (`/simple`) opens first on phones. It is a plain page in flat paper colour: the name, about, contact, then every project as a card. Projects with a case study link to their own page at `/work/<project>/`.

A small link in the bottom corner switches views, and the site remembers the choice. For now `CANVAS_ONLY` in `src/config/site.ts` keeps every visitor on the canvas, phones included, and hides the canvas link. `/?view=interactive` opens the canvas on any device.

`CLAUDE.md` has the working rules. The design rules, the plan and the idea board are kept locally and aren't part of this repo.

## Running it

Requires Node 22.23.4 or newer.

```sh
npm install
npm run dev       # local server at http://localhost:4321
npm run build     # static site in dist/
npm run preview   # serve dist/ locally
npm run check     # token check, then type-check .astro and .ts files
```

`npm run check` fails if a component has a raw hex colour or if the theme colour in `src/config/site.ts` doesn't match `--paper` in `tokens.css`.

## Branches and deploying

- `dev` is where all work goes. Push here.
- `prod` is the live site. Nobody pushes to it directly. It only moves when `dev` is merged into it through a pull request.

`.github/workflows/check.yml` runs the check and the build on every push to `dev` and on pull requests.

Cloudflare Workers hosts the site. Cloudflare watches the GitHub repo and builds every push with `npm run build`, then uploads `dist/` as static files. `wrangler.jsonc` tells it where the files are, and `.node-version` sets the Node version for the build. In the Worker's settings, under Build > Branch control, the production branch is `prod`. A push to `prod` goes live with `npx wrangler deploy`. A push to `dev` gets its own preview address from `npx wrangler versions upload`. The custom domain goes under the Worker's Domains & Routes.

## Folder structure

```
.
├── .github/workflows/
│   └── check.yml                  Check and build on pushes to dev and on pull requests
├── .node-version                  The Node version Cloudflare builds with
├── wrangler.jsonc                 Cloudflare config: serve dist/ as static files
├── astro.config.mjs               Astro config, MDX and the fonts API
├── postcss.config.mjs             Shares the @custom-media breakpoints in tokens.css
├── scripts/check-tokens.mjs       The token check in npm run check
├── public/
│   ├── Eklavya-Nathani-Resume.pdf The résumé download
│   ├── favicon.svg
│   └── textures/                  Paper textures the /test page compares
└── src/
    ├── assets/
    │   ├── projects/              Project images, one folder per project, optimised at build time
    │   ├── resume/                The résumé's pages as SVGs, made from the PDF
    │   └── textures/              The canvas paper tile
    ├── components/
    │   ├── canvas/                WorkArea, WorkCard, WorkViewer (the full-screen view), ResumeSheet, ResumeView
    │   ├── shared/                RoleText (the "UI/UX Designer" line), Switcher, WorkHead (the top of an opened work)
    │   └── simple/                Intro, ContactLine, ProjectList, ProjectCard
    ├── config/
    │   ├── canvas.ts              Canvas behaviour: the 80% scale, the touch zoom limit, momentum, card lift and springs
    │   ├── canvas-layout.ts       The rules for where the work sections and prints sit
    │   └── site.ts                The phone threshold, CANVAS_ONLY and the theme colour
    ├── content.config.ts          The projects collection and its fields
    ├── content/projects/          One file per project. Case studies are .mdx
    ├── data/
    │   ├── site.ts                Name, role, email, links, work area headings, credits
    │   ├── test-fonts.json        Fonts for the /test page
    │   └── test-papers.json       Paper colours and textures for the /test page
    ├── layouts/
    │   ├── Base.astro             The HTML shell, and the script that picks the view
    │   └── CaseStudy.astro        A plain reading page for case studies, until the new layout
    ├── pages/
    │   ├── index.astro            The canvas
    │   ├── simple.astro           Simple view
    │   ├── test.astro             The tuning page for fonts, paper and ink. It ships with the site
    │   ├── test/desk.astro        Tuning page for the résumé and the Figma badge
    │   └── work/[slug].astro      One page per case study
    ├── scripts/
    │   ├── interactive/           canvas.ts (panning, keys, pinch), cards.ts (drag and drop),
    │   │                          spring.ts, viewer.ts (the full-screen view)
    │   └── shared/                tokens.ts (read tokens in scripts), view.ts (remember the view)
    └── styles/
        ├── global.css             The cascade layer order, and the page turn between views
        ├── tokens.css             Every colour, font, size, space and duration
        ├── reset.css
        ├── base.css               Element defaults, focus, reduced motion, high contrast
        └── utilities.css          visually-hidden
```

## Adding a project

1. Put the images in a folder named after the project in `src/assets/projects/`, as webp.
2. Add a file to `src/content/projects/`, named with the URL you want (for example `my-project.md`):

   ```yaml
   ---
   title: My project
   type: product          # product or brand
   role: Designer
   line: One line on the problem or result.
   covers: App design, Prototyping   # under the title on the canvas
   years: '2026'
   order: 10              # position in the list, lowest first
   size: standard         # feature, standard or small
   cover: ../../assets/projects/my-project/cover.webp
   coverAlt: What the image shows
   prints:                # optional: more prints beside the cover on the canvas
     - src: ../../assets/projects/my-project/logo.webp
       alt: What it shows
   full:                  # optional: the designs a non-case-study work shows full screen
     - src: ../../assets/projects/my-project/screen-1.webp
       alt: What it shows
   ---
   ```

3. To put it on the canvas, add it to a row in `src/config/canvas-layout.ts`. Its position and width are worked out from the image. A second print is `{ slug: 'my-project', print: 1 }`.

## Updating the résumé

The page on the desk and in the reading view is an SVG made from the PDF, so it stays sharp at any zoom. After replacing `public/Eklavya-Nathani-Resume.pdf`, remake the SVG (one file per page) and commit it with the PDF:

```sh
pdftocairo -svg -f 1 -l 1 public/Eklavya-Nathani-Resume.pdf src/assets/resume/page-1.svg
perl -pi -e 's/(\d+\.\d{2})\d+/$1/g' src/assets/resume/page-1.svg
```

`pdftocairo` comes with poppler. The second line rounds the coordinates to two decimals, which cuts about a quarter of the file.

## Writing a case study

Set `caseStudy: true`, use `.mdx` instead of `.md`, and write the text under the front matter with `##` headings. The page appears at `/work/<file name>/`. It starts with the same top as the full-screen view on the canvas: Close, the title, the covers line, then the cover. The layout for the text is being redesigned, so for now the text is plain reading text.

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

- Paper textures from ambientCG, CC0: [Paper002](https://ambientcg.com/view?id=Paper002) (recycled board, on the canvas), and [Paper001](https://ambientcg.com/view?id=Paper001) (fine) and [Paper006](https://ambientcg.com/view?id=Paper006) (mottled) on `/test`.
- Ground textures on `/test/overhaul` from ambientCG, CC0: [Wood049](https://ambientcg.com/view?id=Wood049) (oak), [Wood027](https://ambientcg.com/view?id=Wood027) (walnut) and [Fabric036](https://ambientcg.com/view?id=Fabric036) (bookcloth).
- Fonts: EB Garamond and DM Sans under the SIL Open Font License, and Homemade Apple under the Apache License 2.0. Astro's fonts API downloads them from Fontsource and serves them from the site.
