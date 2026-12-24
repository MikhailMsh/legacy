// What makes every hero a person of his own: a hat, an eye patch or glasses, a bag, a thing in the hand, and the dye of the cloth.
// Everything is chosen by the person's number, so it stays with them for life and needs nothing in the save file.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { loadProp } from './models';
import GEAR_URL from '../assets/gear/gear.glb?url';

export interface Gear { hat?: string; eyes?: string; back?: string; hand?: string; dye: number }
/** What people of each age of life really wore in each era. First the children, then the young, the grown and the old. */
interface Set { m?: string[]; f?: string[]; eyes?: string[]; back?: string[]; hand?: string[] }
const band = (age: number) => (age < 14 ? 0 : age < 30 ? 1 : age < 58 ? 2 : 3);
const PATCH = ['patch'];
export const WEAR: Set[][] = [
  // stone age: furs and bare hands; the bear skin is worn by the hunter himself (models.ts)
  [{}, { hand: ['bow', 'bone_A'], eyes: PATCH }, { hand: ['bow', 'bone_A'], eyes: PATCH }, { eyes: PATCH }],
  // first settlements: field and pasture
  [{ m: ['straw'], f: ['straw'] }, { m: ['straw'], f: ['straw'], hand: ['bow', 'bucket_water'], eyes: PATCH }, { m: ['straw'], f: ['straw'], hand: ['bucket_water', 'mug_full', 'bow'], eyes: PATCH }, { m: ['straw'], f: ['straw'], hand: ['mug_full'], eyes: PATCH }],
  // ancient world: the soldier, the farmer, the man of letters
  [{}, { m: ['greek'], f: ['straw'], hand: ['sword_1handed', 'map_rolled'], eyes: PATCH }, { m: ['greek', 'straw'], f: ['straw'], hand: ['map_rolled', 'sword_1handed', 'mug_full'], eyes: PATCH }, { m: ['straw'], hand: ['map_rolled'], eyes: PATCH }],
  // middle ages
  [{}, { m: ['viking', 'beret'], f: ['beret'], hand: ['sword_1handed', 'axe_1handed', 'spellbook_closed'], back: ['satchel'], eyes: PATCH }, { m: ['viking', 'beret'], f: ['beret'], hand: ['axe_1handed', 'mug_full', 'sword_1handed', 'lantern'], back: ['satchel'], eyes: PATCH }, { m: ['beret'], hand: ['spellbook_closed', 'mug_full', 'lantern'], eyes: PATCH }],
  // industrial age
  [{ m: ['flatcap'], f: ['straw'], back: ['satchel'] }, { m: ['flatcap', 'cowboy', 'bowler'], f: ['straw', 'beret'], eyes: ['goggles'], back: ['satchel'], hand: ['mallet', 'journal_closed'] }, { m: ['tophat', 'bowler', 'flatcap'], f: ['straw', 'beret'], eyes: ['wire', 'patch', 'goggles'], back: ['satchel'], hand: ['lantern', 'mallet', 'journal_closed'] }, { m: ['tophat', 'bowler'], eyes: ['wire'], hand: ['journal_closed', 'magnifying_glass'] }],
  // modern times
  [{ m: ['cap', 'beanie'], f: ['beanie', 'cap', 'bucket'], back: ['backpack'] }, { m: ['cap', 'beanie', 'headphones', 'bucket'], f: ['headphones', 'beanie', 'beret', 'cap'], eyes: ['square', 'aviator', 'heart'], back: ['backpack', 'rucksack'], hand: ['mug_full'] }, { m: ['cap', 'hardhat', 'fedora', 'cowboy'], f: ['bucket', 'beret', 'straw'], eyes: ['aviator', 'wire', 'square'], back: ['satchel', 'rucksack'], hand: ['mug_full', 'journal_closed'] }, { m: ['fedora', 'flatcap'], f: ['beret', 'bucket'], eyes: ['wire'], hand: ['mug_full', 'journal_closed'] }],
  // future: visors and phones instead of hats
  [{ m: ['headphones'], f: ['headphones'], back: ['backpack'] }, { m: ['headphones'], f: ['headphones'], eyes: ['ski'], back: ['backpack', 'rucksack'], hand: ['handdrill'] }, { m: ['hardhat', 'headphones'], f: ['headphones'], eyes: ['ski'], back: ['rucksack'], hand: ['handdrill'] }, { eyes: ['wire'], hand: ['magnifying_glass'] }],
];
/** Share of people who wear each thing: enough to tell them apart, not a carnival. */
const SHARE = { hat: 0.55, eyes: 0.32, patch: 0.12, back: 0.35, hand: 0.42 };
export const numberOf = (id: string) => { const n = id.match(/\d+/); if (n) return +n[0]; let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 997; };
/** Neighbours by birth never come out alike: the golden ratio spreads them evenly. */
const spread = (n: number, salt: number) => (n * 0.61803399 + salt * 0.37) % 1;
const from = <T,>(list: T[], x: number) => list[Math.min(list.length - 1, Math.floor(x * list.length))];
export function gearFor(id: string, sex: 'm' | 'f', age: number, era: number, hooded: boolean): Gear {
  const n = numberOf(id), W = WEAR[era][band(age)]; const g: Gear = { dye: Math.floor(spread(n, 1) * DYES[era].length) };
  if (age < 3) return g;
  const hats = W[sex] ?? [], x = spread(n, 4);
  if (hats.length && !hooded && spread(n, 2) < SHARE.hat) g.hat = from(hats, spread(n * 3 + 1, 3));
  const eyes = W.eyes ? from(W.eyes, spread(n * 5 + 2, 5)) : undefined, shut = g.hat === 'greek' || g.hat === 'viking';
  if (eyes && !shut && !(eyes === 'heart' && sex === 'm') && x < (eyes === 'patch' ? SHARE.patch : age >= 58 ? 0.7 : SHARE.eyes)) g.eyes = eyes;
  if (W.back && spread(n, 6) < (age < 14 ? 0.6 : SHARE.back)) g.back = from(W.back, spread(n * 7 + 3, 7));
  if (W.hand && !g.back && spread(n, 8) < SHARE.hand) g.hand = from(W.hand, spread(n * 11 + 4, 9));
  return g;
}
export const gearKey = (g: Gear) => `${g.hat ?? ''}.${g.eyes ?? ''}.${g.back ?? ''}.${g.hand ?? ''}.${g.dye}`;

