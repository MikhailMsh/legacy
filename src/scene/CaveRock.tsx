// The cave: real boulders set shoulder to shoulder, then hewn flat along the edge of the floor, so no stone ever reaches into the room.
// Everything is joined into one mesh: one draw call for the whole cliff.
import { useEffect, useMemo, useState } from 'react';
import * as THREE from 'three';
import { loadProp } from './models';
import { loadImage } from './textures';
import { SIZE } from './instanced';

/** [model, height, along the wall, how deep its middle stands behind the wall, turn, stretch along the wall] */
type Stone = [string, number, number, number, number, number];
/** The plane the stones are hewn along; the floor ends at 5.0. */
export const FACE = -4.92;
const BACK: Stone[] = [
  ['rock_3_q', 7.6, -4.3, 0.9, 0.4, 1.25], ['rock_3_m', 6.9, -1.7, 0.7, 2.1, 1.35], ['rock_3_r', 6.3, 0.9, 0.8, 3.4, 1.3], ['rock_3_p', 5.6, 3.2, 0.7, 5.1, 1.25], ['rock_3_k', 4.6, 5.0, 0.8, 0.9, 1.05],
  ['rock_3_k', 9.8, -2.9, 2.7, 1.2, 1.2], ['rock_3_q', 8.4, 0.4, 2.8, 4.0, 1.2], ['rock_3_m', 6.6, 3.6, 2.7, 0.2, 1.1],
];
const LEFT: Stone[] = [
  ['rock_3_r', 7.4, -4.2, 0.9, 1.1, 1.25], ['rock_3_p', 6.8, -1.6, 0.8, 0.3, 1.35], ['rock_3_k', 6.2, 0.9, 0.8, 2.7, 1.3], ['rock_3_q', 5.5, 3.2, 0.8, 4.4, 1.25], ['rock_3_m', 4.5, 5.0, 0.8, 5.8, 1.05],
  ['rock_3_m', 9.6, -2.8, 2.7, 3.1, 1.2], ['rock_3_r', 8.2, 0.5, 2.8, 5.2, 1.2], ['rock_3_p', 6.4, 3.6, 2.7, 2.2, 1.1],
];
const TILE = 5.2;
/** Where the hunters paint: x from, x to, y from, y to. The stone stays smooth under the picture. */
export const ART = [-3.1, -0.2, 0.55, 2.55] as const;
const wave = (a: number, b: number) => Math.sin(a * 2.1 + b * 1.3) * 0.5 + Math.sin(a * 0.9 - b * 2.7 + 1.4) * 0.5;

async function build(): Promise<THREE.BufferGeometry> {
  const pos: number[] = [], uv: number[] = [];
  const v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), e1 = new THREE.Vector3(), e2 = new THREE.Vector3();
  for (const [stones, back] of [[BACK, true], [LEFT, false]] as const) for (const [name, h, along, deep, turn, wide] of stones) {
    const g = await loadProp(name); const s = SIZE[name]; const k = h / s[1];
    const spin = new THREE.Matrix4().makeRotationY(turn);
    g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return;
      const p = m.geometry.getAttribute('position'), ix = m.geometry.getIndex(); const count = ix ? ix.count : p.count;
      for (let i = 0; i < count; i += 3) {
        for (let j = 0; j < 3; j++) {
          const q = v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m.matrixWorld);
          q.set(q.x - s[3] - s[0] / 2, q.y - s[4], q.z - s[5] - s[2] / 2).multiplyScalar(k).applyMatrix4(spin);
          if (back) q.x *= wide; else q.z *= wide;
          q.y -= h * 0.44; // almost half of a boulder sits in the earth
          if (back) q.set(q.x + along, q.y, q.z + FACE - deep); else q.set(q.x + FACE - deep, q.y, q.z + along);
          // hewn: whatever would stand in the room is pressed back into the wall, with a few hollows
          const a = back ? q.x : q.z; const painted = back && a > ART[0] - 0.4 && a < ART[1] + 0.4 && q.y < ART[3] + 0.5;
          const shelf = !back && a > -1.6 && a < 4.4 && q.y > 0.3 && q.y < 2.9;
          const face = FACE - (painted || shelf ? 0 : Math.max(0, wave(a, q.y)) * 0.6);
          if (back) q.z = Math.min(q.z, face); else q.x = Math.min(q.x, face);
        }
        n.crossVectors(e1.subVectors(v[1], v[0]), e2.subVectors(v[2], v[0])); if (n.lengthSq() < 1e-9) continue;
        if (Math.max(v[0].y, v[1].y, v[2].y) < -0.4) continue; // under the ground
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        for (const q of v) { pos.push(q.x, q.y, q.z); if (ay > ax && ay > az) uv.push(q.x / TILE, q.z / TILE); else if (ax > az) uv.push(q.z / TILE, q.y / TILE); else uv.push(q.x / TILE, q.y / TILE); }
      }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
