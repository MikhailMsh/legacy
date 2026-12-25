// Rigged, animated characters: KayKit Adventurers (CC0, Kay Lousberg). Loaded once, cloned per family member.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { toCreasedNormals } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Character } from '../game/types';
import { isLive, loadAnyLive } from './live';
import { isPacked, playing, propBytes } from './prop-packs';
import { DYES, dress, gearFor, gearKey, type Gear } from './gear';

export type ModelName = 'barbarian' | 'rogue' | 'rogue_hooded' | 'mage' | 'knight' | 'barbarian2' | 'rogue2' | 'rogue_hooded2' | 'mage2' | 'knight2' | 'ranger';
/** Adventurers 2.0 (light rig, no clips of its own) — animated with the 1.0 clips, which drive the same bone names. */
export const V2: ModelName[] = ['barbarian2', 'rogue2', 'rogue_hooded2', 'mage2', 'knight2', 'ranger'];
export const ALL_MODELS: ModelName[] = ['barbarian', 'rogue', 'rogue_hooded', 'mage', 'knight', ...V2];
const MODEL_URLS = import.meta.glob('../assets/models/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlFor = (n: ModelName) => Object.entries(MODEL_URLS).find(([k]) => k.endsWith(`/${n}.glb`))?.[1] ?? `${import.meta.env.BASE_URL}models/${n}.glb`;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<ModelName, Promise<GLTF>>();
export function loadModel(name: ModelName): Promise<GLTF> {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(urlFor(name)));
  return cache.get(name)!;
}
/** KayKit Character Animations 1.1 (CC0): one file of clips for every hero, matched by bone name. */
const ANIM_URL = Object.entries(MODEL_URLS).find(([k]) => k.endsWith('/anims.glb'))![1];
let animFile: Promise<GLTF> | null = null;
const loadAnims = () => (animFile ??= loader.loadAsync(ANIM_URL));
const clipCache = new Map<ModelName, Promise<THREE.AnimationClip[]>>();
export function clipsFor(name: ModelName): Promise<THREE.AnimationClip[]> {
  if (!clipCache.has(name)) clipCache.set(name, Promise.all([loadModel(name), loadAnims()]).then(([g, anims]) => {
    const bones = new Set<string>(); g.scene.traverse((o) => { if ((o as THREE.Bone).isBone) bones.add(o.name); });
    return anims.animations.map((c) => new THREE.AnimationClip(c.name, c.duration, c.tracks.filter((t) => bones.has(t.name.split('.')[0]))));
  }));
  return clipCache.get(name)!;
}
export function preloadModels(onProgress?: (done: number, total: number) => void) {
  const names = ALL_MODELS;
  let done = 0;
  loadAnims().catch(() => null);
  return Promise.all(names.map((n) => loadModel(n).catch(() => null).then(() => { done++; onProgress?.(done, names.length); })));
}

export interface Look3D { model: ModelName; head: ModelName; scale: number; hide: RegExp; tintVariant: number; gear: Gear; /** colour of the hair; −1 is grey */ hair: number }
/**
 * All five KayKit models share one skeleton, so a head from one can sit on the body of another.
 * Heads × bodies × hats × colours give every person a look of their own; the body steps one place
 * along the list each generation, so a child never repeats the parent.
 */
