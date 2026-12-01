// The music player's body, built by hand: its cross-section, the extruded body, and the raised
// ring and button bent over its rounded top.

import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { PLAYER_PROFILE } from '../../../config/music-player';

/**
 * The player's cross-section, from the left bottom edge over the top to the right bottom edge, with
 * the outward normal at each point. x is across the player, z up from the paper.
 */
function profile(w: number, t: number) {
  const { crown, power: p, bottomRadius, samples } = PLAYER_PROFILE;
  const a = w / 2;
  const h = t * crown;
  const z0 = t - h;
  const rb = t * bottomRadius;
  const points: { x: number; z: number; nx: number; nz: number }[] = [];
  const push = (x: number, z: number, nx: number, nz: number) => {
    const l = Math.hypot(nx, nz) || 1;
    points.push({ x, z, nx: nx / l, nz: nz / l });
  };
  // The small round under the left edge, then up the left side.
  for (let i = 0; i <= 4; i++) {
    const ang = Math.PI * 1.5 - (i / 4) * (Math.PI / 2);
    push(-a + rb + Math.cos(ang) * rb, rb + Math.sin(ang) * rb, Math.cos(ang), Math.sin(ang));
  }
  // Over the top: a superellipse, flat in the middle and rounding hard into the sides. Its normal
  // comes from the shape's gradient, so the light slides smoothly from the face round the shoulder.
  const quarter = (sx: number, from: number, to: number) => {
    for (let i = 0; i <= samples; i++) {
      const s = from + ((to - from) * i) / samples;
      const c = Math.cos(s);
      const n = Math.sin(s);
      const x = sx * a * Math.abs(c) ** (2 / p);
      const z = h * Math.abs(n) ** (2 / p);
      const gx = (Math.abs(x) ** (p - 1) / a ** p) * Math.sign(x);
      const gz = z ** (p - 1) / h ** p;
      push(x, z0 + z, gx, gz || (x ? 0 : 1));
    }
  };
  quarter(-1, 0, Math.PI / 2);
  quarter(1, Math.PI / 2, 0);
  // Down the right side and round under it.
  for (let i = 0; i <= 4; i++) {
    const ang = (i / 4) * -(Math.PI / 2);
    push(a - rb + Math.cos(ang) * rb, rb + Math.sin(ang) * rb, Math.cos(ang), Math.sin(ang));
  }
  return points;
}

/** The height of the player's top at x across it, and the normal there. */
function surfaceAt(x: number, w: number, t: number) {
  const { crown, power: p } = PLAYER_PROFILE;
  const a = w / 2;
  const h = t * crown;
  const u = Math.min(Math.abs(x) / a, 0.999);
  const zz = h * (1 - u ** p) ** (1 / p);
  const gx = ((u * a) ** (p - 1) / a ** p) * Math.sign(x);
  const gz = zz ** (p - 1) / h ** p;
  const l = Math.hypot(gx, gz) || 1;
  return { z: t - h + zz, nx: gx / l, nz: gz / l };
}

/**
 * The body: the cross-section run straight along the length, like a cut length of extruded
 * aluminium. The long sides round over and the ends are cut square, flat faces with sharp edges,
 * like the reference shuffle. The bottom is never seen, so it's left open.
 */
export function extrudedBody(w: number, len: number, t: number, zShift: number) {
  const points = profile(w, t);
  const count = points.length;
  const pos: number[] = [];
  const nor: number[] = [];
  for (const p of points) {
    for (const y of [-len / 2, len / 2]) {
      pos.push(p.x, y, p.z + zShift);
      nor.push(p.nx, 0, p.nz);
    }
  }
  const index: number[] = [];
  for (let i = 0; i < count - 1; i++) {
    const a0 = i * 2;
    index.push(a0, a0 + 2, a0 + 1, a0 + 2, a0 + 3, a0 + 1);
  }
  const sides = new THREE.BufferGeometry();
  sides.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  sides.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  sides.setIndex(index);
  // The two cut ends: the cross-section filled in, stood up to face along the length.
  const shape = new THREE.Shape(points.map((p) => new THREE.Vector2(p.x, p.z + zShift)));
  const ends = [1, -1].map((facing) => {
    const g = new THREE.ShapeGeometry(shape);
    g.rotateX(Math.PI / 2);
    if (facing > 0) g.rotateZ(Math.PI);
    g.translate(0, (facing * len) / 2, 0);
    g.deleteAttribute('uv');
    const n = g.attributes.normal;
    for (let i = 0; i < n.count; i++) n.setXYZ(i, 0, facing, 0);
    return g;
  });
  return mergeGeometries([sides, ...ends]);
}

/**
 * Bend a flat part, built in the x-y plane facing +z, over the player's rounded top, `lift` above
 * it, with the normals following the top.
 */
export function conform(g: THREE.BufferGeometry, w: number, t: number, lift: number, zShift: number) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  for (let i = 0; i < pos.count; i++) {
    const s = surfaceAt(pos.getX(i), w, t);
    pos.setZ(i, s.z + lift + zShift + pos.getZ(i));
    nor.setXYZ(i, s.nx, 0, s.nz);
  }
  g.computeBoundingSphere();
  return g;
}

/**
 * A round, raised part like the ring or the button: rings of vertices from r0 to r1, flat in the
 * middle and dropping a little at the edges. conform() lays it on the player and tipEdges() rounds
 * its edges' normals, so it looks pillowed rather than cut from sheet.
 */
export function pillow(r0: number, r1: number, edge: number, segments = 72) {
  const radii = r0 > 0 ? [r0, r0 + edge, r1 - edge, r1] : [0, r1 - edge, r1];
  const drops = r0 > 0 ? [1, 0, 0, 1] : [0, 0, 1];
  const pos: number[] = [];
  const uv: number[] = [];
  for (let ri = 0; ri < radii.length; ri++) {
    for (let s = 0; s <= segments; s++) {
      const a = (s / segments) * Math.PI * 2;
      const c = Math.cos(a);
      const n = Math.sin(a);
      pos.push(c * radii[ri], n * radii[ri], -drops[ri] * edge * 0.35);
      uv.push(0.5 + (c * radii[ri]) / (r1 * 2), 0.5 + (n * radii[ri]) / (r1 * 2));
    }
  }
  const index: number[] = [];
  const row = segments + 1;
  for (let ri = 0; ri < radii.length - 1; ri++) {
    for (let s = 0; s < segments; s++) {
      const a = ri * row + s;
      const b = a + row;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(new Float32Array(pos.length), 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(index);
  return g;
}
