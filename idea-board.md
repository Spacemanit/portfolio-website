# Idea board

Ideas to try, not decisions. When Eklavya picks one, it moves to `ideas.md`.

## Direction (2026-11-17)
- Darker shades of every colour, with a switch for light and dark mode.
- Type that looks less pixelated than Departure Mono does now.
- No borders, no shadows, and no lighting effects like lamps, glows or spotlights.
- The idea sprint was scrapped. Only items 1 and 2 came out of it.

## 1. A case study that points at the screens
The project's screenshot stays pinned at the top while you read. Each design decision below it points at the part of the screen it changed, so you see the change while you read why.
- The first mockup marked the part with a yellow outlined box and dimmed the rest. That breaks the new rule against borders and lighting, so it needs another way to mark the part. One option is to zoom the screenshot in on it.
- On a phone the full screenshot is too small to read, which zooming would also fix.
- Mockup: `scratch/kept/12-case-study.html`, built from the Udemy decisions.

## 2. Work that resolves out of big pixels
A demo reel of the work, like an arcade attract screen. Each screenshot starts as a few large pixels and sharpens in steps (66, 44, 22, 11, 4, then the real image), then moves on to the next project. Hovering pauses it.
- Mockup: `scratch/kept/08-attract.html`. Keep the animation. The page around it was not liked.

## 3. Shaking text
Letters jitter a pixel or two in random directions, each one on its own, for nervous or intense lines. Reference: https://www.youtube.com/watch?v=5j6FWFGCJOc&t=4s

## 4. Bouncing text
Letters move up and down in a wave, each one a little behind the one before it, for happy or excited lines. Reference: the same video as item 3.

## 5. Garbled voice when text appears
Wherever text types out, each letter plays a short sound, so it sounds like someone talking nonsense, the way characters talk in indie RPGs. References:
- https://www.youtube.com/watch?v=sP2q1wgyaQA
- https://www.reddit.com/r/sounddesign/comments/1uawu2c/how_are_the_fake_nonsense_voice_made_especially/

Common ways to make it, from general knowledge since the links above haven't been read yet:
- A short beep per letter, about 30 to 60ms, with the pitch nudged up or down a little each time.
- Tiny slices of recorded speech, one per letter and sped up.
- A buzzy tone shaped to sound like a vowel, picked by which letter is typed.
- Playing a sound on every second or third letter instead of every one, so fast text doesn't turn into a buzz.
- Basing the pitch on the letter itself, so the same line sounds the same every time.

It needs the sound toggle the site already has, off by default.