// Two families of models (1.0 and 2.0). Heads and bodies mix only within a family — they share a skeleton.
const POOLS = [
  { mH: ['barbarian', 'knight'], mB: ['barbarian', 'knight', 'rogue'], fH: ['rogue', 'rogue_hooded'], fB: ['rogue', 'mage', 'knight'], elderM: 'mage', elderB: 'mage' },
  { mH: ['barbarian2', 'knight2', 'ranger'], mB: ['barbarian2', 'knight2', 'ranger', 'rogue2'], fH: ['rogue2', 'rogue_hooded2'], fB: ['rogue2', 'rogue_hooded2', 'mage2', 'ranger'], elderM: 'mage2', elderB: 'mage2' },
] as { mH: ModelName[]; mB: ModelName[]; fH: ModelName[]; fB: ModelName[]; elderM: ModelName; elderB: ModelName }[];
/** The young have hair of a living colour, the old are grey. */
const HAIR = ['#6b4228', '#33261f', '#9a5a2e', '#c89a52', '#8a3a20', '#4a3226'];
const EXTRAS = ['Helmet', 'HelmetVisor', 'Mask', 'Quiver'];
const hooded = (m: ModelName) => m.startsWith('rogue_hooded');
export function lookFor(c: Pick<Character, 'sex' | 'look' | 'id'> & Partial<Pick<Character, 'traits' | 'nick' | 'vice'>> & { generation?: number }, age: number, era: number): Look3D {
  const child = age < 14, elder = age >= 58;
  const v = c.look.cloth, hair = elder ? -1 : c.look.hair % HAIR.length;
  const gen = c.generation ?? 0;
  const h1 = c.look.style + c.look.hair * 2 + c.look.skin;
  const h2 = c.look.hair + c.look.cloth * 3 + (c.look.face ?? 0);
  const P = POOLS[(h1 + h2 + gen) % 2]; // the model family alternates too, so parent and child look unlike
  // height by age and sex, so that no grown woman is ever shorter than a child:
  // children 0.5–0.83, teens 0.84–0.88, women 0.9–0.98, men 0.96–1.08, elders a little stooped
  const build = THREE.MathUtils.clamp(c.look.build, 0.9, 1.1);
  const adult = c.sex === 'f' ? 0.9 + (build - 0.9) * 0.4 : 0.96 + (build - 0.9) * 0.6;
  const scale = child ? 0.5 + Math.max(0, age) * 0.024 : age < 18 ? 0.84 + (age - 14) * 0.012 : elder ? adult * 0.96 : adult;
  const capeOff = child || era >= 4 || h2 % 2 === 0;
  const off = (hat: boolean, bear = false) => new RegExp(`(${[...EXTRAS, ...(bear ? [] : ['BearHat']), ...(hat || bear ? [] : ['Hat']), ...(capeOff ? ['Cape'] : [])].join('|')})`);
  if (c.sex === 'f') {
    const head = P.fH[(h1 + gen) % P.fH.length];
    const body = elder ? P.elderB : child ? P.fB[0] : P.fB[(h2 + gen) % P.fB.length];
    return { model: body, head, scale, hide: off(false), tintVariant: v, hair, gear: gearFor(c, age, era, hooded(head)) };
  }
  // boys and youths never get a bearded head
  const young = age < 18;
  const beardless: ModelName[] = P === POOLS[0] ? ['knight', 'knight'] : ['knight2', 'knight2'];
  const head = young ? beardless[(h1 + gen) % 2] : elder && h1 % 2 === 0 ? P.elderM : P.mH[(h1 + gen) % P.mH.length];
  const bare = elder ? (h2 % 2 ? P.elderB : P.mB[0]) : child ? P.mB[0] : P.mB[(h2 + gen) % P.mB.length];
  // bare chests and furs end with the ancient world
  const body: ModelName = era >= 3 && bare.startsWith('barbarian') ? (P === POOLS[0] ? 'rogue' : h1 % 2 ? 'ranger' : 'rogue2') : bare;
  const gear = gearFor(c, age, era, hooded(head));
  // the hunter of the stone age may wear the bear he killed
  if (era === 0 && !young && !elder && head === 'barbarian2') return { model: 'barbarian2', head, scale, hide: off(false, true), tintVariant: v, hair, gear: { ...gear, eyes: undefined } };
  const hat = !child && !gear.hat && era <= 1 && h1 % 3 === 0;
  return { model: body, head, scale, hide: off(hat), tintVariant: v, hair, gear };
}

