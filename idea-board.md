# Idea board

Plan and ideas for Eklavya Nathani's portfolio. Settled decisions and the stack live in `CLAUDE.md`. This board holds the plan, the ideas and what is still open. Nothing here is built until Eklavya asks. Content structure comes from `portfolio-site-guide.md`, but its card rules apply to simple view only. The interactive view is not a traditional portfolio.

Points marked "(guideline)" come from Vercel's Web Interface Guidelines.

## The site

- A paper-themed portfolio with two views. The paper is a very slight yellow.
- Both views ship together at launch.
- Desktop opens in the interactive view. A visitor who wants a plain list switches to simple view with the torn paper tab at the bottom of the screen. Phones open in simple view.
- Build order: simple view and the case study pages first, because the interactive view opens the same case study pages as a sliding sheet.

## Projects

- Every project is a card. Only projects with a case study open when clicked: Lume, Udemy redesign and Plenova.
- Cards so far: Lume, Udemy redesign, Plenova, Morpheus, Wivme and Pizzaloca. More will be added. Candidates from the guide are the music player, the deletion-app flow and the OSCA landing page. FFCSinator gets one line.
- Morpheus, Wivme and the other cards without a case study don't open. The earlier short sheet is dropped.

## Interactive view

### Canvas
- One bounded sheet torn from a spiral notebook. Visitors pan in every direction. At the edges the torn edge and holes show, with black underneath.
- Size: about two screens wide and two tall at most, so the opening view sees roughly half a screen of paper past each side. Try smaller sizes in the first build and pick the one that feels right.
- Zoom out stops when the whole sheet fits with a small black margin. Zoom in stops at about 150% text size.
- Two-finger scroll and mouse wheel pan. Ctrl+wheel and pinch zoom, as in Figma. Catch Ctrl+wheel only on the canvas and never set `user-scalable=no`, so browser zoom keeps working (guideline).
- The background is realistic lined paper, built from pre-rendered tiles with the ruled lines in code.
- The view opens centred on the name, "UI/UX Designer" and a short text. Fluff objects are around it and a few useful ones sit at corners, some partly cut off.
- References: https://himanshus-design.vercel.app/ and https://rezwanul.com/. Screenshots are in `research/inspo/`. What they solve is under "What the reference sites taught".

### Things on the canvas
- There is no cap on objects. Fluff doesn't count and can be removed if the sheet feels busy.
- My name with "UI/UX Designer" and a short text in the middle.
- The works as images, the largest objects on the sheet. No headings or card text. A handwritten title on the tape holding a work only if it looks good in a mockup.
- One hover for every work: a rough pencil circle drawn around it. Touch screens have no hover, so tapping opens or picks up the work directly.
- One or two short paragraphs with headings: experience and about me.
- Hackathon tickets. Only wins that are exact and confirmed, with no total count. Hexathon 2026 Best Freshers is the one confirmed so far.
- Useful corner objects: a sticky note with contact details, a folded résumé sheet that downloads, and the sound toggle.
- The vinyl player near the middle, with record sleeves beside it.
- Fluff: pencil doodles, a paperclip, torn paper scraps.

### Opening
- On load the name writes itself in, one handwritten ink letter at a time. Each letter plays the garbled voice, and the letters shake or bounce as they land. Then "UI/UX Designer" and the short text appear.

### Picking things up
- Elements can be clicked. Some can also be dragged and dropped.
- A picked-up element grows and gets a slight shadow, then settles back on drop.
- While dragging, text selection is off and the dragged element is `inert` (guideline).
- Every drag has a click and keyboard alternative (guideline).

### Vinyl player
- The vinyl player is the one memorable effect of the interactive view. Other motion stays quiet around it.
- Record sleeves are music only. They are separate from the projects.
- Dropping a sleeve on the player plays that record. Pressing Enter on a focused sleeve plays it too, and clicking the player plays or stops it.
- While it plays, music symbols drift onto the paper as pencil doodles and fade after a short time.
- The spinning record and drifting symbols run longer than 5 seconds, so clicking the player must stop them (guideline).

### Cursor
- The Figma pointer in Figma colours (orange, purple, blue and so on), with a name tag.
- Idea: a random Figma colour on each page load.
- No smudge or trail behind it.
- Touch screens keep the system cursor.

