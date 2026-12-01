// Sliding on the paper after a throw, shared by the objects that can be thrown: slowing down,
// bouncing off the sheet's edges and off the coffee mug.

import * as THREE from 'three';
import { impact, mugFootprint, type Circle, type Push } from '../canvas/physics';

/** Something sliding on the paper: where it is and its speed, in world units and px a second. */
export interface Body {
  x: number;
  y: number;
  vx: number;
  vy: number;
}

/** The range a body's middle may take, across (x) and down the sheet (y, which is negative). */
export interface Area {
  x0: number;
  x1: number;
  y0: number;
  y1: number;
}

export interface GlideRules {
  /** Friction per second, as an exponential decay. */
  friction: number;
  /** The fastest it may go, in px a second. */
  maxSpeed: number;
  /** The share of its speed it keeps off the sheet's edge. */
  edgeBounce: number;
  /** Below this speed it stops. */
  sleepSpeed: number;
}

/** Clamp v between lo and hi, or take the middle if they've crossed. */
export const within = (v: number, lo: number, hi: number) => (lo > hi ? (lo + hi) / 2 : THREE.MathUtils.clamp(v, lo, hi));

/** The area a body reaching (rx, ry) from its middle can take on a sheet of this size. */
export const sheetArea = (sheetW: number, sheetH: number, rx: number, ry: number): Area => ({
  x0: rx,
  x1: sheetW - rx,
  y0: -sheetH + ry,
  y1: -ry,
});

/** Bring a body's middle inside an area. */
export function keepInside(b: { x: number; y: number }, a: Area) {
  b.x = within(b.x, a.x0, a.x1);
  b.y = within(b.y, a.y0, a.y1);
}

/** Slow a body down to `max` if it's going faster. */
export function capSpeed(b: Body, max: number) {
  const speed = Math.hypot(b.vx, b.vy);
  if (speed <= max) return;
  b.vx *= max / speed;
  b.vy *= max / speed;
}

/** Put a body that has gone past an area's edge back on it, its speed turned round and cut to `bounce`. */
export function bounceOffEdges(b: Body, a: Area, bounce: number) {
  if (b.x < a.x0 || b.x > a.x1) {
    b.x = within(b.x, a.x0, a.x1);
    b.vx = (b.x < (a.x0 + a.x1) / 2 ? 1 : -1) * Math.abs(b.vx) * bounce;
  }
  if (b.y < a.y0 || b.y > a.y1) {
    b.y = within(b.y, a.y0, a.y1);
    b.vy = (b.y < (a.y0 + a.y1) / 2 ? 1 : -1) * Math.abs(b.vy) * bounce;
  }
}

/**
 * Slide a thrown body on by `dt` seconds, slowing and bouncing off the area's edges. `collide`
 * then pushes it off anything else. Returns its speed, which is 0 once it has stopped.
 */
export function glide(b: Body, dt: number, rules: GlideRules, area: Area, collide: () => void) {
  capSpeed(b, rules.maxSpeed);
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  const slow = Math.exp(-rules.friction * dt);
  b.vx *= slow;
  b.vy *= slow;
  bounceOffEdges(b, area, rules.edgeBounce);
  collide();
  const now = Math.hypot(b.vx, b.vy);
  if (now < rules.sleepSpeed) b.vx = b.vy = 0;
  return now;
}

/**
 * The coffee mug, as circles in a canvas's world units. It never moves, so they're worked out once,
 * at the font size the page opened with, like everything else in the objects.
 */
export function mugCircles(rem: number): Circle[] {
  return mugFootprint().map((c) => ({ x: c.x * rem, y: -c.y * rem, r: c.r * rem }));
}

/**
 * Move a body out of a mug circle by the push `p`, and bounce it off, keeping `bounce` of its speed
 * into the mug. A hit is passed on to the mug so its coffee moves.
 */
export function bounceOffMug(sheet: HTMLElement, rem: number, b: Body, p: Push, c: Circle, bounce: number) {
  b.x += p.nx * p.depth;
  b.y += p.ny * p.depth;
  const into = b.vx * p.nx + b.vy * p.ny;
  if (into >= 0) return;
  b.vx -= (1 + bounce) * into * p.nx;
  b.vy -= (1 + bounce) * into * p.ny;
  // Back in sheet rem, y down, for the mug: the point of its rim the body moved away from, and how
  // fast it came in.
  impact(sheet, (c.x + p.nx * c.r) / rem, -(c.y + p.ny * c.r) / rem, -into / rem);
}
