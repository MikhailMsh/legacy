// The land as one smooth surface: meadows, a river bed with sandy banks, a road that lies flat, hills that rise far behind.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { newMirror, useMirror } from './Mirror';
import { lookTime, terrainMaterial, waterMaterial } from './look';

const H = (x: number, y: number) => { const s = Math.sin(x * 127.1 + y * 311.7) * 43758.5453; return s - Math.floor(s); };
export function noise2(x: number, y: number): number { const i = Math.floor(x), j = Math.floor(y); let u = x - i, v = y - j; u = u * u * (3 - 2 * u); v = v * v * (3 - 2 * v); return (H(i, j) * (1 - u) + H(i + 1, j) * u) * (1 - v) + (H(i, j + 1) * (1 - u) + H(i + 1, j + 1) * u) * v; }
const fbm = (x: number, y: number) => noise2(x, y) * 0.6 + noise2(x * 2.1 + 9, y * 2.1) * 0.28 + noise2(x * 4.3, y * 4.3 + 5) * 0.12;
export const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
export const WATER_Y = -0.24;

/** The land round the house. The river runs in front, the road goes by on the right, hills stand behind both walls. */
export const RIVER = { z: (x: number) => 9.7 + Math.sin(x * 0.27 + 1.2) * 0.75 + Math.sin(x * 0.61) * 0.25, half: 1.55 };
export const ROAD_AT = 7.9;
export type Home = 'river' | 'plain' | 'forest' | undefined;
export function houseLand(era: number, home: Home) {
  const river = home === 'river';
  const hills = [1, 0.55, 0.45, 0.6, 0.3, 0.4, 0.45][era] * (home === 'plain' ? 0.25 : home === 'forest' ? 0.8 : 1), road = era > 0 && era < 6;
  return (x: number, z: number): number => {
    const d = Math.max(Math.abs(x), Math.abs(z)); const wild = smooth(5.6, 9.5, d);
    let h = wild * (fbm(x * 0.23 + 40 + era * 7, z * 0.23) - 0.42) * 0.7;
    const back = -(x + z) * 0.7071; const rise = smooth(10.5, 21, back); h += rise * (1.2 + fbm(x * 0.17 + era * 3, z * 0.17 + 11) * 7.5) * hills;
    if (road) h *= smooth(1.25, 2.6, Math.abs(x - ROAD_AT));
    h = Math.max(h, -0.1); if (river) { const r = Math.abs(z - RIVER.z(x)); h = h * smooth(RIVER.half, RIVER.half + 1.6, r) - 0.95 * (1 - smooth(RIVER.half * 0.35, RIVER.half + 0.75, r)); }
    return h - 0.035;
  };
}
export interface LandProps { color: string; height: (x: number, z: number) => number; sky: string; size?: number; seg?: number; water?: boolean; snow?: boolean; dry?: boolean }
export function Land({ color, height, sky, size = 66, seg = 150, water = true, snow = false, dry = false }: LandProps) {
  const geo = useMemo(() => {
    const g = new THREE.PlaneGeometry(size, size, seg, seg); g.rotateX(-Math.PI / 2); const p = g.getAttribute('position') as THREE.BufferAttribute;
    for (let i = 0; i < p.count; i++) p.setY(i, height(p.getX(i), p.getZ(i)));
    g.computeVertexNormals(); return g;
  }, [height, size, seg]);
  useEffect(() => () => geo.dispose(), [geo]);
  const ground = useMemo(() => terrainMaterial(color, snow, dry), [color, snow, dry]); const mirror = useMemo(newMirror, []); const wet = useMemo(() => waterMaterial(sky, mirror), [sky, mirror]); const face = useRef<THREE.Mesh>(null); useMirror(mirror, WATER_Y, face, water);
  useFrame((_, dt) => { if (water) lookTime.value += Math.min(dt, 0.1); });
  return (
    <>
      <mesh geometry={geo} material={ground} receiveShadow />
      {water && <mesh ref={face} rotation={[-Math.PI / 2, 0, 0]} position={[0, WATER_Y, 0]} material={wet} receiveShadow><planeGeometry args={[size, size]} /></mesh>}
    </>
  );
}