// ── era recolouring of the shared texture atlas (skin tones are preserved) ──
const ERA_TINT: [number, number, number, number][] = [
  // r, g, b, strength
  [0.55, 0.38, 0.24, 0.55], // furs & leather
  [0.78, 0.66, 0.46, 0.5],  // linen
  [0.92, 0.88, 0.8, 0.5],   // white chitons
  [0, 0, 0, 0],             // medieval: original colours
  [0.3, 0.28, 0.32, 0.5],   // dark wool
  [0.3, 0.45, 0.7, 0.45],   // denim & modern colours
  [0.86, 0.95, 1.0, 0.6],   // white suits
];
const texCache = new Map<string, THREE.Texture>();
function isSkin(r: number, g: number, b: number) {
  const max = Math.max(r, g, b), min = Math.min(r, g, b);
  const l = (max + min) / 2, s = max === min ? 0 : (max - min) / (255 - Math.abs(max + min - 255));
  let h = 0;
  if (max !== min) { if (max === r) h = ((g - b) / (max - min)) % 6; else if (max === g) h = (b - r) / (max - min) + 2; else h = (r - g) / (max - min) + 4; h *= 60; if (h < 0) h += 360; }
  return h >= 10 && h <= 40 && s > 0.2 && s < 0.75 && l > 110 && l < 235;
}
export function eraTexture(base: THREE.Texture, key: string, era: number, variant: number, dye = -1, head = false, hair = 0): THREE.Texture {
  const k = `${key}|${era}|${dye < 0 ? variant : 'd' + dye + (head ? 'h' + hair : '')}`;
  const hit = texCache.get(k); if (hit) return hit;
  const img = base.image as HTMLImageElement | ImageBitmap;
  const cv = document.createElement('canvas'); cv.width = Math.min(512, img.width); cv.height = Math.min(512, img.height); // plain patches of colour: half the size looks the same and takes a quarter of the memory
  const g = cv.getContext('2d', { willReadFrequently: true })!; g.drawImage(img as CanvasImageSource, 0, 0, cv.width, cv.height);
  const t = ERA_TINT[era];
  if (t[3] > 0 || variant || dye >= 0) {
    const H = [1, 3, 5].map((q) => parseInt((hair < 0 ? '#c9c6c0' : HAIR[hair]).slice(q, q + 2), 16));
    const D = dye >= 0 ? DYES[era][dye].map((c) => [1, 3, 5].map((q) => parseInt(c.slice(q, q + 2), 16))) : null;
    const d = g.getImageData(0, 0, cv.width, cv.height); const p = d.data;
    const hueShift = ((variant % 4) - 1.5) * 0.1;
    const put = (i: number, c: number[], q: number, k: number) => { for (let j = 0; j < 3; j++) p[i + j] = Math.min(255, p[i + j] * (1 - k) + c[j] * q * k); };
    const light = (i: number) => (0.3 * p[i] + 0.59 * p[i + 1] + 0.11 * p[i + 2]) / 255;
    const hairL = Math.max(0.05, light((((cv.height / 16) | 0) * cv.width + ((cv.width * 3) / 16 | 0)) * 4));
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], gg = p[i + 1], b = p[i + 2], l = light(i);
      if (D) {
        // every KayKit atlas is a grid of 8 × 8 patches, and the first ones are the same in all: skin, hair, eyes
        const n = i / 4, cx = ((n % cv.width) / cv.width * 8) | 0, cy = (((n / cv.width) | 0) / cv.height * 8) | 0;
        if (cy < 2 && (cx === 0 || cx === 2)) continue;
        if (cy < 2 && cx === 1) { put(i, H, THREE.MathUtils.clamp(0.7 + (l / hairL) * 0.3, 0.7, 1.12), 1); continue; }
        const grey = Math.max(r, gg, b) - Math.min(r, gg, b) <= 26, brown = r >= gg && gg >= b * 0.9;
        // plate armour belongs to the ages of iron: before and after them it is leather, wool or denim
        if (grey) { if (!head && (era < 2 || era > 3) && l > 0.16) put(i, D[1], 0.5 + l, 0.7); } else put(i, D[brown ? 1 : 0], Math.min(1.35, 0.52 + l * 1.05), brown ? 0.62 : 0.86);
        continue;
      }
      if (isSkin(r, gg, b)) continue;
      let nr = r, ng = gg, nb = b;
      if (t[3] > 0) { nr = r * (1 - t[3]) + t[0] * 255 * (0.35 + l) * t[3]; ng = gg * (1 - t[3]) + t[1] * 255 * (0.35 + l) * t[3]; nb = b * (1 - t[3]) + t[2] * 255 * (0.35 + l) * t[3]; }
      p[i] = Math.min(255, nr * (1 + hueShift)); p[i + 1] = Math.min(255, ng); p[i + 2] = Math.min(255, nb * (1 - hueShift));
    }
    g.putImageData(d, 0, 0);
  }
  const tex = new THREE.CanvasTexture(cv);
  tex.colorSpace = THREE.SRGBColorSpace; tex.flipY = base.flipY; tex.magFilter = base.magFilter; tex.minFilter = base.minFilter;
  texCache.set(k, tex);
  return tex;
}

