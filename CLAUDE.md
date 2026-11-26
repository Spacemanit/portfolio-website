# Portfolio website

The portfolio of Eklavya Nathani, a UI/UX designer. The site is one interactive paper canvas at `/`, plus a page for each case study. Eklavya doesn't write code. Claude writes all of it, and Eklavya reviews the result.

## Where things are written down

- `notes/DESIGN.md`: how the site looks, moves and reads, and every settled design decision. Read it before any UI work.
- `notes/PLAN.md`: pages, stack, how the code is built, build phases and what's done.
- `notes/idea-board.md`: ideas and open questions. Nothing on it is built until Eklavya asks.
- `notes/portfolio-site-guide.md`: what content goes on the site and in what order. Read it in full when planning structure. Its card and labelling rules were written for a simple view the site no longer has, so they don't apply to the canvas.
- `README.md`: how to run the site and the folder structure.

When something is settled, write it into the one file it belongs in and replace the old text. Don't add a second version beside it. When a design value changes, update `notes/DESIGN.md` and `src/styles/tokens.css` in the same session.

## Top rule: it must not look AI-made

Eklavya designs this site by hand. If it reads as an AI-generated website, it fails as a designer's portfolio. This outranks every other style choice.

- Yellowish paper and a serif name are already two thirds of the common AI look. Never add the third: a terracotta, clay, brick, rust or burnt-orange accent, anywhere.
- No accent pen and no highlighter.
- None of the generated defaults: tracked all-caps eyebrows, middle-dot separators, "Word — fragment" labels, monospace data labels, arrows after link text, identical rounded cards with one soft grey shadow, gradient washes, a near-black page with one acid accent, broadsheet hairline layouts, filled pill buttons.
- If a choice is one you'd make for any portfolio rather than this one, change it and say why.

## How to work

- Make the visual and design calls yourself. That is the job. Ask Eklavya only about content, assets and facts, and use `/grilling` before building a new feature or changing the structure.
- Use `/design-guidelines` and `/frontend-design:frontend-design` when building or reviewing UI.
- Invoke the unslop skill before writing any copy, docs or commit messages.
- Build nothing unless asked. Ideas go on the idea board, not into mockups.
- Whenever you build or change something, end with a localhost link to the page that shows it, such as `http://localhost:4321/test/desk`. Run one dev server only (`npm run dev`, port 4321). Reuse it if it's running, and stop any others first.
- To check how a new component or look turned out, take a screenshot, preferably a headless one. Claude in Chrome uses a lot of context, so use it only when movement or an interaction has to be checked, such as a drag or a throw. For simple interactions such as a hover, and for one-off builds that aren't being iterated on, ask Eklavya to review the page instead. Headless Chromium runs WebGL here only with software rendering: `chromium --headless=new --use-angle=swiftshader --enable-unsafe-swiftshader --virtual-time-budget=15000 --screenshot=out.png <url>`.
- Don't take Eklavya's words too literally. Understand the feel, then improvise from it.
- Never add real facts (roles, dates, wins, numbers, project details). Use `[placeholders]` and lorem ipsum until Eklavya provides them. Eklavya writes the case studies.
- Never hardcode design values in components. Colours, fonts, sizes, spacing, radii, shadows and durations live in `src/styles/tokens.css`. Behaviour numbers such as the canvas scale live in `src/config/`.
- Build everything responsive: `rem` for sizes, `clamp()` for headings and margins, container queries for components, `px` only for hairlines.
- The 3D objects (ID card, music player, mug, Figma badge) first show as saved still pictures, and the live 3D version fades in over them. The pictures don't update by themselves. Whenever an object's size, colour, position or disc layout changes, remake its picture in the same session, or the opening shows the old look and then jumps to the new one. The tool that remakes them is in the local-only `scratch/` folder.
- `/test` is a permanent tuning page. Never delete it or its data files.
- Write code comments like a person explaining why, in plain sentences. Skip comments that restate the code.
- Never credit Claude, Anthropic or any AI tool anywhere: commits, PRs, code or docs. No Co-Authored-By lines.

## Git and GitHub

- `dev` is where all work goes. `prod` is the live site, which Cloudflare builds and serves. Cloudflare gives every push to `dev` a preview address.
- Never commit or push to `prod`. Changes reach it only through a pull request from `dev`, merged when Eklavya asks.
- One commit per meaningful change, such as a feature, a fix or a content update.
- Commit messages: a short subject in sentence case and the imperative, such as "Add pan and zoom to the canvas", and a body only when the reason isn't obvious. No prefixes like "feat:" and no emoji.
- Only the website build, `CLAUDE.md` and `README.md` go to GitHub. `notes/`, `scratch/`, `research/`, `Information/` and `.claude/` stay local through `.gitignore`. Add anything new that isn't part of the build to `.gitignore`.
- Stage files by explicit path, never `git add -A` or `git add .`.