/** Cloth of each age: [main, second]. Skin, hair and metal are never dyed. */
export const DYES: [string, string][][] = [
  [['#8a5a34', '#5a4030'], ['#a8875c', '#6b4a32'], ['#6d6a62', '#4a3d33'], ['#9c4a2c', '#5c3a2a'], ['#c4a878', '#7a5a3c'], ['#6f7344', '#5a4632'], ['#4e3a30', '#8a6a48']],
  [['#c9b183', '#8a6a42'], ['#a8432e', '#6e4a30'], ['#3f6a8c', '#8a7046'], ['#c79a34', '#7a5230'], ['#6c8a4a', '#7a6242'], ['#8a4a62', '#6a4c38'], ['#e2d6b8', '#94683c']],
  [['#efe8d6', '#b08a4a'], ['#8e2f4c', '#c49a4c'], ['#2f6f9c', '#d8c08a'], ['#d49a2c', '#8a4a2a'], ['#6f7f3c', '#a87a48'], ['#c4603a', '#7a4a34'], ['#5a4488', '#caa75c']],
  [['#a82a34', '#5c3a28'], ['#2f7044', '#6a4a30'], ['#2c55a0', '#6e5238'], ['#c8942a', '#5a3a2c'], ['#6e3a7c', '#5a4434'], ['#247c80', '#74553a'], ['#7a6a58', '#4c3830']],
  [['#3c4048', '#6a5240'], ['#27406a', '#5a4434'], ['#2f5a44', '#6e4e36'], ['#7a2c38', '#40352e'], ['#8a6844', '#4c3e34'], ['#7c7f86', '#5a4a40'], ['#b89a68', '#5e432e']],
  [['#3c6cb4', '#d8d4cc'], ['#d23c3c', '#3a3e48'], ['#f0b428', '#44505e'], ['#2fa884', '#54483e'], ['#ee7a30', '#3c4860'], ['#8650b8', '#c8c4bc'], ['#30343c', '#b04848'], ['#ec7aa4', '#5a6884']],
  [['#eef2f6', '#3cc0e0'], ['#f08a3c', '#4a5664'], ['#4a5a78', '#7ce0f0'], ['#9a6ae0', '#dfe6ee'], ['#48c090', '#e8eef2'], ['#e05c78', '#48505e'], ['#2c3442', '#f0c040']],
];