let ready: Promise<THREE.BufferGeometry> | null = null; let done: THREE.BufferGeometry | null = null;
/** Built while the loading screen is up, so the cave is whole from the first frame. */
export const preloadCave = () => (ready ??= build().then((g) => (done = g)));

/** The painting without its board: only the ochre and soot are left, and they fade out at the edges. */
let paint: THREE.Material | null = null;
function artMaterial(): THREE.Material {
  if (paint) return paint;
  const m = new THREE.MeshStandardMaterial({ transparent: true, roughness: 0.95, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -4, opacity: 0 }); paint = m;
  loadImage('caveart').then((img) => {
    const S = 1024; const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const lum = (a[i] * 0.4 + a[i + 1] * 0.5 + a[i + 2] * 0.1) / 255; const x = ((i / 4) % S) / S, y = Math.floor(i / 4 / S) / S;
      const edge = Math.min(1, Math.min(x, 1 - x, y, 1 - y) * 9 + Math.sin(x * 31) * 0.12 + Math.sin(y * 27) * 0.12);
      a[i + 3] = Math.max(0, edge) * 255 * Math.min(0.96, 0.3 + Math.max(0, 0.5 - lum) * 3.4);
    }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; m.map = t; m.opacity = 1; m.needsUpdate = true;
  }).catch(() => {});
  return m;
}

/** Calm grey stone: the painted rock, bleached, so the big facets read first and the cracks second. */
let stone: THREE.MeshStandardMaterial | null = null, stoneHere: Promise<void> | null = null, tone = '#ffffff';
const SAND = '#ffd9a0';
/** Resolves when the stone has its picture. */
export const preloadStone = () => { stoneMaterial(); return stoneHere!; };
function stoneMaterial(): THREE.MeshStandardMaterial {
  if (stone) return stone;
  const m = new THREE.MeshStandardMaterial({ color: '#a39c9c', roughness: 0.95, flatShading: true }); stone = m;
  stoneHere = loadImage('rock').then((img) => {
    const S = 1024; const c = document.createElement('canvas'); c.width = c.height = S; const g = c.getContext('2d')!; g.imageSmoothingQuality = 'high'; g.drawImage(img, 0, 0, S, S);
    const d = g.getImageData(0, 0, S, S), a = d.data;
    for (let i = 0; i < a.length; i += 4) {
      const lum = a[i] * 0.35 + a[i + 1] * 0.5 + a[i + 2] * 0.15; const moss = Math.max(0, a[i + 1] - a[i]) * 1.6; const v = 128 + (lum - 78) * 0.62;
      a[i] = v * 1.02 - moss * 0.9; a[i + 1] = v * 0.98 + moss * 0.15; a[i + 2] = v * 1.0 - moss * 1.5;
    }
    g.putImageData(d, 0, 0); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 8;
    m.map = t; m.bumpMap = t; m.bumpScale = 1.4; m.color.set(tone); m.needsUpdate = true;
  }).catch(() => { stone = null; });
  return m;
}
export function CaveRock({ south = false }: { south?: boolean }) {
  const [geo, setGeo] = useState(done);
  useEffect(() => { let alive = true; if (!geo) preloadCave().then((g) => { if (alive) setGeo(g); }).catch(() => {}); return () => { alive = false; }; }, [geo]);
  const m = useMemo(stoneMaterial, []);
  useEffect(() => { tone = south ? SAND : '#ffffff'; if (m.map) m.color.set(tone); }, [south, m]);
  return geo ? <mesh geometry={geo} material={m} castShadow receiveShadow /> : null;
}
export function CaveArt({ shown }: { shown: boolean }) {
  const [x0, x1, y0, y1] = ART;
  return <mesh position={[(x0 + x1) / 2, (y0 + y1) / 2, FACE + 0.015]} material={artMaterial()} visible={shown} receiveShadow><planeGeometry args={[x1 - x0, y1 - y0]} /></mesh>;
}

