# Portfolio website

This is the portfolio of Eklavya Nathani, a UI/UX designer. The site has two modes, simple view and interactive view. The theme is paper.

## Top priority: it must not look AI-made

Eklavya designs this site by hand. If it reads as an AI-generated website, it fails as a designer's portfolio. This rule outranks every other style choice in this file, and it applies to every colour, font, layout and copy decision.

- The site already has two of the three parts of the most common AI look: yellowish paper and a serif name (Libre Baskerville italic). Never add the third part, a terracotta, clay, brick, rust or burnt-orange accent, anywhere on the site. That includes hover states, links, highlights and illustrations.
- There is no accent pen and no highlighter. Eklavya dropped both because they risk the same look. Check any new colour against this section before proposing it.
- Avoid the other generated defaults too: tracked all-caps eyebrow labels, middle-dot separators, "Word — fragment" labels, monospace data labels, arrows after link text, identical rounded cards with one soft grey shadow, gradient washes, a near-black page with one acid accent, and broadsheet hairline-rule layouts.
- Before proposing or building any visual change, check it against this list. If a choice is one you would make for any portfolio rather than for this paper notebook, change it and say why.

## How to work here

- Before making anything, run /grilling (through the Skill tool) to settle the details with Eklavya first.
- Always use /design-guidelines and /frontend-design:frontend-design when building or reviewing UI.
- Follow `notes/DESIGN.md` for colour, type, motion, interaction, accessibility and copy rules. `README.md` describes the folder structure.
- Keep `notes/DESIGN.md` current. When Eklavya settles a design decision, such as a value picked in a tuning session, a font, a colour or a motion rule, write it into `notes/DESIGN.md` in the same session and update `src/styles/tokens.css` to match. Replace the old rule instead of adding a second one beside it.
- Never hardcode design values in components. Colours, fonts, type sizes, spacing, radii, shadows and durations live in `src/styles/tokens.css`, and components only use its variables. Behaviour numbers such as the canvas scale live in `src/config/`.
- Build everything responsive. Use `rem` for sizes so the site follows the browser font size, `clamp()` for headings and margins that grow with the screen, and container queries for components. Use `px` only for hairlines such as the ruled line thickness.
- Read `notes/portfolio-site-guide.md` in full whenever planning the structure of the website. It sets what goes on the site and how content is ordered. Its card and labelling rules come from research on traditional portfolios, so they apply to simple view, not the interactive canvas.
- Build nothing unless asked. Ideas go on the idea board, not into mockups.
- Do not take Eklavya's words too literally. Understand the feel, then improvise from it.
- Before writing any copy or prose, invoke the unslop skill.
- Ideas go in `notes/idea-board.md`. The implementation plan for the code is `notes/PLAN.md`. When rewriting either, replace old text and format, because they collect repeated material.
- Eklavya writes the case studies. Use placeholders and never invent project content, numbers or wins.
- Do not add Claude or Anthropic attribution anywhere, including commits and PRs.

## Git and GitHub

- There are two branches. `dev` is where all work goes. `prod` is the live site that GitHub Pages serves.
- Never commit to `prod` and never push to it. Always push to `dev`. Changes reach `prod` only when Eklavya merges `dev` into it through a pull request.
- Commit at human intervals: one commit per meaningful change, such as a feature, a fix or a content update. Not one giant commit at the end, and not one commit per file save.
- Write commit messages the way a person would. A short subject in sentence case and the imperative, such as "Add pan and zoom to the canvas", plus a body only when the reason isn't obvious. No prefixes like "feat:", no emoji, and no AI attribution or Co-Authored-By lines.
- Only the website build and `CLAUDE.md` go to GitHub. `README.md` stays too, because it documents the build. The `notes/` folder (idea board, plan, design rules and site guide), `scratch/`, `research/`, `Information/` and `.claude/` are in `.gitignore` and stay local. Add anything new that isn't part of the build to `.gitignore` as well.
- Write code comments like a person explaining why something is done, in plain sentences. Skip comments that only restate the code.
- Stage files by explicit path, never `git add -A` or `git add .`, so local-only files can't slip in.

