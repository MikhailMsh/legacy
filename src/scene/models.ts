// Rigged, animated characters: KayKit Adventurers (CC0, Kay Lousberg). Loaded once, cloned per family member.
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import type { Character } from '../game/types';

export type ModelName = 'barbarian' | 'rogue' | 'rogue_hooded' | 'mage' | 'knight';
const MODEL_URLS = import.meta.glob('../../public/models/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const urlFor = (n: ModelName) => Object.entries(MODEL_URLS).find(([k]) => k.endsWith(`/${n}.glb`))?.[1] ?? `${import.meta.env.BASE_URL}models/${n}.glb`;
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
const cache = new Map<ModelName, Promise<GLTF>>();
export function loadModel(name: ModelName): Promise<GLTF> {
  if (!cache.has(name)) cache.set(name, loader.loadAsync(urlFor(name)));
  return cache.get(name)!;
}
export function preloadModels(onProgress?: (done: number, total: number) => void) {
  const names = ['barbarian', 'rogue', 'rogue_hooded', 'mage', 'knight'] as ModelName[];
  let done = 0;
  return Promise.all(names.map((n) => loadModel(n).catch(() => null).then(() => { done++; onProgress?.(done, names.length); })));
}

export interface Look3D { model: ModelName; head: ModelName; scale: number; hide: RegExp; tintVariant: number }
/**
 * All five KayKit models share one skeleton, so a head from one can sit on the body of another.
 * Heads × bodies × hats × colours give every person a look of their own; the body steps one place
 * along the list each generation, so a child never repeats the parent.
 */
const M_HEADS: ModelName[] = ['barbarian', 'knight'];
const M_BODIES: ModelName[] = ['barbarian', 'knight', 'rogue'];
const F_HEADS: ModelName[] = ['rogue', 'rogue_hooded'];
const F_BODIES: ModelName[] = ['rogue', 'mage', 'knight'];
export function lookFor(c: Pick<Character, 'sex' | 'look' | 'id'> & { generation?: number }, age: number, era: number): Look3D {
  const child = age < 14, elder = age >= 58;
  const v = c.look.cloth;
  const gen = c.generation ?? 0;
  const h1 = c.look.style + c.look.hair * 2 + c.look.skin;
  const h2 = c.look.hair + c.look.cloth * 3 + (c.look.face ?? 0);
  const scale = child ? 0.5 + age * 0.03 : elder ? 0.95 : (age < 18 ? 0.9 : 1) * c.look.build;
  const capeOff = child || era >= 4 || h2 % 2 === 0;
  if (c.sex === 'f') {
    const head = F_HEADS[(h1 + gen) % 2];
    const body = elder ? 'mage' : child ? 'rogue' : F_BODIES[(h2 + gen) % 3];
    return { model: body, head, scale, hide: new RegExp(`(${['Hat', 'Helmet', ...(capeOff ? ['Cape'] : [])].join('|')})`), tintVariant: v };
  }
  const head = elder && h1 % 2 === 0 ? 'mage' : M_HEADS[(h1 + gen) % 2];
  const body = elder ? (h2 % 2 ? 'mage' : 'barbarian') : child ? 'barbarian' : M_BODIES[(h2 + gen) % 3];
  const hat = !child && era <= 2 && h1 % 3 === 0 && head === 'barbarian';
  return { model: body, head, scale, hide: new RegExp(`(${['Helmet', ...(hat ? [] : ['Hat']), ...(capeOff ? ['Cape'] : [])].join('|')})`), tintVariant: v };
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
export function eraTexture(base: THREE.Texture, key: string, era: number, variant: number): THREE.Texture {
  const k = `${key}|${era}|${variant}`;
  const hit = texCache.get(k); if (hit) return hit;
  const img = base.image as HTMLImageElement | ImageBitmap;
  const cv = document.createElement('canvas'); cv.width = img.width; cv.height = img.height;
  const g = cv.getContext('2d')!; g.drawImage(img as CanvasImageSource, 0, 0);
  const t = ERA_TINT[era];
  if (t[3] > 0 || variant) {
    const d = g.getImageData(0, 0, cv.width, cv.height); const p = d.data;
    const hueShift = ((variant % 4) - 1.5) * 0.1;
    for (let i = 0; i < p.length; i += 4) {
      const r = p[i], gg = p[i + 1], b = p[i + 2];
      if (isSkin(r, gg, b)) continue;
      const l = (0.3 * r + 0.59 * gg + 0.11 * b) / 255;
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
      nh.bind(bodyHead.skeleton, bodyHead.bindMatrix);
      bodyHead.visible = false; bodyHead.name = 'hidden_body_head';
      // hats and helmets belong to the old head; keep them only if the head is from the same model
    }
    root.traverse((o) => { if (/(Hat|Helmet)$/.test(o.name)) o.visible = false; });
  }
  root.traverse((o) => {
    if (look.hide.test(o.name)) o.visible = false;
    const m = o as THREE.SkinnedMesh;
    if (m.isMesh) {
      m.castShadow = true; m.frustumCulled = false;
      const src = m.material as THREE.MeshStandardMaterial;
      const mat = src.clone();
      if (src.map) mat.map = eraTexture(src.map, (m.userData.model as string) ?? name, era, look.tintVariant);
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

// ── portraits rendered from the same 3D model, so the UI face is the face you see in the world ──
let pr: { renderer: THREE.WebGLRenderer; scene: THREE.Scene; cam: THREE.PerspectiveCamera } | null = null;
const portraitCache = new Map<string, string>();
const pending = new Map<string, Promise<string>>();
export function portraitKey(c: Pick<Character, 'sex' | 'look' | 'id'>, age: number, era: number) {
  const l = lookFor(c, age, era);
  return `${l.model}+${l.head}|${era}|${l.tintVariant}|${l.hide.source}|${age < 14 ? 'c' : age >= 58 ? 'e' : 'a'}`;
}
export function cachedPortrait(key: string) { return portraitCache.get(key); }
export function renderPortrait(c: Pick<Character, 'sex' | 'look' | 'id'>, age: number, era: number): Promise<string> {
  const key = portraitKey(c, age, era);
  if (portraitCache.has(key)) return Promise.resolve(portraitCache.get(key)!);
  if (pending.has(key)) return pending.get(key)!;
  const look = lookFor(c, age, era);
  const job = Promise.all([loadModel(look.model), loadModel(look.head)]).then(([gltf, headGltf]) => {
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
    const idle = gltf.animations.find((a) => a.name === 'Idle');
    if (idle) { mixer.clipAction(idle).play(); mixer.update(0.4); }
    pr.scene.add(inst);
    inst.updateMatrixWorld(true);
    // frame the face: fit the camera to the visible head mesh
    let headMesh: THREE.Object3D | undefined;
    inst.traverse((o) => { if (!headMesh && (o as THREE.Mesh).isMesh && o.visible && HEAD_RX.test(o.name)) headMesh = o; });
    const box = new THREE.Box3();
    if (headMesh) box.setFromObject(headMesh); else box.setFromCenterAndSize(new THREE.Vector3(0, 1.4, 0), new THREE.Vector3(0.6, 0.6, 0.6));
    const center = box.getCenter(new THREE.Vector3());
    const size = box.getSize(new THREE.Vector3());
    const r = Math.max(size.x, size.y) * 0.62;
    const dist = r / Math.tan((pr.cam.fov * Math.PI) / 360);
    center.y -= size.y * 0.08;
    pr.cam.position.set(center.x + dist * 0.22, center.y + dist * 0.06, center.z + dist);
    pr.cam.lookAt(center);
    pr.renderer.render(pr.scene, pr.cam);
    const url = pr.renderer.domElement.toDataURL('image/png');
    pr.scene.remove(inst);
    portraitCache.set(key, url);
    pending.delete(key);
    return url;
  });
  pending.set(key, job);
  return job;
}

// ── static props (KayKit Halloween Bits, CC0) ──
const PROP_URLS = import.meta.glob('../../public/props/*.glb', { eager: true, query: '?url', import: 'default' }) as Record<string, string>;
const propCache = new Map<string, Promise<GLTF>>();
export function loadProp(name: string): Promise<GLTF> {
  if (!propCache.has(name)) {
    const url = Object.entries(PROP_URLS).find(([k]) => k.endsWith(`/${name}.glb`))?.[1] ?? `${import.meta.env.BASE_URL}props/${name}.glb`;
    propCache.set(name, loader.loadAsync(url));
  }
  return propCache.get(name)!;
}