### Case study pages
- Each case study has a real URL, such as `/work/lume`. In the interactive view that URL opens a sheet sliding over the canvas. Opened directly or from simple view, it is a normal page. Links can be shared, and Cmd-click opens them in a new tab (guideline).
- Escape or a close tab returns to the same spot on the canvas, and the back button closes the sheet.
- The sheet uses `overscroll-behavior: contain`, so scrolling it never moves the canvas (guideline).
- It reads like a normal page and keeps the paper look.
- Shared layout: the result first, the screenshot pinned, and each design decision pointing at a part of the screen by zooming in on that part. Screenshots look like printed sheets, with handwritten margin notes beside them.
- Eklavya writes the case studies. Lume, Udemy redesign and Plenova are the three full ones.
- Mockup from an earlier round: `scratch/kept/12-case-study.html`, built from the Udemy decisions.

### Keyboard and focus
- Every canvas object is reachable with Tab and opens with Enter. Arrow keys pan and +/- zoom.
- Tabbing to an object pans the canvas so the object is in view.
- The fixed switcher tab must never cover a focused object (guideline).
- Focus is always visible, using `:focus-visible` so a mouse click doesn't show the ring (guideline).

## Simple view

- An extremely minimal opening screen with my name and an about me, then a contact line with the email and a résumé link.
- Below it, every project as a card with a title, type (product or brand), role and one line on the problem or result, as the guide asks. Strongest project first.
- Only the case study cards are clickable, and they are real links (`<a>`), not clickable boxes (guideline).
- Scrolling has no scroll effect apart from de-pixelation. Each image de-pixelates once when it first comes into view. It starts as a few large pixels and sharpens in steps (66, 44, 22, 11, 4, then the real image), about 60ms per step, so the whole thing takes under half a second. Mockup of the animation only: `scratch/kept/08-attract.html`.
- Images have explicit width and height so the page doesn't jump, and images below the first screen load lazily (guideline).
- References: https://www.elise-ux.com/ and https://micahhoang.com/. Screenshots are in `research/inspo/`.

## What the reference sites taught

Each point is a problem one of the sites solves, and how this site solves it its own way.

- Visitors need to know the canvas moves. Himanshu's site has a "drag to explore" pill. Here: a short pencil note on the paper near the name, which fades after the first pan.
- Visitors need a way back to the middle. Himanshu's pill has a recentre button. Here: the Home key and a small control on the torn tab.
- Objects cut off at the screen edge show there is more to find. Himanshu's site does this, and it's already in the plan.
- Himanshu's canvas ignores the mouse wheel, so trackpad users can't scroll it. Here the wheel pans, as already planned.
- Himanshu's drag has momentum. Here: a little momentum on pan, off under reduced motion.
- Rezwanul's page shows the empty frames first and fills the photos in one by one, so the page never looks blank. Here: the paper, objects and frames paint at once while the name writes itself in, and the canvas can be used during it.
- Micah's site blocks everything behind a 2-second "©MH" loading screen. Don't do this. Nothing blocks the visitor.
- On Micah's and Elise's sites, images show as empty or grey boxes until they load. Here: build a tiny low-resolution copy of each image, so the first de-pixelation step shows right away and doubles as the loading state.
- Elise keeps her name, role and contact in a sticky left column while the work scrolls on the right. Idea for simple view on wide screens: keep the name, about and contact line pinned on the left while the cards scroll. Not decided.
- Elise's scroll effect: the page doesn't scroll. One wheel flick swaps the hero for the work grid, which blurs in from soft to sharp, and scrolling up swaps back. It conflicts with "no scroll effect" in simple view, so it stays out. The blur-in is close to the de-pixelation already planned.

## Look

- The yellow paper is settled. Don't also pair it with a serif display face and a terracotta accent, which is the most common generated look right now.
- Colours come from real stationery: blue ruled lines, a red margin line and graphite grey. The Figma cursor colours are the only saturated colours on the site.
- Graphite is for stylised text only: the name, "UI/UX Designer", headings, notes, tickets and margin annotations. Make it with `background-clip: text` over a grain texture. An SVG filter would cost work every frame while the canvas pans. Open: legibility at small sizes.
- Paragraphs, case study body copy, project descriptions, buttons and labels stay plain for accessibility.
- Ink is only for the name and for handwritten margin annotations. A pencil stroke is the writing-in effect for graphite text.
- Fonts: skip Caveat, Patrick Hand and Kalam, which are on many sites. Idea: turn Eklavya's own handwriting into a font with Calligraphr (free tier) and use it for the graphite text. The body face is still open.

