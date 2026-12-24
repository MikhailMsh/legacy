// What makes every hero a person of his own: a hat, an eye patch or glasses, a bag, a thing in the hand, and the dye of the cloth.
// Things come from the person's traits and deeds, the dye from the number; the save file needs nothing.
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { loadProp } from './models';
import { NICK } from '../game/data/heroes';
import type { Character, TraitId } from '../game/types';
import GEAR_URL from '../assets/gear/gear.glb?url';

export interface Gear { hat?: string; eyes?: string; back?: string; hand?: string; dye: number }
/** What a person is known by: the traits, a scar, a name won in a fight, a love of drink and fun, the years of school. */
export type Cause = TraitId | 'scar' | 'fun' | 'school';
type Slot = 'hat' | 'eyes' | 'back' | 'hand';
type Wear = Partial<Record<Slot, [Cause, string][]>>;
const SCAR: [Cause, string][] = [['scar', 'patch']], FUN: [Cause, string] = ['fun', 'mug_full'];
/** Nothing is worn by chance: every thing has its cause, and all of them belong to their age. The first cause that fits wins. */
export const WEAR: Wear[] = [
  { eyes: SCAR, hand: [['brave', 'bow'], ['strong', 'bone_A']] },
  { eyes: SCAR, hand: [['brave', 'bow'], FUN, ['hardy', 'bucket_water']] },
  { eyes: SCAR, hand: [['brave', 'sword_1handed'], FUN, ['wise', 'map_rolled'], ['restless', 'map_rolled']] },
  { eyes: SCAR, back: [['restless', 'satchel']], hand: [['brave', 'sword_1handed'], FUN, ['strong', 'axe_1handed'], ['wise', 'spellbook_closed'], ['curious', 'lantern']] },
  { hat: [['proud', 'tophat'], ['cunning', 'fedora'], ['strong', 'flatcap']], eyes: [...SCAR, ['wise', 'wire'], ['skilled', 'goggles']], back: [['school', 'satchel'], ['restless', 'satchel']], hand: [FUN, ['skilled', 'mallet'], ['curious', 'journal_closed']] },
  { hat: [['cunning', 'fedora']], eyes: [...SCAR, ['brave', 'aviator'], ['wise', 'wire'], ['curious', 'square']], back: [['school', 'backpack'], ['restless', 'rucksack']], hand: [FUN, ['curious', 'journal_closed']] },
  { eyes: [['skilled', 'ski'], ['wise', 'wire']], back: [['school', 'backpack'], ['restless', 'rucksack']], hand: [['skilled', 'handdrill'], ['curious', 'magnifying_glass']] },
];
export const THING: Record<string, string> = { patch: 'Повязка на глазу', bow: 'Лук', bone_A: 'Дубина', bucket_water: 'Ведро', mug_full: 'Кружка', sword_1handed: 'Меч', map_rolled: 'Свиток', axe_1handed: 'Топор', spellbook_closed: 'Книга', lantern: 'Фонарь', satchel: 'Сумка', tophat: 'Цилиндр', flatcap: 'Картуз', wire: 'Очки', goggles: 'Очки мастера', mallet: 'Молоток', journal_closed: 'Дневник', fedora: 'Шляпа', aviator: 'Тёмные очки', square: 'Очки', backpack: 'Рюкзак', rucksack: 'Рюкзак', ski: 'Визор', handdrill: 'Дрель', magnifying_glass: 'Лупа' };
const WHY: Record<Cause, string> = { scar: 'память о ране', fun: 'любит веселье', school: 'ходит в школу', strong: 'за силу', skilled: 'за умелые руки', wise: 'за мудрость', curious: 'за любопытство', kind: 'за доброту', pious: 'за веру', brave: 'за храбрость', proud: 'из гордости', cunning: 'деловой вид', hardy: 'не боится работы', frail: '', restless: 'всегда в пути' };
export const numberOf = (id: string) => { const n = id.match(/\d+/); if (n) return +n[0]; let h = 7; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; return h % 997; };
/** Neighbours by birth never come out alike: the golden ratio spreads them evenly. */
const spread = (n: number, salt: number) => (n * 0.61803399 + salt * 0.37) % 1;
export type Wearer = Pick<Character, 'id'> & Partial<Pick<Character, 'traits' | 'nick' | 'vice'>>;
const causes = (c: Wearer, age: number, era: number): Set<Cause> => {
  if (age < 14) return new Set<Cause>(age >= 7 && era >= 4 ? ['school'] : []);
  const s = new Set<Cause>(c.traits ?? []), nick = (a: keyof typeof NICK) => !!c.nick && NICK[a].includes(c.nick);
  if (nick('scar')) s.add('scar'); if (nick('fight')) s.add('brave'); if (nick('look')) s.add('curious'); if (nick('work')) s.add('skilled'); if (nick('chop')) s.add('strong'); if (nick('cheer') || c.vice) s.add('fun');
  return s;
};
const pick = (c: Wearer, age: number, era: number, hooded: boolean) => {
  const has = causes(c, age, era), out: Partial<Record<Slot, [Cause, string]>> = {};
  for (const slot of ['hat', 'eyes', 'back', 'hand'] as Slot[]) { if (slot === 'hat' && hooded) continue; const f = WEAR[era][slot]?.find(([k]) => has.has(k)); if (f) out[slot] = f; }
  if (out.back) delete out.hand; // one load at a time
  return out;
};
export function gearFor(c: Wearer, age: number, era: number, hooded: boolean): Gear {
  const g: Gear = { dye: Math.floor(spread(numberOf(c.id), 1) * DYES[era].length) };
  for (const [slot, [, item]] of Object.entries(pick(c, age, era, hooded)) as [Slot, [Cause, string]][]) g[slot] = item;
  return g;
}
/** For the card of a person: what he wears and what for. */
export const wearing = (c: Wearer, age: number, era: number, gear: Gear) => (Object.entries(pick(c, age, era, !gear.hat)) as [Slot, [Cause, string]][]).filter(([slot, [, item]]) => gear[slot] === item).map(([slot, [k, item]]) => `${THING[item]}: ${WHY[k]}`);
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
  fedora: HAT(5.7, 0.58, 0.8), flatcap: HAT(6.5, 0.56, 0.8), tophat: HAT(5.4, 0.64),
  aviator: { s: 6.2, p: [0, 0.2, 0.56] }, wire: { s: 6.6, p: [0, 0.22, 0.56] }, square: { s: 5.7, p: [0, 0.24, 0.56] }, goggles: { s: 6.6, p: [0, 0.22, 0.6] }, ski: { s: 5.4, p: [0, 0.12, 0.62] },
  patch: { s: 6.2, p: [0, -9.66, -0.05] },
  backpack: { s: 1.5, p: [0, -0.1, -0.42], r: [0, Math.PI, 0] }, satchel: { s: 1.25, p: [0.36, -0.42, -0.02], r: [0, Math.PI / 2, 0] }, rucksack: { s: 1.05, p: [0, -0.12, -0.42], r: [0, Math.PI, 0] },
};
/** Hair must not come through a hat: all that is above its brim is drawn in under the crown. */
function tuck(inst: THREE.Object3D, hat: THREE.Object3D, head: THREE.Object3D) {
  inst.updateMatrixWorld(true); const inv = head.matrixWorld.clone().invert(), m = new THREE.Matrix4(), v = new THREE.Vector3(), pts: THREE.Vector3[] = [];
  hat.traverse((o) => { const q = o as THREE.Mesh; if (!q.isMesh) return; m.multiplyMatrices(inv, q.matrixWorld); const a = q.geometry.attributes.position; for (let i = 0; i < a.count; i++) pts.push(new THREE.Vector3().fromBufferAttribute(a, i).applyMatrix4(m)); });
  let top = -9, low = 9; for (const p of pts) { top = Math.max(top, p.y); low = Math.min(low, p.y); }
  const crown = new THREE.Box3().setFromPoints(pts.filter((p) => p.y > low + (top - low) * 0.5)), mid = crown.getCenter(new THREE.Vector3()), half = crown.getSize(new THREE.Vector3()).multiplyScalar(0.5);
  const inside = pts.filter((p) => Math.hypot((p.x - mid.x) / half.x, (p.z - mid.z) / half.z) < 1.3); const brim = Math.min(...inside.map((p) => p.y)), soft = 0.1, roof = brim + (top - brim) * 0.7;
  inst.traverse((o) => {
    const h = o as THREE.SkinnedMesh; if (!h.isSkinnedMesh || !h.visible || !/head/i.test(h.name)) return;
    const k = h.skeleton.bones.findIndex((b) => b === head); if (k < 0) return;
    const to = h.skeleton.boneInverses[k].clone().multiply(h.bindMatrix), back = to.clone().invert(), g = h.geometry.clone(), src = g.attributes.position, a = new THREE.Float32BufferAttribute(src.count * 3, 3);
    for (let i = 0; i < src.count; i++) {
      v.fromBufferAttribute(src, i).applyMatrix4(to);
      if (v.y > brim - soft) { const w = Math.min(1, (v.y - brim + soft) / soft), x = v.x - mid.x, z = v.z - mid.z, r = Math.hypot(x / (half.x * 0.88), z / (half.z * 0.88)); if (r > 1) { const f = 1 + (1 / r - 1) * w; v.x = mid.x + x * f; v.z = mid.z + z * f; } v.y = Math.min(v.y, roof); }
      v.applyMatrix4(back); a.setXYZ(i, v.x, v.y, v.z);
    }
    g.setAttribute('position', a); h.geometry = g;
  });
}
/** Puts the things on. The returned hand item is hidden while the hands are busy. */
export async function dress(inst: THREE.Object3D, g: Gear, _era = 0): Promise<THREE.Object3D | null> {
  const bones = new Map<string, THREE.Object3D>(); inst.traverse((o) => { if ((o as THREE.Bone).isBone || /^(head|chest|hand)/.test(o.name)) bones.set(o.name.replace(/[._]/g, ''), o); });
  const put = (thing: THREE.Object3D, bone: string, f?: Fit) => { const b = bones.get(bone); if (!b) return; const at = new THREE.Group(); if (f) { at.scale.set(f.s, f.s * (f.tall ?? 1), f.s); at.position.set(...f.p); if (f.r) at.rotation.set(...f.r); } at.add(thing); at.name = 'gear'; b.add(at); return at; };
  if (g.hat || g.eyes || g.back) { const set = await loadGear(); const take = (n: string) => set.getObjectByName(n)?.clone(); for (const [n, bone] of [[g.hat, 'head'], [g.eyes, 'head'], [g.back, 'chest']] as const) { const t = n && take(n); if (n && t) { const at = put(t, bone, FIT[n]); if (n === g.hat && at) tuck(inst, at, at.parent!); } } }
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