let file: Promise<THREE.Group> | null = null;
export const loadGear = () => (file ??= new GLTFLoader().setMeshoptDecoder(MeshoptDecoder).loadAsync(GEAR_URL).then((g) => { g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { const k = m.material as THREE.MeshStandardMaterial; k.vertexColors = true; k.roughness = 0.75; k.metalness = 0; k.side = THREE.DoubleSide; m.castShadow = true; } }); return g.scene; }));
/** How a thing sits: size, then place and tilt on its bone. The heads are one size, so one fit serves all. */
type Fit = { s: number; tall?: number; p: [number, number, number]; r?: [number, number, number] };
const HAT = (s: number, y: number, tall = 1, z = 0, tilt = -0.1): Fit => ({ s, tall, p: [0, y, z], r: [tilt, 0, 0] });
export const FIT: Record<string, Fit> = {
  cap: HAT(6, 0.46, 0.72), beanie: HAT(7.6, 0.44, 0.47), beret: HAT(5, 0.74, 0.9, 0, -0.16), bowler: HAT(5.4, 0.6, 0.8), bucket: HAT(5.6, 0.52, 0.85), cowboy: HAT(5, 0.58, 0.8), fedora: HAT(5.7, 0.58, 0.8), flatcap: HAT(6.5, 0.56, 0.8), straw: HAT(4.6, 0.55, 0.85), tophat: HAT(5.4, 0.64),
  greek: HAT(5.9, -0.5, 0.92, 0, 0), viking: HAT(5.7, -0.12, 0.85, 0, 0), hardhat: HAT(4.6, 0.42, 0.85), headphones: HAT(5.9, 0.02, 0.92, 0, 0),
  aviator: { s: 6.2, p: [0, 0.2, 0.56] }, wire: { s: 6.6, p: [0, 0.22, 0.56] }, square: { s: 5.7, p: [0, 0.24, 0.56] }, heart: { s: 6.2, p: [0, 0.22, 0.56] }, goggles: { s: 6.6, p: [0, 0.22, 0.6] }, ski: { s: 5.4, p: [0, 0.12, 0.62] },
  patch: { s: 6.2, p: [0, -9.66, -0.05] },
  backpack: { s: 1.5, p: [0, -0.1, -0.42], r: [0, Math.PI, 0] }, satchel: { s: 1.25, p: [0.36, -0.42, -0.02], r: [0, Math.PI / 2, 0] }, rucksack: { s: 1.05, p: [0, -0.12, -0.42], r: [0, Math.PI, 0] },
};
/** Berets and caps come in the colours of their age. */
const hatMats = new Map<string, THREE.Material>();
function dyeHat(o: THREE.Object3D, c: string) { if (!hatMats.has(c)) hatMats.set(c, new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, side: THREE.DoubleSide })); o.traverse((q) => { if ((q as THREE.Mesh).isMesh) (q as THREE.Mesh).material = hatMats.get(c)!; }); }
/** Puts the things on. The returned hand item is hidden while the hands are busy. */
export async function dress(inst: THREE.Object3D, g: Gear, era = 0): Promise<THREE.Object3D | null> {
  const bones = new Map<string, THREE.Object3D>(); inst.traverse((o) => { if ((o as THREE.Bone).isBone || /^(head|chest|hand)/.test(o.name)) bones.set(o.name.replace(/[._]/g, ''), o); });
  const put = (thing: THREE.Object3D, bone: string, f?: Fit) => { const b = bones.get(bone); if (!b) return; const at = new THREE.Group(); if (f) { at.scale.set(f.s, f.s * (f.tall ?? 1), f.s); at.position.set(...f.p); if (f.r) at.rotation.set(...f.r); } at.add(thing); at.name = 'gear'; b.add(at); return at; };
  if (g.hat || g.eyes || g.back) { const set = await loadGear(); const take = (n: string) => set.getObjectByName(n)?.clone(); for (const [n, bone] of [[g.hat, 'head'], [g.eyes, 'head'], [g.back, 'chest']] as const) { const t = n && take(n); if (n && t) { if (n === 'beret' || n === 'cap') dyeHat(t, DYES[era][(g.dye + 2) % DYES[era].length][n === 'cap' ? 0 : 1]); put(t, bone, FIT[n]); } } }
  if (!g.hand) return null;
  const prop = (await loadProp(g.hand)).scene.clone(); prop.traverse((o) => { (o as THREE.Mesh).castShadow = true; }); return put(prop, 'handslotr') ?? null;
}

/** Work is done with a tool, a walk with one's own thing, and everything else with empty hands. */
const TOOL: Record<string, string> = { Chopping: 'axe_1handed', Hammering: 'mallet', Pickaxing: 'pickaxe', Sawing: 'saw', Digging: 'shovel' };
/** The tools people work with in an age (see WORK in Character.tsx): the loader keeps them in the file of that age. */
export const TOOL_OF_ERA = (era: number) => [['axe_1handed'], ['shovel'], ['mallet'], ['mallet', 'saw'], ['mallet'], [], []][era];
const OWN = /^(Idle|Walking|Running)/;
export function holdFor(h: { own: THREE.Object3D | null; tools: Map<string, THREE.Object3D | null>; inst: THREE.Object3D }, clip: string) {
  const tool = TOOL[clip]; if (h.own) h.own.visible = OWN.test(clip); for (const [k, o] of h.tools) if (o) o.visible = k === tool;
  if (tool && !h.tools.has(tool)) { h.tools.set(tool, null); dress(h.inst, { dye: 0, hand: tool }).then((o) => { h.tools.set(tool, o); }).catch(() => {}); }
}
