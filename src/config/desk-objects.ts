// Behaviour numbers for the 3D objects on the sheet (the ID card, the music player, the mug).

/**
 * Coming back from a case study there's no opening, so the objects load once the page has
 * settled, one after another. `idle` is the longest each waits for the browser to be idle, in ms,
 * growing by `idleStep` per object. Browsers without requestIdleCallback wait `timer` ms, growing
 * by `timerStep`.
 */
export const OBJECT_LOAD_DELAY = { idle: 1500, idleStep: 500, timer: 300, timerStep: 100 };

/**
 * The still pictures (src/assets/objects/stills/) were drawn at the browser's default font size,
 * this many sheet px to a rem, at twice that many image pixels.
 */
export const STILL_REM_PX = 16;