/** Ready-to-use instance: cloned skeleton, era texture, hidden props, normalised height. */
const HEAD_RX = /_Head(_|$)/i;
export function instantiate(gltf: GLTF, name: ModelName, look: Look3D, era: number, headGltf?: GLTF) {
  const root = skeletonClone(gltf.scene) as THREE.Group;
  if (headGltf && look.head !== name) {
    // put another model's head on this body: same rig, so bind it to this skeleton
    let bodyHead: THREE.SkinnedMesh | undefined; let srcHead: THREE.SkinnedMesh | undefined;
    root.traverse((o) => { if (!bodyHead && (o as THREE.SkinnedMesh).isSkinnedMesh && HEAD_RX.test(o.name)) bodyHead = o as THREE.SkinnedMesh; });
    headGltf.scene.traverse((o) => { if (!srcHead && (o as THREE.SkinnedMesh).isSkinnedMesh && HEAD_RX.test(o.name)) srcHead = o as THREE.SkinnedMesh; });
    if (bodyHead && srcHead) {
      const nh = srcHead.clone() as THREE.SkinnedMesh;
      nh.name = srcHead.name;
      nh.userData.model = look.head;
      bodyHead.parent!.add(nh);
      // drive the borrowed head with this body's bones, keeping the head's own bind pose
      const byName = new Map(bodyHead.skeleton.bones.map((b) => [b.name, b]));
      const bones = srcHead.skeleton.bones.map((b) => byName.get(b.name) ?? b);
      nh.bind(new THREE.Skeleton(bones, srcHead.skeleton.boneInverses.map((m) => m.clone())), srcHead.bindMatrix.clone());
      bodyHead.visible = false; bodyHead.name = 'hidden_body_head';
      // hats and helmets belong to the old head; keep them only if the head is from the same model
    }
    root.traverse((o) => { if (/(Hat|Helmet|BearHat|HelmetVisor|Mask)$/.test(o.name)) o.visible = false; });
  }
  root.traverse((o) => {
    if (look.hide.test(o.name)) o.visible = false;
    const m = o as THREE.SkinnedMesh;
    if (m.isMesh) {
      m.castShadow = true; m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      const mat = src.clone();
      if (src.map) mat.map = eraTexture(src.map, (m.userData.model as string) ?? name, era, look.tintVariant, look.gear.dye % DYES[era].length, HEAD_RX.test(o.name), look.hair);
      mat.roughness = 0.8; mat.metalness = 0;
      m.material = mat;
    }
  });
  // normalise: adult ≈ 1.75 units tall
  const box = new THREE.Box3().setFromObject(root);
  const h = box.max.y - box.min.y || 1;
  root.scale.setScalar((1.75 / h) * look.scale);
  return root;
}

