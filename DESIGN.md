# Design guidelines

How the site should look, move and read. These are rules for building and reviewing UI. What the site contains and what has been decided lives in `CLAUDE.md`. Ideas that are not settled live in `idea-board.md`.

The site is a sheet of notebook paper. Every rule below comes from that: real stationery colours, handwriting only where a person would write by hand, and plain print wherever a visitor has to read.

## Colour

All colours are CSS variables in `src/styles/tokens.css`. Use the variable, never the hex value.

| Token | Value | Use |
|---|---|---|
| `--paper` | `#faf6e4` | The page. A very slight yellow. |
| `--rule` | `#b9cde4` | Ruled lines. |
| `--margin` | `#e39a9a` | The red margin line. |
| `--graphite` | `#4b4b4b` | Pencil text: headings, notes, tickets, labels. |
| `--ink` | `#1e2a47` | Blue-black ink: the name, links, margin notes. |
| `--text` | `#2b2a26` | Body text. |
| `--edge` | `#000000` | What shows past the edge of the sheet. |
| `--note` | `#f3e27a` | Sticky notes. |
| `--slip` | `#fffaf0` | Paper objects laid on the sheet: tickets, notes, the tab. |

- Stay with stationery colours. The Figma cursor colours are the only saturated colours on the site.
- Use one or two note colours at most, so the yellow paper stays dominant.
- Don't pair the paper with a serif display face and a terracotta accent. That is the most common generated look.

## Type

| Role | Face | Variable |
|---|---|---|
| Stylised text: the name, "UI/UX Designer", headings, notes, tickets, margin notes | Shantell Sans | `--font-hand` |
| Everything a visitor must read: paragraphs, case study copy, descriptions, buttons, labels | Atkinson Hyperlegible Next | `--font-body` |

- These are the starting faces from the font pitch. Swap either one by changing its variable.
- The name is in `--ink`. Other stylised text is in `--graphite`.
- Body text is 18px. Keep lines under 80 characters (`--measure` is 62ch).
- Shantell Sans has a bounce axis (`BNCE`) and an informal axis (`INFM`). Use them for the name writing itself in, not for body text.
- Sentence case everywhere. No all-caps labels, no tracked-out eyebrows.

## The ruled grid

- Ruled lines are 32px apart (`--line`). Line heights, margins and gaps are multiples of `--line`, so text sits on the rules.
- The margin line sits at `--margin-x`: 88px on desktop, 32px on phones. Content starts to the right of it.
- `.ruled` draws the margin line and rules over the paper tile. Use it on any full page.

## Paper

- The paper is a pre-rendered tile, `public/textures/paper.webp`, from ambientCG Paper001 (CC0), tinted to `--paper`. The rules are drawn in CSS, not baked into the tile.
- Paper objects (tickets, notes, the tab, the résumé sheet) sit on the sheet as separate pieces of paper in `--slip` or `--note`.

## Graphite and ink

- Graphite is for stylised text only. It will be a grain texture over the font, made with `background-clip: text`. An SVG filter costs work every frame while the canvas pans.
- Ink is only for the name and the handwritten margin notes on case studies.
- A pencil stroke is the writing-in effect for graphite text.

## Depth, borders and light

- Only a picked-up element gets a shadow. It grows a little and casts a slight shadow, then settles back on drop.
- Any other border, glow or lighting is not decided. Ask Eklavya before adding one.
- Separate objects from the page with colour and paper, not outlines.

## Motion

- Spend motion in one place. In the interactive view that place is the vinyl player. In simple view it is the de-pixelation. Everything else stays quiet.
- Motion that answers a visitor's action (pick up, drop, open a sheet) is welcome. It should show what changed.
- Animate only `transform` and `opacity`. List transition properties by name and never use `transition: all`.
- Any animation must stop or change course when the visitor acts mid-way.
- Motion that runs longer than 5 seconds needs a way to stop it. Clicking the player stops the record and the music symbols.
- Reduced motion turns off drift, the tape peel, the music symbols, de-pixelation and the letter shake and bounce. `base.css` already cuts transitions and animations to near zero.

## Interaction

- Links are `<a>`. Actions are `<button>`. Never put a click handler on a `<div>`.
- Every drag has a click and a keyboard alternative.
- While dragging, turn off text selection and mark the dragged element `inert`.
- Hover is one treatment for every work: a rough pencil circle. Touch screens have no hover, so nothing important may depend on it.
- Wheel and two-finger scroll pan the canvas. Ctrl+wheel and pinch zoom it. Catch Ctrl+wheel only on the canvas, and never set `user-scalable=no`.
- The state a visitor can see belongs in the URL: `?view=simple` and `/work/<project>/`.
- Sheets that scroll over the canvas use `overscroll-behavior: contain`.

## Accessibility

- Focus is always visible. Use `:focus-visible` and the shared outline in `base.css`.
- The fixed tab must never cover a focused element. Simple view leaves bottom padding taller than the tab.
- Tabbing to a canvas object pans the canvas so the object is in view.
- Every image has alt text. Decorative images use `alt=""`. A canvas work with no visible text still needs an accessible name.
- Images have width and height so the page doesn't jump. Images below the first screen load lazily.
- Headings go in order: one `h1` per view, then `h2`, then `h3`.
- Check contrast for any new colour pairing against WCAG AA.

## Copy

- Eklavya writes the case studies and the about text. Use `[placeholders]` and lorem ipsum until then. Never invent project content, numbers or wins.
- Plain, active and specific. A link says what happens: "Read the case study", "Résumé (PDF)".
- No middle-dot separators, no em dashes, no arrows after link text.
- Present estimates as estimates. Credit anything Eklavya did not make.
- Run the unslop skill on any new copy.

## Avoid

- Numbered markers (01, 02, 03) on content that isn't a sequence.
- Identical rounded cards with the same soft shadow under each.
- Fade-and-slide entrances on every section.
- Monospace labels, gradient washes and decoration that carries no information.