/** [model, height, x, bottom, z, turn, stretch x, stretch z]: the boulders that close the cave on the player's side, with a mouth left at the near corner. */
const LID: [string, number, number, number, number, number, number, number][] = [
  ['rock_3_q', 5.6, -4.3, -1.2, 4.6, 0.7, 1.15, 0.95], ['rock_3_m', 5.0, -1.5, -1.1, 5.3, 2.4, 1.05, 0.9], ['rock_3_k', 3.4, 0.3, -0.9, 6.0, 4.1, 1.0, 0.9],
  ['rock_3_r', 5.4, 4.9, -1.2, -4.4, 1.9, 0.9, 1.1], ['rock_3_p', 5.0, 5.3, -1.1, -1.7, 0.4, 0.9, 1.05], ['rock_3_k', 3.5, 6.0, -0.9, 0.2, 5.2, 0.9, 1.0],
  ['rock_3_r', 5.0, -0.2, 3.0, 1.0, 0.9, 1.75, 1.45], ['rock_3_q', 5.4, -2.6, 3.4, -2.4, 3.6, 1.7, 1.7], ['rock_3_m', 3.9, 2.6, 2.75, 2.7, 0.78, 1.7, 1.5], ['rock_3_p', 4.2, 3.0, 3.0, -1.6, 2.2, 1.5, 1.6], ['rock_3_p', 4.2, -1.8, 3.1, 3.2, 5.0, 1.6, 1.5],
];
async function buildLid(): Promise<THREE.BufferGeometry> {
  const pos: number[] = [], uv: number[] = [], v = [new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()], n = new THREE.Vector3(), a = new THREE.Vector3(), b = new THREE.Vector3();
  for (const [name, h, x, y, z, turn, sx, sz] of LID) {
    const g = await loadProp(name), s = SIZE[name], k = h / s[1], spin = new THREE.Matrix4().makeRotationY(turn); g.scene.updateMatrixWorld(true);
    g.scene.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh) return; const p = m.geometry.getAttribute('position'), ix = m.geometry.getIndex(), count = ix ? ix.count : p.count;
      for (let i = 0; i < count; i += 3) {
        for (let j = 0; j < 3; j++) { const q = v[j].fromBufferAttribute(p, ix ? ix.getX(i + j) : i + j).applyMatrix4(m.matrixWorld); q.set(q.x - s[3] - s[0] / 2, q.y - s[4], q.z - s[5] - s[2] / 2).multiplyScalar(k).applyMatrix4(spin); q.set(q.x * sx + x, q.y + y, q.z * sz + z); }
        n.crossVectors(a.subVectors(v[1], v[0]), b.subVectors(v[2], v[0])); if (n.lengthSq() < 1e-9) continue;
        const ax = Math.abs(n.x), ay = Math.abs(n.y), az = Math.abs(n.z);
        for (const q of v) { pos.push(q.x, q.y, q.z); if (ay > ax && ay > az) uv.push(q.x / TILE, q.z / TILE); else if (ax > az) uv.push(q.z / TILE, q.y / TILE); else uv.push(q.x / TILE, q.y / TILE); }
      }
    });
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.computeVertexNormals(); return g;
}
let lid: Promise<THREE.BufferGeometry> | null = null, lidDone: THREE.BufferGeometry | null = null;
/** The same cave with its near side closed. */
export function CaveLid() {
  const [geo, setGeo] = useState(lidDone); const m = useMemo(stoneMaterial, []);
  useEffect(() => { let on = true; if (!geo) (lid ??= buildLid().then((g) => (lidDone = g))).then((g) => { if (on) setGeo(g); }).catch(() => { lid = null; }); return () => { on = false; }; }, [geo]);
  return geo ? <mesh geometry={geo} material={m} castShadow receiveShadow /> : null;
}