## Decisions

Settled in the grilling on 2026-11-18 and updated in the build review the same day.

### Launch
- Both views ship together at launch.
- Each view is its own page. `/` is the interactive canvas and `/simple` is simple view. Case studies stay at `/work/<project>/`.
- Desktop and tablets open the canvas. Phones go to `/simple`. A phone is a device whose screen's short side is under 600 CSS pixels, so tablets in portrait and phones held sideways are sorted correctly. The switcher shows on every device, so phones can open the canvas too. Only `/` redirects, and `/?view=interactive` overrides the width check.
- The `/test` tuning page is gone. `/` is now the canvas with the picked values from `src/styles/tokens.css`, and no controls. The simple view components and the switcher are still in `src/components/` but no page uses them yet.

### Look and feel
- Paper everywhere, including case study pages. The paper is a very slight yellow (`#fefbef`) with the recycled board texture (flecked, ambientCG Paper002), picked on the old `/test` page. No ruled lines and no red margin line. Section headings are a deep blue (`#26418f`).
- Paper is pre-rendered tileable images (fibres, tint). The ruled lines are drawn in code.
- The graphite effect is scrapped, because it didn't look like graphite. Pencil is gone from the site: no pencil doodles, pencil circle or pencil strokes. Paragraphs, case study body copy, project descriptions, buttons and labels stay plain and readable.
- Ink is used for the name, the role line, the short intro (kept light) and handwritten annotations on case studies. Don't overuse it: no ink on paragraphs, the about text or case study copy.
- Picked-up elements grow and get a slight shadow. Any other border, glow or lighting use is open, so ask.
- The earlier dark and light mode, no-shadow and less-pixelated-type direction is dropped.
- Fonts, picked on the old `/test` page on 2026-11-18: EB Garamond italic for the name, Homemade Apple for the role line, EB Garamond for everything a visitor reads (the intro, paragraphs, case study copy), and DM Sans for buttons and labels. The name and role line are soft grey (`#5c5c5c`), reading text near-black, and section headings deep blue (`#26418f`). The face for section headings is open.
- Buttons, links and labels are always in DM Sans, never the handwriting face, so they stay readable.
- Work cards are not cream. Their colours are open.
- The paper tile is ambientCG Paper001 (CC0), tinted. Eklavya may replace it by hand.

### Projects
- Every project is a card. Only the projects with a case study open: Lume, Udemy redesign and Plenova.
- Morpheus, Wivme and Pizzaloca are cards that don't open, and more projects will be added. The earlier short sheet for Morpheus and Wivme is dropped.

### Interactive view
- One bounded sheet, like a page torn from a spiral notebook, about two screens wide and two tall at most. Smaller is fine, and the final size comes from a test build. The torn edge and holes show on a black background when the visitor pans to the edge. Pan works in every direction.
- The sheet opens at 85% of its natural size (`CANVAS_SCALE` in `src/config/canvas.ts`). With a mouse or trackpad it never zooms and the visitor only pans; Ctrl + scroll and Ctrl + plus are left to the browser, so browser zoom still works. On touch screens two fingers can pinch it up to 150% (`CANVAS_TOUCH_MAX_SCALE`) and back to 85%, because phones and tablets have no other way to make the canvas text bigger.
- The view opens centred on the name, "UI/UX Designer" and a short text. The name is already on the page. On load a pen writes "UI/UX Designer" stroke by stroke, then rests on the last "r" and leaves an ink blot that soaks into the paper. There is no garbled voice and no letter shake or bounce.
- Under the name, links move the view to clearly divided areas of the sheet: work, about and contact, and résumé, as on Himanshu's site. The layout is symmetrical.
- The works are the largest and most visible objects. Each has plain text below it: title, type and role. How the works look is open, with a proposal on the idea board.
- Every work uses the same hover. The pencil circle is scrapped, and what replaces it is open.
- Contact lives in an about area with links, laid out like Rezwanul's. Eklavya's CodeChef club ID card sits there, with a shiny laminated plastic look. The résumé is a folded sheet that downloads, and the sound toggle is always visible.
- The music player sits near the middle. It's a vinyl player for now, and a portable music player is an idea on the idea board. Its music is separate from the projects. The player is the one memorable effect, and other motion stays quiet.
- No generic fluff: the sticky note, pencil doodles, paperclip and torn scraps are removed. The coffee cup is held back until Eklavya sees a version that works.
- No scrapbook items: no masking tape or tape peel, polaroids, ticket stubs, torn-paper tab or handwritten arrows.
- Hackathon wins: show only wins that are named exactly and confirmed. No "4x winner" or total count anywhere. Tickets are dropped, and how wins are shown is open.
- The cursor is a fountain pen nib, with no trail. Touch screens keep the system cursor.

