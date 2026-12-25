// Lets go of what past ages left in the graphics card and in the caches.
// Disposing is safe: three uploads a thing again the next time it is drawn.
import { useThree } from '@react-three/fiber';
import { useEffect } from 'react';
import type * as THREE from 'three';
import { useStore } from '../store';
import { releaseCopies } from './instanced';
import { releaseLive } from './live';
import { releaseModels } from './models';
import { releasePropPacks } from './prop-packs';

type Res = { dispose(): void };
const CALM = 4; // looks in a row (2 s apart) before the new age counts as settled

/** Every geometry, material, texture and skeleton under `root`, hidden things too. */
export function inUse(root: THREE.Object3D, into = new Set<Res>()) {
  const tex = (v: unknown) => { const t = v as THREE.Texture | null; if (t?.isTexture && !t.isRenderTargetTexture) into.add(t); };
  const material = (m: THREE.Material) => {
    into.add(m); Object.values(m).forEach(tex);
    const u = (m as THREE.ShaderMaterial).uniforms; if (u) for (const x of Object.values(u)) [x.value].flat().forEach(tex);
  };
  const s = root as THREE.Scene; tex(s.background); tex(s.environment);
  root.traverse((o) => {
    const m = o as THREE.SkinnedMesh;
    if (m.geometry) into.add(m.geometry);
    if (m.skeleton) into.add(m.skeleton);
    for (const x of [m.material, m.customDepthMaterial, m.customDistanceMaterial].flat()) if (x) material(x);
  });
  return into;
}

export function Release() {
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    let seen = new Set<Res>(), swept = -1, last = -1, calm = 0;
    // remember what has been on the stage; this runs at the turn of an age too, while the old house still stands
    const unsub = useStore.subscribe((s, p) => { if (s.game?.era !== p.game?.era) inUse(scene, seen); });
    const id = setInterval(() => {
      const { game, trip, passing } = useStore.getState();
      inUse(scene, seen);
      if (!game) return;
      calm = game.era === last && !trip && !game.visit && !passing ? calm + 1 : 0; last = game.era;
      if (calm < CALM || swept === game.era) return;
      swept = game.era;
      const live = inUse(scene);
      for (const r of seen) if (!live.has(r)) r.dispose();
      seen = live;
      releaseCopies(live); releaseLive(swept, live); releasePropPacks(swept); void releaseModels(swept, live);
    }, 2000);
    return () => { unsub(); clearInterval(id); };
  }, [scene]);
  return null;
}