## Paper ideas

### Objects and layers
- Tape and pins: projects are held by torn masking tape, a paperclip or a pin. Picking one up peels the tape, which shows it can be dragged.
- Overlapping sheets: a case study opens as a sheet that slides over the canvas, and closing it slides it back. The canvas stays visible at the edges.
- Folded paper: faint fold lines split the canvas into panels like a map, and zooming out shows them. The about me text could sit on a folded note that opens on click.
- Photos, receipts and tickets: hackathons and wins become a ticket stub, a polaroid or a pinned certificate. They are objects and have no headings.
- Sticky notes: tools, availability and contact each sit on a short note. Use one or two note colours so the yellow paper stays dominant.

### Marks
- Pen annotations: case study pages get handwritten margin notes that point at screens, in place of arrows and callout boxes.

### Switcher
- The switcher is a small torn paper tab that turns the page over, in place of a plain pill. It is fixed to the screen.
- The chosen view is remembered for the next visit and can be set in the URL (`?view=simple`), so a link can open simple view directly (guideline).

## Sound

- Sound starts on the visitor's first click, because browsers block audio before that. A mute toggle is always visible.
- No sound while panning. Sounds play only for single events: a stiffer slide when a sheet is picked up, a small tap when a note is dropped, and the record going on the player.
- The garbled voice plays while the name types itself in.
- Music plays only from the vinyl player.
- Eklavya picks the music and sound sources later. Credit anything not made by Eklavya.

## Motion and accessibility

- Reduced motion turns off drift, the tape peel, the music symbols, de-pixelation and the letter shake and bounce (guideline).
- Animate only `transform` and `opacity`, list transition properties by name and never use `transition: all` (guideline).
- Any animation stops or changes course when the visitor acts mid-way (guideline).
- Plain readable text is the default for anything a visitor must read.

## Text effects

These play while the name types itself in on load.

- Shaking text: letters jitter a pixel or two on their own. Reference: https://www.youtube.com/watch?v=5j6FWFGCJOc&t=4s
- Bouncing text: letters move up and down in a wave, each a little behind the last. Same video.
- Garbled voice: each typed letter plays a short sound, so text sounds like an indie RPG character talking nonsense. References: https://www.youtube.com/watch?v=sP2q1wgyaQA and https://www.reddit.com/r/sounddesign/comments/1uawu2c/how_are_the_fake_nonsense_voice_made_especially/ (not opened yet). Common ways to make it:
  - A 30 to 60ms beep per letter with the pitch nudged each time.
  - Tiny sped-up slices of recorded speech.
  - A buzzy tone shaped like a vowel, picked by the letter.
  - A sound on every second or third letter, so fast text doesn't turn into a buzz.
  - Pitch derived from the letter, so the name sounds the same each time.
- Shantell Sans has a bounce axis, so the bouncing letters can come from the font itself.

## Held back

- A coffee cup that leaves a ring stain. The mug is a flat side-on picture, which doesn't suit a ring on a top-down table. Show Eklavya a version later.
- Wireframe sketches under the finished work on hover. Not picked.
- A single sheet of paper for simple view, and a cursor that changes by what it hovers over. Declined.
- A graphite smudge trail behind the cursor. Cut, because a pencil trail behind a Figma pointer mixes two ideas.
- A paper rustle while panning. Cut, because trackpad panning would play it nonstop.

## Open questions

- Fonts: the build starts with Shantell Sans and Atkinson Hyperlegible Next. The other pitched pairings are in `research/font-pitch/specimen.jpg`: Playpen Sans with Literata, Reenie Beanie with Instrument Sans, Edu AU VIC WA NT Hand with Newsreader, and Gochi Hand with Literata. Eklavya's own handwriting as a font is still an option.
- Music and sound sources, which Eklavya will choose.
- Hackathon tickets: the résumé (`Information/Resume.pdf`) names Hexathon 2026 Best Freshers, Innohack 2.0 Winner and Equinox 2026 Winner. SIH 2026 National Round Qualifier is a qualification, not a win. Decide whether it gets a ticket.
- Case study text is lorem ipsum until Eklavya writes it. It must all be replaced before launch.
- Project images: the Figma file links are in `research/`. Eklavya exports the images once the artboard size is fixed. Until then the build uses placeholders.
- Phone handling beyond defaulting to simple view, including whether phones can switch to the interactive view.
- The final sheet size, picked from a test build. Eklavya isn't sure about half a screen past each side.