### Simple view
- A minimal opening with the name and an about me, then a contact line with the email and a résumé link.
- Every project is a card with a title, type, role and one line, strongest first. Only the case study cards are clickable.
- Each image de-pixelates once when it first comes into view, in under half a second. There is no other scroll effect.
- The switcher is small and fixed at the bottom of the screen, not a canvas object. It's no longer a torn paper tab, and its look is open.

### Case studies
- One shared layout for all three, with the result first. The screenshot stays pinned, and each decision points at a part of it by zooming in on that part, not by boxing it. Handwritten margin notes sit beside it, and screenshots look like printed sheets.
- Each case study has its own URL. In the interactive view that URL opens as a sheet sliding over the canvas. Escape or a close button returns to the exact spot, and the browser back button closes the sheet. Anywhere else it is a normal page.

### Sound
- Sound starts on the visitor's first click, because browsers block audio before that. A mute toggle is always visible.
- No sound while panning. Sounds play only for single events, such as picking up, dropping and placing a record.
- Music plays only when a record is placed on the player or the player is clicked.
- Eklavya will choose the music and sound sources later. Credit anything Eklavya did not make.

### Accessibility
- Every canvas object is reachable with Tab and opens with Enter. Arrow keys pan, and Home goes back to the middle. Tabbing to an object pans the canvas to it.
- Every drag has a click and keyboard alternative.
- Reduced motion turns off drift, the music symbols and de-pixelation, and shows the pen writing and the ink blot already finished.
- Plain readable text is the default for anything a visitor must read. Ink stays light or off on it.
- The target is WCAG 2.2 AA. Pages work at 200% browser zoom, simple view and case studies reflow at 400%, and Windows high contrast mode turns ink back into plain text.

### Stack
- Astro with TypeScript, static output. `package.json` already has Astro ^7.4.7. The old repo files do not constrain anything else.
- The canvas is real DOM moved with CSS transforms and pointer events, not a canvas element or WebGL, so text stays selectable and focus stays visible.
- Plain CSS, not Tailwind: scoped component styles, cascade layers and native nesting. All design values come from `src/styles/tokens.css`.
- Supported browsers are Chrome, Edge, Safari and Firefox from roughly the last two years.
- No UI framework such as React. The canvas, dragging and the case study sheet are plain TypeScript scripts.
- Pan and drag are written by hand with pointer events. Drag-and-drop libraries are built for reordering lists and don't fit.
- Animation uses CSS and the Web Animations API. Add Motion (motion.dev) only if the pick-up and drop springs feel flat without it.
- When panning stops, remove `will-change` from the canvas so the browser redraws text sharply.
- Sound uses the Web Audio API directly. Music files load when music first plays.
- Case studies are Markdown or MDX in Astro content collections, with components for the pinned screenshot, the decision zooms and the margin notes, so Eklavya writes text, not code.
- Images go through Astro's image pipeline for AVIF/WebP and responsive sizes. Check the Astro 7 docs for the current API before using it.
- The de-pixelation draws the loaded image to a small canvas with image smoothing turned off, stepping up the size.
- Fonts load through Astro's built-in fonts API, which self-hosts them, preloads them and builds matched fallbacks.
- Hosting is GitHub Pages. `.github/workflows/deploy.yml` builds and deploys whenever `prod` changes. Eklavya connects the custom domain in the repo settings.
- Eklavya doesn't write code. Claude writes all of it, and Eklavya reviews the result.