// ── one heavy job per frame, so that a window full of faces does not freeze the picture ──
let line = Promise.resolve();
const myFrame = () => (line = line.then(() => new Promise<void>((ok) => { requestAnimationFrame(() => ok()); })));

// ── portraits rendered from the same 3D model, so the UI face is the face you see in the world ──
let pr: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;
const portraitCache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();
export function portraitKey(c: Pick<Character, 'sex' | 'look' | 'id'> & Partial<Pick<Character, 'traits' | 'nick' | 'vice'>>, age: number, era: number) {
  const l = lookFor(c, age, era);
  return `${l.model}+${l.head}|${l.hair}|${era}|${l.tintVariant}|${l.hide.source}|${gearKey({ ...l.gear, hand: undefined, back: undefined })}|${age < 14 ? 'c' : age >= 58 ? 'e' : 'a'}`;
}
export function cachedPortrait(key: string) { return portraitCache.get(key); }
export function renderPortrait(c: Pick<Character, 'sex' | 'look' | 'id'> & Partial<Pick<Character, 'traits' | 'nick' | 'vice'>>, age: number, era: number): Promise<string> {
  const key = portraitKey(c, age, era);
  if (portraitCache.has(key)) return Promise.resolve(portraitCache.get(key)!);
  if (pending.has(key)) return pending.get(key)!;
  const look = lookFor(c, age, era);
  const job = Promise.all([loadModel(look.model), loadModel(look.head), clipsFor(look.model)]).then(async ([gltf, headGltf, clips]) => {
    await myFrame();
    if (!pr) {
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(160, 160); renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight('#fff1d8', '#3a2418', 1.6));
      const key = new THREE.DirectionalLight('#ffd9a8', 2.2); key.position.set(1.5, 2, 2.5); scene.add(key);
      const rim = new THREE.DirectionalLight('#9fc4ff', 1.2); rim.position.set(-2, 1.5, -1.5); scene.add(rim);
      pr = { renderer, scene, cam: new THREE.PerspectiveCamera(30, 1, 0.01, 50) };
    }
    const inst = instantiate(gltf, look.model, { ...look, scale: 1 }, era, headGltf);
    const mixer = new THREE.AnimationMixer(inst);
    const idle = clips.find((a) => a.name === 'Idle_A');
    if (idle) { mixer.clipAction(idle).play(); mixer.update(0.4); }
    await dress(inst, { ...look.gear, hand: undefined, back: undefined }, era).catch(() => null);
    pr.scene.add(inst);
    inst.updateMatrixWorld(true);
    // frame the face: fit the camera to the visible head mesh
    let headMesh: THREE.Object3D | undefined;
    inst.traverse((o) => { if (!headMesh && (o as THREE.Mesh).isMesh && o.visible && HEAD_RX.test(o.name)) headMesh = o; });
    const box = new THREE.Box3();
    if (headMesh) box.setFromObject(headMesh); else box.setFromCenterAndSize(new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(0.6, 0.6, 0.6));
    const size = box.getSize(new THREE.Vector3());
    let center = box.getCenter(new THREE.Vector3());
    // skinned geometry may sit at the origin (2.0 models): frame the head bone instead
    let bone: THREE.Object3D | undefined;
    inst.traverse((o) => { if (!bone && (o as THREE.Bone).isBone && o.name === 'head') bone = o; });
    if (bone) {
      const bp = bone.getWorldPosition(new THREE.Vector3());
      if (Math.abs(bp.y - center.y) > size.y * 0.6) center = bp.add(new THREE.Vector3(0, size.y * 0.42, 0));
    }
    const r = Math.max(size.x, size.y) * 0.62;
    const dist = r / Math.tan((pr.cam.fov * Math.PI) / 360);
    center.y -= size.y * 0.08;
    pr.cam.position.set(center.x + dist * 0.22, center.y + dist * 0.06, center.z + dist);
    pr.cam.lookAt(center);
    pr.renderer.render(pr.scene, pr.cam);
    const url = pr.renderer.domElement.toDataURL('image/png');
    pr.scene.remove(inst);
    // the copy is thrown away: free its bone textures and the hair tucked under its hat (gear.ts)
    const shared = new Set<THREE.BufferGeometry>();
    for (const g of [gltf, headGltf]) g.scene.traverse((o) => { if ((o as THREE.SkinnedMesh).isSkinnedMesh) shared.add((o as THREE.Mesh).geometry); });
    inst.traverse((o) => { const s = o as THREE.SkinnedMesh; if (!s.isSkinnedMesh) return; s.skeleton.dispose(); if (!shared.has(s.geometry)) s.geometry.dispose(); });
    portraitCache.set(key, url);
    pending.delete(key);
    return url;
  });
  pending.set(key, job);
  return job;
}

