// Moving models for the journeys. Each era's set lives in its own file next to the game (public/pack/era<N>.js)
// and is read only when that era is played; without it the game simply uses its still models.
import { useFrame } from '@react-three/fiber';
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { GLTFLoader, type GLTF } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';
import { clone as skeletonClone } from 'three/examples/jsm/utils/SkeletonUtils.js';
import LIVE from '../assets/live.json';

export const LIVE_SIZE = LIVE as unknown as Record<string, { eras: number[]; size: number[]; act: boolean }>;
export const isLive = (n: string) => n in LIVE_SIZE;
type Pack = Record<string, string>;
const packs = new Map<number, Promise<Pack>>(); const ready = new Map<string, Promise<GLTF>>(); const got = new Set<number>();
const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export function loadPack(era: number): Promise<Pack> {
  if (!packs.has(era)) packs.set(era, new Promise<Pack>((ok, no) => {
    const el = document.createElement('script'); el.src = `${import.meta.env.BASE_URL}pack/era${era}.js`; el.async = true;
    el.onload = () => { const all = (window as unknown as { __legacyPack?: Record<number, Pack> }).__legacyPack; const p = all?.[era]; el.remove(); if (p) { delete all![era]; got.add(era); ok(p); } else no(new Error('empty pack')); };
    el.onerror = () => { el.remove(); no(new Error('no pack')); };
    document.head.appendChild(el);
  }));
  return packs.get(era)!;
}
export const hasPack = (era: number) => got.has(era);
export function loadLive(name: string, era: number): Promise<GLTF> {
  const k = `${era}:${name}`;
  if (!ready.has(k)) ready.set(k, loadPack(era).then((p) => {
    if (!p[name]) throw new Error('no live ' + name);
    const bin = Uint8Array.from(atob(p[name]), (c) => c.charCodeAt(0));
    return loader.parseAsync(bin.buffer, '');
  }));
  return ready.get(k)!;
}
/** Forget the moving models of past ages and the text of their files; both load again when asked. */
export function releaseLive(era: number, live: Set<unknown>) {
  for (const [k, p] of ready) if (+k.split(':')[0] !== era) void p.then((g) => {
    let used = false; g.scene.traverse((o) => { used ||= live.has((o as THREE.Mesh).geometry); });
    if (used || ready.get(k) !== p) return;
    ready.delete(k);
    g.scene.traverse((o) => { const m = o as THREE.SkinnedMesh; if (!m.isMesh) return; const mm = m.material as THREE.MeshStandardMaterial; m.geometry.dispose(); mm.map?.dispose(); mm.dispose(); m.skeleton?.dispose(); });
  }, () => ready.delete(k));
  for (const e of got) if (e !== era && e !== era + 1) { got.delete(e); packs.delete(e); }
}
/** For the little pictures in the cards: from whichever era's set is already here. */
export const loadAnyLive = (name: string) => loadLive(name, LIVE_SIZE[name].eras.find((e) => got.has(e)) ?? LIVE_SIZE[name].eras[0]);
/** The height at which a model still fits its place on the stage. */
export const liveHeight = (n: string, h: number, room = 4.1) => { const [w, y, d] = LIVE_SIZE[n].size; return Math.min(h, (room / Math.max(w, d)) * y); };

export function LiveModel({ name, era, h, p = [0, 0, 0], r = 0, act = false, at = 0 }: { name: string; era: number; h: number; p?: [number, number, number]; r?: number; act?: boolean; at?: number }) {
  const ref = useRef<THREE.Group>(null);
  const an = useRef<{ mixer: THREE.AnimationMixer; idle?: THREE.AnimationAction; act?: THREE.AnimationAction } | null>(null);
  const k = h / LIVE_SIZE[name].size[1];
  useEffect(() => {
    let alive = true;
    loadLive(name, era).then((g) => {
      if (!alive || !ref.current) return;
      const o = skeletonClone(g.scene); const all = LIVE_SIZE[name].size; const big = Math.max(...all) * 0.2;
      o.traverse((q) => { const m = q as THREE.Mesh; if (!m.isMesh) return; m.frustumCulled = false; m.receiveShadow = true; m.geometry.computeBoundingSphere(); m.castShadow = (m as unknown as THREE.SkinnedMesh).isSkinnedMesh || (m.geometry.boundingSphere?.radius ?? 0) * m.getWorldScale(new THREE.Vector3()).x > big; });
      ref.current.clear(); ref.current.add(o);
      const mixer = new THREE.AnimationMixer(o); const clip = (n: string) => { const c = g.animations.find((a) => a.name === n); return c ? mixer.clipAction(c) : undefined; };
      an.current = { mixer, idle: clip('idle'), act: clip('act') };
      an.current.idle?.play(); mixer.update(at); // herds do not chew in step
    }).catch(() => {});
    return () => { alive = false; an.current?.mixer.stopAllAction(); an.current = null; };
  }, [name, era]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    const a = an.current; if (!a?.act) return;
    if (act) { a.act.reset().fadeIn(0.25).play(); a.idle?.fadeOut(0.25); } else if (a.act.isRunning()) { a.act.fadeOut(0.6); a.idle?.reset().fadeIn(0.6).play(); }
  }, [act]);
  useFrame((_, dt) => an.current?.mixer.update(Math.min(dt, 0.06)));
  return <group ref={ref} position={p} rotation={[0, r, 0]} scale={k} />;
}
