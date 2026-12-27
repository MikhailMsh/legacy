// Nothing in an old house is ruler-straight: slabs get soft uneven edges with chips, rubbed light corners and dirt where walls meet the floor.
import { createContext } from 'react';
import * as THREE from 'three';

/** How worn the house is: an old one has chips everywhere, a new one is nearly straight. */
export const WEAR_OF = [1, 1, 0.8, 1, 0.65, 0.3, 0.1];
export const Wear = createContext(1);

const hash = (x: number, y: number, z: number) => { const s = Math.sin(x * 127.1 + y * 311.7 + z * 74.7) * 43758.5453; return s - Math.floor(s); };
/** Smooth noise 0..1 in space, the same every time. */
const noise = (x: number, y: number, z: number) => {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z), f = (t: number) => t * t * (3 - 2 * t), fx = f(x - ix), fy = f(y - iy), fz = f(z - iz), m = THREE.MathUtils.lerp;
  const row = (dy: number, dz: number) => m(hash(ix, iy + dy, iz + dz), hash(ix + 1, iy + dy, iz + dz), fx);
  return m(m(row(0, 0), row(1, 0), fy), m(row(0, 1), row(1, 1), fy), fz);
};
const smooth = THREE.MathUtils.smoothstep;
/** How dark a place is, by its position in the slab's own axes: corners, the foot of a wall. */
export type Shade = 'wallX' | 'wallZ' | 'floor' | 'earth' | undefined;
const shadeAt = (k: Shade, x: number, y: number, z: number, h: number) => {
  if (!k) return 1; const n = noise(x * 1.3 + 5, y * 1.3, z * 1.3) * 0.35;
  if (k === 'floor') { const d = Math.min(x, z) + 4.95; return 0.62 + 0.38 * smooth(d - n, 0, 1.25); }
  if (k === 'earth') { const d = Math.min(x, z) + 4.95, patch = noise(x * 0.55 + 9, 3, z * 0.55); return (0.7 + 0.3 * smooth(d - n, 0, 1.1)) * (1.25 + 0.75 * patch); } // trodden earth: light patches break the pattern
  const along = (k === 'wallX' ? x : z) + 5; // from the corner of the room
  return (0.7 + 0.3 * smooth(along - n, 0, 1.2)) * (0.72 + 0.28 * smooth(y + h - n, 0, 0.95));
};
const cache = new Map<string, THREE.BufferGeometry>();
/** A slab w × h × d whose edges have lived a life. */
export function wornBox(s: [number, number, number], shade: Shade, wear: number): THREE.BufferGeometry {
  const key = `${s.join()}${shade}${wear}`; const old = cache.get(key); if (old) return old;
  const half = s.map((v) => v / 2), thin = Math.min(...s), wide = Math.min(0.13, thin * 0.42), b = s.map((v) => Math.min(wide, v * 0.4)), n = s.map((v) => (v < thin * 1.6 && v < 0.5 ? 2 : Math.min(44, Math.max(3, Math.round(v / 0.24)))));
  const g = new THREE.BoxGeometry(s[0], s[1], s[2], n[0], n[1], n[2]), p = g.attributes.position, uv = g.attributes.uv, nor = g.attributes.normal;
  // the first and the last strip of every side become narrow: that is the bevel
  const place = (v: number, a: number) => { const t = Math.round((v / s[a] + 0.5) * n[a]); if (t === 0) return -half[a]; if (t === n[a]) return half[a]; if (n[a] === 2) return 0; return -half[a] + b[a] + ((t - 1) / (n[a] - 2)) * (s[a] - 2 * b[a]); };
  const col = new Float32Array(p.count * 3), q = [0, 0, 0], axis = (i: number) => (Math.abs(nor.getX(i)) > 0.5 ? 0 : Math.abs(nor.getY(i)) > 0.5 ? 1 : 2);
  for (let i = 0; i < p.count; i++) {
    const v = [p.getX(i), p.getY(i), p.getZ(i)], face = axis(i); for (let a = 0; a < 3; a++) q[a] = a === face ? v[a] : place(v[a], a);
    const [ua, va] = face === 0 ? [2, 1] : face === 1 ? [0, 2] : [0, 1]; // the picture stays where it was
    const back = (a: number, u: number, was: number) => { const t = v[a] / s[a] + 0.5; return Math.abs(t - was) < 0.01 ? q[a] / s[a] + 0.5 : 0.5 - q[a] / s[a]; };
    uv.setXY(i, back(ua, 0, uv.getX(i)), back(va, 1, uv.getY(i)));
    const [x, y, z] = q, rim = [0, 1, 2].filter((a) => Math.abs(q[a]) > half[a] - 1e-4), low = noise(x * 1.9 + 11, y * 1.9, z * 1.9), fine = noise(x * 6.1, y * 6.1 + 3, z * 6.1); let c = shadeAt(shade, x, y, z, half[1]);
    if (rim.length > 1) {
      const chip = smooth(low * 0.55 + fine * 0.45, 0.56, 0.7), d = 0.14 + (0.3 * fine + 0.5 * chip) * wear;
      const hid = shade === 'floor' || shade === 'earth' ? x < -half[0] + 1e-3 || z < -half[2] + 1e-3 : !!shade && y < -half[1] + 1e-3; // where wall and floor meet there must be no gap
      if (!hid) for (const a of rim) q[a] -= Math.sign(q[a]) * b[a] * d;
      if (!hid) c *= 1.1 + (0.32 * low - 0.42 * chip) * wear; // rubbed edges are light, fresh chips are dark
    } else if ([0, 1, 2].some((a) => a !== face && Math.abs(Math.abs(q[a]) - (half[a] - b[a])) < 1e-4 && n[a] > 2)) c *= 1.0 + 0.1 * low;
    if (shade === 'earth') { // the open sides run out into the grass in a ragged line, not along a ruler
      const rx = half[0] - q[0], rz = half[2] - q[2], bite = (t: number) => 0.12 + 1.05 * noise(t * 0.75 + 20, 1, 7) * noise(t * 2.3, 5, 2) + 0.35 * noise(t * 0.8, 9, 4);
      if (rx < 1.6) q[0] -= bite(q[2]) * (1 - rx / 1.6); if (rz < 1.6) q[2] -= bite(q[0] + 40) * (1 - rz / 1.6);
      if (q[1] > 0) q[1] -= 0.075 * (1 - smooth(Math.min(rx, rz), 0, 0.5)); // and sink to the level of the ground
    }
    p.setXYZ(i, q[0], q[1], q[2]); col.set([c, c, c], i * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3));
  g.computeVertexNormals();
  // sides meet softly: normals of the vertices that lie in one place are joined
  const at = new Map<string, number[]>(); for (let i = 0; i < p.count; i++) { const k = `${p.getX(i).toFixed(4)},${p.getY(i).toFixed(4)},${p.getZ(i).toFixed(4)}`; const l = at.get(k); if (l) l.push(i); else at.set(k, [i]); }
  const N = g.attributes.normal, t = new THREE.Vector3(); for (const l of at.values()) if (l.length > 1) { t.set(0, 0, 0); for (const i of l) t.x += N.getX(i), t.y += N.getY(i), t.z += N.getZ(i); t.normalize(); for (const i of l) N.setXYZ(i, t.x, t.y, t.z); }
  cache.set(key, g); return g;
}
const mats = new WeakMap<THREE.Material, THREE.Material>();
/** The same material that listens to the wear. */
export function wornMat(m: THREE.Material) { let w = mats.get(m); if (!w) { w = m.clone(); m.userData.twin = w; w.userData = {}; w.vertexColors = true; w.onBeforeCompile = m.onBeforeCompile; w.customProgramCacheKey = m.customProgramCacheKey; mats.set(m, w); } return w; }
