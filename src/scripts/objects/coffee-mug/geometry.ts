// The coffee mug's hand-built parts: the turned body, the handle, and the random numbers the foam
// and the stain are drawn with.

import * as THREE from 'three';
import { MUG_HANDLE, MUG_TURNS } from '../../../config/coffee-mug';

/** A small repeatable random number source, so the foam and the stain look the same on every visit. */
export function random(seed: number) {
  let s = seed >>> 0 || 1;
  return () => {
    s ^= s << 13;
    s ^= s >>> 17;
    s ^= s << 5;
    return (s >>> 0) / 4294967296;
  };
}

/**
 * Make every triangle face the way its vertex normals point. Hand-built geometry is easy to wind
 * the wrong way round, and the wrong way round is culled.
 */
function faceOut(g: THREE.BufferGeometry) {
  const pos = g.attributes.position;
  const nor = g.attributes.normal;
  const index = g.index!;
  const a = new THREE.Vector3();
  const b = new THREE.Vector3();
  const c = new THREE.Vector3();
  const n = new THREE.Vector3();
  let vote = 0;
  for (let i = 0; i < index.count; i += 3) {
    const [ia, ib, ic] = [index.getX(i), index.getX(i + 1), index.getX(i + 2)];
    a.fromBufferAttribute(pos, ia);
    b.fromBufferAttribute(pos, ib).sub(a);
    c.fromBufferAttribute(pos, ic).sub(a);
    b.cross(c);
    n.fromBufferAttribute(nor, ia);
    vote += Math.sign(b.dot(n));
  }
  if (vote >= 0) return g;
  for (let i = 0; i < index.count; i += 3) {
    const t = index.getX(i + 1);
    index.setX(i + 1, index.getX(i + 2));
    index.setX(i + 2, t);
  }
  index.needsUpdate = true;
  return g;
}

/** A turned part: the profile, as (radius, height) points, spun round the upright axis. */
export function turned(points: THREE.Vector2[]) {
  const g = new THREE.LatheGeometry(points, MUG_TURNS);
  // Lathe builds round three.js's y axis. The mug stands on the paper, so its axis is z.
  g.rotateX(Math.PI / 2);
  return faceOut(g);
}

/** The handle: a tube with an oval section along a curve in the x-z plane, on the +x side. */
export function handleGeometry(curve: THREE.CubicBezierCurve3, halfWidth: number, halfDepth: number) {
  const { samples, sides } = MUG_HANDLE;
  const pos: number[] = [];
  const nor: number[] = [];
  const side = new THREE.Vector3(0, 1, 0);
  const across = new THREE.Vector3();
  const c = new THREE.Vector3();
  for (let i = 0; i <= samples; i++) {
    const t = i / samples;
    curve.getPoint(t, c);
    const tangent = curve.getTangent(t);
    across.crossVectors(tangent, side).normalize();
    for (let j = 0; j <= sides; j++) {
      const a = (j / sides) * Math.PI * 2;
      const cs = Math.cos(a);
      const sn = Math.sin(a);
      pos.push(c.x + side.x * cs * halfWidth + across.x * sn * halfDepth, c.y + cs * halfWidth, c.z + across.z * sn * halfDepth);
      const nx = across.x * (sn / halfDepth);
      const ny = cs / halfWidth;
      const nz = across.z * (sn / halfDepth);
      const l = Math.hypot(nx, ny, nz) || 1;
      nor.push(nx / l, ny / l, nz / l);
    }
  }
  const index: number[] = [];
  const row = sides + 1;
  for (let i = 0; i < samples; i++) {
    for (let j = 0; j < sides; j++) {
      const a = i * row + j;
      const b = a + row;
      index.push(a, b, a + 1, a + 1, b, b + 1);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(index);
  return faceOut(g);
}