// ── static props: KayKit (CC0) and vinish.dev (CC BY 4.0). The files carry no textures (scripts/build-props.mjs):
// each KayKit pack shares one atlas here, so hundreds of props use a handful of materials.
const PROP_URLS = import.meta.glob('../assets/props/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const PROP_BY_NAME = new Map(Object.entries(PROP_URLS).map(([k, u]) => [k.split('/').pop()!.replace('.glb', ''), u]));
const ATLAS_URLS = import.meta.glob('../assets/atlas/*.webp', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const texLoader = new THREE.TextureLoader();
const atlasMats = new Map<string, Promise<THREE.MeshStandardMaterial>>();
function atlasMaterial(id: string): Promise<THREE.MeshStandardMaterial> {
  if (!atlasMats.has(id)) atlasMats.set(id, texLoader.loadAsync(Object.entries(ATLAS_URLS).find(([k]) => k.endsWith(`/${id}.webp`))![1]).then((t) => {
    t.colorSpace = THREE.SRGBColorSpace; t.flipY = false; t.wrapS = t.wrapT = THREE.RepeatWrapping; t.anisotropy = 4;
    return new THREE.MeshStandardMaterial({ map: t, roughness: 0.85, metalness: 0, name: id, userData: { atlas: true } });
  }));
  return atlasMats.get(id)!;
}
const SOFT = /^(tree|bush|cloud|hill|mountain|rock_[123]|rocks?_|v_log|v_stump|trunk|resource_lumber)/, ROCKY = /^(tree_bare|tree_dead|rock|mountain|hill|trunk|v_|resource)/;
const propCache = new Map<string, Promise<GLTF>>();
const propDone = new Map<string, GLTF>(), propAge = new Map<string, number>(); // what has arrived, and the age that last asked
export const hasProp = (name: string) => PROP_BY_NAME.has(name); // a packed model has a name here, with an empty address
export const PROP_NAMES = [...PROP_BY_NAME.keys()];
export function loadProp(name: string): Promise<GLTF> {
  propAge.set(name, playing);
  if (!propCache.has(name)) {
    const url = PROP_BY_NAME.get(name);
    const file = isPacked(name) ? propBytes(name).then((b) => loader.parseAsync(b, '')) : url ? loader.loadAsync(url) : Promise.reject(new Error('no prop ' + name));
    propCache.set(name, file.then(async (g) => {
      const jobs: Promise<void>[] = [];
      g.scene.traverse((o) => {
        const m = o as THREE.Mesh; if (!m.isMesh) return;
        const src = m.material as THREE.MeshStandardMaterial;
        if (SOFT.test(name)) m.geometry = toCreasedNormals(m.geometry, ROCKY.test(name) ? 0.75 : Math.PI); // leaves and clouds are round, stones keep only their big edges
        if (src.name.startsWith('atlas:')) jobs.push(atlasMaterial(src.name.slice(6)).then((mm) => { m.material = mm; }));
      });
      await Promise.all(jobs);
      propDone.set(name, g);
      return g;
    }));
    propCache.get(name)!.catch(() => { if (import.meta.env.DEV) console.warn('prop', name); if (isPacked(name)) propCache.delete(name); });
    return propCache.get(name) ?? Promise.reject(new Error('no prop ' + name));
  }
  return propCache.get(name)!;
}
/** Forget what only past ages used. `live` is everything the mounted scene still draws. */
export async function releaseModels(era: number, live: Set<unknown>) {
  for (const [k, t] of texCache) if (+k.split('|')[1] !== era && !live.has(t)) { t.dispose(); texCache.delete(k); }
  const kept = new Set<THREE.Material>();
  for (const name of propCache.keys()) {
    const g = propDone.get(name); if (!g) continue; // still on its way
    const geo: THREE.BufferGeometry[] = [], mats: THREE.Material[] = [];
    g.scene.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) { geo.push(m.geometry); mats.push(m.material as THREE.Material); } });
    if (propAge.get(name) === era || geo.some((x) => live.has(x))) { mats.forEach((x) => kept.add(x)); continue; }
    propCache.delete(name); propDone.delete(name);
    geo.forEach((x) => x.dispose());
    for (const x of mats) if (!x.userData.atlas && !live.has(x)) { (x as THREE.MeshStandardMaterial).map?.dispose(); x.dispose(); }
  }
  for (const [id, p] of atlasMats) {
    const m = await p.catch(() => null);
    if (m && !live.has(m) && !kept.has(m) && [...propCache.keys()].every((n) => propDone.has(n))) { m.map?.dispose(); m.dispose(); atlasMats.delete(id); }
  }
}

