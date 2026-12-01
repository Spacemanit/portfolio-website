// The pictures on the music player's records.

import * as THREE from 'three';
import { DISC_FACE, DISC_GROOVE_LINE, DISC_ROUGHNESS } from '../../../config/music-player';

/**
 * The record's face, drawn once: black vinyl with fine grooves, a smooth run-out band and a white
 * centre. Each disc tints the centre its own colour through its instance colour, which leaves black
 * black. The roughness map has the same rings, so the grooves catch the light differently from the
 * smooth bands.
 */
export function discTextures(vinyl: string) {
  const size = 512;
  const r = size / 2;
  const make = () => {
    const c = document.createElement('canvas');
    c.width = c.height = size;
    return [c, c.getContext('2d')!] as const;
  };
  const ring = (ctx: CanvasRenderingContext2D, radius: number, fill: string) => {
    ctx.fillStyle = fill;
    ctx.beginPath();
    ctx.arc(r, r, radius * r, 0, Math.PI * 2);
    ctx.fill();
  };
  const { outer, inner, centre, hole, grooves } = DISC_FACE;
  const [colour, cc] = make();
  ring(cc, 1, vinyl);
  cc.strokeStyle = `rgb(255 255 255 / ${DISC_GROOVE_LINE})`;
  cc.lineWidth = 1.5;
  for (let i = 0; i < grooves; i++) {
    const g = inner + ((outer - inner) * (i + 0.5)) / grooves;
    cc.beginPath();
    cc.arc(r, r, g * r, 0, Math.PI * 2);
    cc.stroke();
  }
  ring(cc, centre, 'white');
  ring(cc, hole, 'black');

  const [rough, rc] = make();
  const grey = (v: number) => `rgb(${v * 255} ${v * 255} ${v * 255})`;
  ring(rc, 1, grey(DISC_ROUGHNESS.smooth));
  rc.lineWidth = ((outer - inner) * r) / grooves / 2;
  for (let i = 0; i < grooves; i++) {
    const g = inner + ((outer - inner) * (i + 0.5)) / grooves;
    rc.strokeStyle = grey(DISC_ROUGHNESS.grooves + (i % 2 ? DISC_ROUGHNESS.spread : -DISC_ROUGHNESS.spread));
    rc.beginPath();
    rc.arc(r, r, g * r, 0, Math.PI * 2);
    rc.stroke();
  }
  ring(rc, centre, grey(DISC_ROUGHNESS.centre));

  const map = new THREE.CanvasTexture(colour);
  map.colorSpace = THREE.SRGBColorSpace;
  const roughnessMap = new THREE.CanvasTexture(rough);
  // Which way the sheen stretches at each point, for the anisotropic highlight: straight out from
  // the middle across the grooves, packed into red and green, with its strength in blue. The centre
  // print gets none.
  const [aniso, ac] = make();
  const img = ac.createImageData(size, size);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const dx = (x + 0.5 - r) / r;
      const dy = (r - y - 0.5) / r;
      const d = Math.hypot(dx, dy) || 1;
      const o = (y * size + x) * 4;
      img.data[o] = 127.5 + (dx / d) * 127.5;
      img.data[o + 1] = 127.5 + (dy / d) * 127.5;
      img.data[o + 2] = d > centre ? 255 : 0;
      img.data[o + 3] = 255;
    }
  }
  ac.putImageData(img, 0, 0);
  const anisotropyMap = new THREE.CanvasTexture(aniso);
  return { map, roughnessMap, anisotropyMap };
}
