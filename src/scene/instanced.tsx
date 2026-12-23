// Many copies of one prop in a single draw call, and a biome tint for KayKit ground.
import { useEffect, useRef } from 'react';
import * as THREE from 'three';
import { loadProp } from './models';
import PROP_SIZES from '../assets/prop-sizes.json';

export const SIZE = PROP_SIZES as Record<string, number[]>;
export interface Copy { x: number; z: number; y?: number; rot?: number; h?: number; s?: number }

/** KayKit paints its grass one yellow-green; this swaps just that colour for the colour of the land. */
const tintCache = new Map<string, THREE.Material>();
export function biomeMaterial(src: THREE.Material, color: string): THREE.Material {
  const key = src.uuid + color; const hit = tintCache.get(key); if (hit) return hit;
  const m = (src as THREE.MeshStandardMaterial).clone();
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uLand = { value: new THREE.Color(color) };
    sh.fragmentShader = 'uniform vec3 uLand;\n' + sh.fragmentShader.replace('#include <map_fragment>', `#include <map_fragment>
      { vec3 c = diffuseColor.rgb; float g = step(abs(c.r - c.g), 0.17) * step(c.b, 0.42 * c.g) * step(0.16, c.g);
        diffuseColor.rgb = mix(c, uLand * (0.72 + 0.55 * c.g), g); }`);
  };
  m.customProgramCacheKey = () => 'biome';
  tintCache.set(key, m);
  return m;
}

export function Copies({ name, at, tint, shadow = false, receive = false }: { name: string; at: Copy[]; tint?: string; shadow?: boolean; receive?: boolean }) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    let alive = true; const made: THREE.InstancedMesh[] = [];
    const group = ref.current;
    if (!at.length || !group) return;
    loadProp(name).then((g) => {
      if (!alive) return;
      const m = new THREE.Matrix4(), place = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), v = new THREE.Vector3(), sc = new THREE.Vector3(), col = new THREE.Color();
      const unitH = SIZE[name]?.[1] ?? 1;
      g.scene.updateMatrixWorld(true);
      g.scene.traverse((o) => {
        const mesh = o as THREE.Mesh; if (!mesh.isMesh) return;
        const mm = mesh.material as THREE.Material;
        const im = new THREE.InstancedMesh(mesh.geometry, tint ? biomeMaterial(mm, tint) : mm, at.length);
        at.forEach((c, i) => {
          q.setFromAxisAngle(up, c.rot ?? 0); sc.setScalar(c.s ?? (c.h ? c.h / unitH : 1));
          place.compose(v.set(c.x, c.y ?? 0, c.z), q, sc);
          im.setMatrixAt(i, m.multiplyMatrices(place, mesh.matrixWorld));
          if (tint) { const k = 0.95 + ((Math.sin(c.x * 12.9 + c.z * 78.2) * 43758.5) % 1) * 0.05; im.setColorAt(i, col.setRGB(k, k, k)); }
        });
        im.instanceMatrix.needsUpdate = true; im.castShadow = shadow; im.receiveShadow = receive; im.frustumCulled = false;
        group.add(im); made.push(im);
      });
    }).catch(() => {});
    return () => { alive = false; for (const im of made) { group.remove(im); im.dispose(); } };
  }, [name, at, tint, shadow, receive]);
  return <group ref={ref} />;
}
export function mulberry(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
/** Half the widest side of a prop at a given height: how far its crown reaches. */
export const reach = (name: string, h: number) => { const s = SIZE[name] ?? [1, 1, 1]; return (Math.max(s[0], s[2]) / 2) * (h / Math.max(0.01, s[1])); };