/** Load a set of props ahead of time, so a place or an era never appears half-built. */
export function preloadProps(names: Iterable<string>, ms = 6000): Promise<void> {
  const all = Promise.all([...new Set(names)].map((n) => loadProp(n).catch(() => null))).then(() => {});
  return Promise.race([all, new Promise<void>((r) => setTimeout(r, ms))]);
}

// ── little pictures of props for the interface: the icon is the very thing that stands in the house ──
let ic: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.OrthographicCamera } | null = null;
const iconCache = new Map<string, Promise<string>>();
export function propIcon(name: string): Promise<string> {
  if (!iconCache.has(name)) iconCache.set(name, (isLive(name) ? loadAnyLive(name) : loadProp(name)).then(async (g) => {
    await myFrame();
    if (!ic) {
      const renderer = new THREE.WebGLRenderer({ alpha: true, antialias: true, preserveDrawingBuffer: true });
      renderer.setSize(112, 112); renderer.outputColorSpace = THREE.SRGBColorSpace;
      const scene = new THREE.Scene();
      scene.add(new THREE.HemisphereLight('#fff6e4', '#6a5444', 2.1));
      const d = new THREE.DirectionalLight('#fff0d0', 2.4); d.position.set(2, 3, 2.5); scene.add(d);
      ic = { renderer, scene, cam: new THREE.OrthographicCamera(-1, 1, 1, -1, 0.01, 100) };
    }
    const o = isLive(name) ? skeletonClone(g.scene) : g.scene.clone(true); ic.scene.add(o); o.updateMatrixWorld(true);
    const s = new THREE.Box3().setFromObject(o).getBoundingSphere(new THREE.Sphere());
    const r = s.radius * 0.92;
    ic.cam.left = -r; ic.cam.right = r; ic.cam.top = r; ic.cam.bottom = -r; ic.cam.far = s.radius * 8; ic.cam.updateProjectionMatrix();
    ic.cam.position.set(s.center.x + s.radius * 2, s.center.y + s.radius * 1.5, s.center.z + s.radius * 2.6); ic.cam.lookAt(s.center);
    ic.renderer.render(ic.scene, ic.cam);
    const url = ic.renderer.domElement.toDataURL('image/png');
    ic.scene.remove(o);
    o.traverse((q) => { (q as THREE.SkinnedMesh).skeleton?.dispose(); });
    return url;
  }));
  return iconCache.get(name)!;
}
