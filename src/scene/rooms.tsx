import { useStore } from '../store';
import { BUILD, EARNED } from './earned';
import { createContext, useContext, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import type { FocusKind } from '../game/types';
import { mat } from './textures';
import {
  Amphora, B, Banner, Barrel, Basket, Bed, Bench, Bookcase, Bush, Candle, Chest, Column, Crate, Cyl, Fern, Fire, P, Pine, Pot,
  GltfProp, PottedPlant, Rock, Rug, Smoke, Sph, Stool, Table, Torch, Tree, Window, latheGeo, Forest, Moss, type V3 } from './kit';

// ───────── station interaction context ─────────
export interface StationApi { hovered: FocusKind | null; setHovered: (k: FocusKind | null) => void; pick: (k: FocusKind) => void }
export const StationCtx = createContext<StationApi>({ hovered: null, setHovered: () => {}, pick: () => {} });

export function St({ k, children }: { k: FocusKind; children: ReactNode }) {
  const api = useContext(StationCtx);
  return (
    <group
      onPointerOver={(e) => { e.stopPropagation(); api.setHovered(k); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { api.setHovered(null); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); api.pick(k); }}
    >
      {children}
    </group>
  );
}

// ───────── shared structure ─────────
function Island({ floor, floorRep = [3, 3], grass = '#4d6b2c', floorColor = '#ffffff', edge = true }: { floor: string; floorRep?: [number, number]; grass?: string; floorColor?: string; edge?: boolean }) {
  return (
    <group>
      <mesh position={[0, -1.3, 0]} receiveShadow material={mat('#ffffff', { map: 'earthside', rep: [3, 1] })}><boxGeometry args={[12.4, 2.6, 12.4]} /></mesh>
      <mesh position={[0, -0.02, 0]} rotation={[-Math.PI / 2, 0, 0]} receiveShadow material={mat(grass, { map: 'grass', rep: [4, 4] })}><planeGeometry args={[12.4, 12.4]} /></mesh>
      <mesh position={[0.1, 0.02, 0.1]} receiveShadow material={mat(floorColor, { map: floor, rep: floorRep })}><boxGeometry args={[10.2, 0.08, 10.2]} /></mesh>
      {edge && [[-5.6, 6.1, 1.2], [-2.1, 6.2, 0.9], [2.4, 6.1, 1.1], [6.1, -4.6, 1.1], [6.15, -0.5, 0.9], [6.1, 3.2, 1.0], [5.9, 6.0, 1.2]].map(([x, z, s], i) => (
        <Rock key={i} p={[x, -0.1, z]} s={[0.55 * s, 0.4 * s, 0.5 * s]} seed={i + 40} color="#857466" />
      ))}
    </group>
  );
}

function Walls({ h = 4, m, trim, top }: { h?: number; m: THREE.Material; trim?: THREE.Material; top?: THREE.Material }) {
  return (
    <group>
      <mesh position={[0, h / 2, -5.15]} castShadow receiveShadow material={m}><boxGeometry args={[10.6, h, 0.3]} /></mesh>
      <mesh position={[-5.15, h / 2, 0.15]} castShadow receiveShadow material={m}><boxGeometry args={[0.3, h, 10.3]} /></mesh>
      {trim && <>
        <B p={[0, 0.12, -4.98]} s={[10.2, 0.24, 0.06]} m={trim} />
        <B p={[-4.98, 0.12, 0.15]} s={[0.06, 0.24, 10.1]} m={trim} />
      </>}
      {top && <>
        <B p={[0, h + 0.08, -5.15]} s={[10.8, 0.16, 0.5]} m={top} />
        <B p={[-5.15, h + 0.08, 0.15]} s={[0.5, 0.16, 10.5]} m={top} />
      </>}
    </group>
  );
}

function RelicShelf({ era }: { era: number }) {
  const z0 = -0.55, z1 = 3.5, len = z1 - z0, zc = (z0 + z1) / 2;
  if (era === 0) return (
    <group>
      {[0.95, 1.85].map((y, i) => <Rock key={y} p={[-4.6, y - 0.12, zc - 0.5 + i * 0.4]} s={[0.45, 0.13, len / 2 + 0.3]} seed={70 + i} color="#8d7b6c" />)}
    </group>
  );
  const styles: Record<number, { c: string; map?: string; metal?: number; glow?: string }> = {
    1: { c: '#8a5a32', map: 'planks' }, 2: { c: '#e7dfcf' }, 3: { c: '#5e3b22', map: 'planks' }, 4: { c: '#3e2416', map: 'planks' },
    5: { c: '#f2efe8' }, 6: { c: '#cfe9f0', glow: '#4fd6e8' },
  };
  const st = styles[era];
  const m = era === 6 ? mat('#bfeaf2', { opacity: 0.55, emissive: '#4fd6e8', ei: 0.35 }) : mat(st.c, { map: st.map, rep: [1, 0.2], rough: era === 2 || era === 5 ? 0.5 : 0.85 });
  return (
    <group>
      {[0.95, 1.85].map((y) => <B key={y} p={[-4.72, y - 0.04, zc]} s={[0.55, 0.07, len]} m={m} />)}
      {era !== 5 && era !== 6 && [z0, z1].map((z) => <B key={z} p={[-4.72, 1.0, z]} s={[0.5, 2.0, 0.07]} m={m} />)}
      {era === 6 && [0.95, 1.85].map((y) => <B key={'g' + y} p={[-4.45, y - 0.08, zc]} s={[0.02, 0.02, len]} m={mat('#4fd6e8', { basic: true })} cast={false} />)}
    </group>
  );
}

function Lantern({ p, c = '#ffcf87', s = 1 }: { p: V3; c?: string; s?: number }) {
  return (
    <group position={p} scale={s}>
      <B p={[0, 0, 0]} s={[0.22, 0.3, 0.22]} m={mat(c, { emissive: c, ei: 2 })} cast={false} />
      <B p={[0, 0.18, 0]} s={[0.28, 0.06, 0.28]} c="#2a2a2a" />
      <B p={[0, -0.18, 0]} s={[0.26, 0.05, 0.26]} c="#2a2a2a" />
      <pointLight color={c} intensity={1.4} distance={5} decay={1.8} />
    </group>
  );
}

// ───────── 0: Cave ─────────
let rayTex: THREE.Texture | null = null;
function rayTexture() {
  if (rayTex) return rayTex;
  const c = document.createElement('canvas'); c.width = 64; c.height = 256;
  const g = c.getContext('2d')!;
  for (let y = 0; y < 256; y++) {
    const fy = Math.pow(1 - y / 256, 0.8) * (y < 20 ? y / 20 : 1);
    const grd = g.createLinearGradient(0, 0, 64, 0);
    grd.addColorStop(0, 'rgba(255,230,170,0)'); grd.addColorStop(0.5, `rgba(255,230,170,${fy})`); grd.addColorStop(1, 'rgba(255,230,170,0)');
    g.fillStyle = grd; g.fillRect(0, y, 64, 1);
  }
  rayTex = new THREE.CanvasTexture(c);
  return rayTex;
}
function SunRays() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { ref.current?.children.forEach((c, i) => { if ((c as THREE.Mesh).isMesh) ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.22 + Math.sin(clock.elapsedTime * 0.5 + i * 1.9) * 0.08; }); });
  const m = () => new THREE.MeshBasicMaterial({ map: rayTexture(), transparent: true, opacity: 0.25, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, side: THREE.DoubleSide });
  return (
    <group ref={ref}>
      {[[2.2, 1.2, 0.5], [1.0, 2.4, 0.8], [3.2, 2.8, 0.35], [0.0, 0.5, 0.6], [1.8, 3.6, 0.45]].map(([x, z, w], i) => (
        <mesh key={i} position={[x + 1.2, 2.4, z + 1.2]} rotation={[0, Math.PI / 4, -0.55]} material={m()}>
          <planeGeometry args={[w, 6]} />
        </mesh>
      ))}
      <pointLight position={[2.5, 2.2, 2.5]} color="#ffdca0" intensity={2.4} distance={9} decay={1.5} />
    </group>
  );
}

export interface Progress { fire: boolean; turn: number; married: boolean; kids: boolean; did: Record<string, boolean> }
function Cave({ pr }: { pr: Progress }) {
  const cliffBack: [number, number, number, number][] = [[-4.4, 1.4, 1.7, 1], [-2.6, 1.6, 1.5, 2], [-0.8, 1.3, 1.6, 3], [1.1, 1.5, 1.5, 4], [3.0, 1.3, 1.6, 5], [4.8, 1.0, 1.3, 6]];
  const cliffLeft: [number, number, number, number][] = [[-3.0, 1.5, 1.5, 7], [-1.2, 1.3, 1.6, 8], [0.7, 1.6, 1.5, 9], [2.6, 1.4, 1.6, 10], [4.4, 1.1, 1.4, 11]];
  return (
    <group>
      <Island floor="dirt" floorRep={[3, 3]} />
      {cliffBack.map(([x, y, s, seed], i) => <P key={'b' + i} d={i}><Rock p={[x, y, -5.5]} s={[s, y * 1.9, 1.2]} seed={seed} color="#a08a78" /></P>)}
      {cliffBack.map(([x, , s, seed], i) => <P key={'bt' + i} d={i + 3}><Rock p={[x + 0.4, 4.3, -5.6]} s={[s * 0.85, 0.8, 1.0]} seed={seed + 20} color="#7d6e62" /></P>)}
      {cliffLeft.map(([z, y, s, seed], i) => <P key={'l' + i} d={i}><Rock p={[-5.5, y, z]} s={[1.2, y * 1.9, s]} seed={seed} color="#a08a78" /></P>)}
      {cliffLeft.map(([z, , s, seed], i) => <P key={'lt' + i} d={i + 3}><Rock p={[-5.6, 4.2, z + 0.3]} s={[1.0, 0.8, s * 0.85]} seed={seed + 30} color="#7d6e62" /></P>)}
      <P d={6}><Rock p={[-4.6, 4.8, -4.6]} s={[1.8, 0.7, 1.8]} seed={77} color="#7a6b5f" /></P>
      {/* moss & hanging roots */}
      {[[-3, 3.9, -4.6], [1.4, 3.6, -4.6], [-4.6, 3.7, 2.2]].map((q, i) => <Moss key={i} p={q as V3} s={0.8} />)}

      {/* hearth: campfire */}
      <St k="hearth">
        <P d={4} position={[0, 0, 0.4]}>
          {Array.from({ length: 9 }, (_, i) => <Rock key={i} p={[Math.cos(i * 0.7) * 0.62, 0.08, Math.sin(i * 0.7) * 0.62]} s={[0.2, 0.15, 0.2]} seed={i + 90} color="#6e655e" />)}
          <Cyl p={[0, 0.12, 0]} r={0.06} h={0.9} c="#3d2a1c" rot={[0, 0.4, Math.PI / 2 - 0.2]} />
          <Cyl p={[0, 0.12, 0]} r={0.06} h={0.9} c="#4a3222" rot={[0, -0.9, Math.PI / 2 - 0.2]} />
          {pr.fire ? <>
            <Sph p={[0, 0.06, 0]} r={0.25} s={[1, 0.3, 1]} m={mat('#ff6a1a', { emissive: '#ff4a00', ei: 1.5 })} />
            <Fire p={[0, 0.08, 0]} s={1.05} intensity={9} dist={14} />
            <Smoke p={[0, 1.4, 0]} s={0.7} />
          </> : <Sph p={[0, 0.04, 0]} r={0.28} s={[1, 0.2, 1]} c="#3a3330" />}
        </P>
        <P d={6}><Cyl p={[1.15, 0.18, 1.2]} r={0.2} h={0.36} c="#5a3c26" /></P>
        <P d={7}><B p={[-1.2, 0.15, 1.2]} s={[0.9, 0.3, 0.35]} m={mat('#5a3c26', { map: 'planks', rep: [0.4, 0.2] })} r={[0, 0.7, 0]} /></P>
      </St>

      {/* craft: hide rack, baskets, spears */}
      <St k="craft">
        {!pr.did.craft && <P d={5}><Rock p={[3.2, 0.25, -3.1]} s={[0.6, 0.35, 0.5]} seed={61} color="#8a7a6c" /></P>}
        {pr.did.craft && <P d={5} position={[3.2, 0, -3.1]}>
          {[-0.8, 0.8].map((x) => <Cyl key={x} p={[x, 0.9, 0]} r={0.05} h={1.8} c="#5a3c26" rot={[0, 0, x > 0 ? -0.08 : 0.08]} />)}
          <Cyl p={[0, 1.75, 0]} r={0.05} h={1.8} c="#5a3c26" rot={[0, 0, Math.PI / 2]} />
          <mesh position={[0, 1.15, 0]} castShadow material={mat('#ffffff', { map: 'fur', side: THREE.DoubleSide })}><planeGeometry args={[1.3, 1.1, 4, 4]} /></mesh>
          <Basket p={[1.2, 0, 0.6]} />
          <Basket p={[-1.1, 0, 0.7]} s={0.8} />
          <Cyl p={[0.2, 0.55, 0.9]} r={0.12} h={0.15} c="#7a2a1a" rot={[0.3, 0, 0]} />
          <Crate p={[1.3, 0, -0.4]} s={0.7} r={0.4} />
        </P>}
      </St>

      {/* lore: painted wall */}
      <St k="lore">
        <P d={6} position={[-1.6, 0, -3.95]}>
          <mesh position={[0, 1.25, -0.15]} rotation={[-0.12, 0, 0.03]} castShadow receiveShadow material={pr.did.lore ? mat('#ffffff', { map: 'caveart' }) : mat('#9a8676', { map: 'rock', flat: true })}><boxGeometry args={[2.4, 2.4, 0.3]} /></mesh>
          <Pot p={[-0.8, 0, 0.5]} s={0.9} c="#9b3a1a" />
          <Pot p={[-0.4, 0, 0.6]} s={0.6} c="#c47a2a" />
          <Rock p={[0.8, 0.2, 0.5]} s={[0.4, 0.25, 0.35]} seed={95} />
        </P>
      </St>

      {/* community: totem */}
      <St k="community">
        {!pr.did.community && <P d={7}><Cyl p={[3.9, 0.3, 2.9]} r={0.3} h={0.6} c="#5a3c26" seg={7} /></P>}
        {pr.did.community && <P d={7} position={[3.9, 0, 2.9]}>
          <mesh position={[0, 1.3, 0]} castShadow material={mat('#ffffff', { map: 'totem', rep: [1, 1.4] })}><cylinderGeometry args={[0.26, 0.32, 2.6, 8]} /></mesh>
          {[-1, 1].map((sx) => <mesh key={sx} position={[sx * 0.5, 2.15, 0]} rotation={[0, 0, sx * -0.35]} castShadow material={mat('#ffffff', { map: 'totem', rep: [0.5, 0.3], flat: true })}><boxGeometry args={[0.7, 0.16, 0.12]} /></mesh>)}
          <Cyl p={[0, 0.05, 0]} r={0.45} h={0.1} c="#6e655e" seg={8} />
          <GltfProp name="skull" p={[0, 2.6, 0.05]} r={[0, 0.5, 0]} h={0.32} />
          {[-1, 1].map((sx) => <B key={sx} p={[sx * 0.45, 1.9, 0]} s={[0.5, 0.12, 0.05]} c="#9b2a1a" r={[0, 0, sx * 0.3]} />)}
        </P>}
      </St>

      {/* beds & life */}
      {pr.married && <P d={8}><B p={[1.1, 0.08, -3.7]} s={[1.8, 0.12, 1.0]} m={mat('#ffffff', { map: 'fur' })} /></P>}
      {pr.kids && <P d={9}><B p={[-3.3, 0.08, -2.4]} s={[1.0, 0.12, 1.7]} m={mat('#c9a77a', { map: 'fur' })} r={[0, 0.2, 0]} /></P>}
      {pr.turn >= 2 && <P d={10} position={[-2.8, 0, 3.8]}>
        <mesh position={[0, 0.7, 0]} rotation={[0, Math.PI / 4, 0]} castShadow material={mat('#b0875a', { map: 'fur', flat: true })}><coneGeometry args={[1.0, 1.5, 4, 1, true]} /></mesh>
        <Cyl p={[0, 1.5, 0]} r={0.03} h={0.6} c="#5a3c26" />
      </P>}
      <GltfProp name="skull" p={[0.7, 0.05, -4.2]} r={[0, 0.9, 0]} h={0.28} />
      <GltfProp name="bone_B" p={[1.1, 0.05, -4.0]} r={[0, 2.2, 0]} s={0.4} />
      {pr.fire && pr.turn >= 1 && <Torch p={[2.6, 2.1, -4.85]} wall />}
      {pr.fire && pr.turn >= 2 && <Torch p={[-4.85, 2.1, -2.4]} />}
      {pr.did.craft && <GltfProp name="bone_A" p={[2.1, 0.05, 1.6]} r={[0, 0.7, 0]} s={0.4} />}
      {pr.did.craft && <GltfProp name="bone_C" p={[-2.0, 0.05, -0.6]} r={[0, 2.1, 0]} s={0.4} />}
      {/* outside */}
      <Pine p={[-8.6, 0, -8.6]} s={1.8} />
      <Pine p={[-4.0, 0, -8.6]} s={1.5} />
      <Pine p={[-8.6, 0, -3.0]} s={1.6} />
      <Pine p={[2.5, 0, -8.6]} s={1.3} />
      <Pine p={[-8.6, 0, 2.6]} s={1.3} />
      <Bush p={[5.6, 0, 5.4]} flowers="#f2d25a" />
      <Bush p={[-5.6, 0, 5.6]} s={1.1} />
      <Fern p={[5.6, 0, -1.6]} />
      <Fern p={[3.0, 0, 5.7]} s={0.8} />
    </group>
  );
}

// ───────── 1: Village ─────────
function Village(_: { pr: Progress }) {
  const wall = mat('#ffffff', { map: 'adobe', rep: [3, 1.2] });
  return (
    <group>
      <Island floor="dirt" />
      <Walls h={3.2} m={wall} />
      {/* thatch roof edges & beams */}
      <B p={[0, 3.45, -5.35]} s={[11.2, 0.5, 1.3]} m={mat('#ffffff', { map: 'thatch', rep: [4, 0.5] })} r={[0.35, 0, 0]} />
      <B p={[-5.35, 3.45, 0.1]} s={[1.3, 0.5, 11]} m={mat('#ffffff', { map: 'thatch', rep: [0.5, 4] })} r={[0, 0, -0.35]} />
      {[-3, -1, 1, 3].map((x, i) => <P key={x} d={i}><Cyl p={[x, 3.15, -2.5]} r={0.09} h={5.2} c="#5a3c26" rot={[Math.PI / 2, 0, 0]} /></P>)}
      {[[-1.5, 2.6, -2.5], [1, 2.5, -2.5]].map((q, i) => <P key={i} d={i + 2} position={q as V3}>{[0, 0.25, -0.2].map((dz, j) => <Cyl key={j} p={[j * 0.15 - 0.15, -0.25, dz]} r={0.05} rt={0.09} h={0.5} c={j % 2 ? '#7a8a3a' : '#9a8a3a'} />)}</P>)}
      <Rug p={[0, 0.07, 0.3]} w={3.4} d={3.0} map="thatch" c="#d8b878" />
      <St k="hearth">
        <P d={3} position={[0, 0, 0.3]}>
          <mesh position={[0, 0.15, 0]} castShadow receiveShadow geometry={latheGeo('hearth1', [[0.45, 0], [0.75, 0], [0.75, 0.25], [0.55, 0.3], [0.45, 0.1]], 20)} material={mat('#9a6a44', { map: 'adobe' })} />
          <Fire p={[0, 0.15, 0]} s={0.85} intensity={7} dist={12} />
          <Smoke p={[0, 1.4, 0]} s={0.6} />
          <Pot p={[0.95, 0, 0.3]} s={0.9} />
        </P>
      </St>
      <St k="craft">
        <P d={4} position={[3.3, 0, -3.2]}>
          <Cyl p={[0, 0.3, 0]} r={0.35} h={0.6} c="#6b4a30" />
          <Cyl p={[0, 0.64, 0]} r={0.45} h={0.08} c="#7a5a3a" />
          <mesh position={[0, 0.85, 0]} geometry={latheGeo('vessel', [[0, 0], [0.2, 0], [0.25, 0.2], [0.15, 0.35], [0, 0.35]], 14)} material={mat('#b0703c')} castShadow />
          <Amphora p={[1.1, 0, 0.3]} c="#b25f32" />
          <Amphora p={[1.3, 0, -0.4]} s={0.8} c="#9b4a2a" />
          <Basket p={[-1.0, 0, 0.5]} />
          <GltfProp name="barrel_small" p={[-1.1, 0, -0.5]} h={0.7} />
          <GltfProp name="box_small" p={[0.4, 0, 1.0]} h={0.45} r={[0, 0.4, 0]} />
        </P>
      </St>
      <St k="lore">
        <P d={5} position={[-2.0, 0, -4.6]}>
          <B p={[0, 0.3, 0.3]} s={[1.6, 0.08, 0.6]} m={mat('#7a5a3a', { map: 'planks', rep: [0.4, 0.2] })} />
          {[-0.6, 0.6].map((x) => <B key={x} p={[x, 0.15, 0.3]} s={[0.1, 0.3, 0.5]} c="#5a3c26" />)}
          {[-0.5, -0.15, 0.2, 0.5].map((x, i) => <B key={x} p={[x, 0.38, 0.3]} s={[0.22, 0.04, 0.28]} c={i % 2 ? '#b0703c' : '#c48a54'} r={[0, i * 0.3, 0]} />)}
          <mesh position={[0, 1.8, 0.02]} material={mat('#ffffff', { map: 'caveart' })}><planeGeometry args={[2.0, 1.3]} /></mesh>
        </P>
      </St>
      <St k="community">
        <P d={6} position={[4.2, 0, 2.6]}>
          {[-0.9, 0.9].map((z) => <Cyl key={z} p={[0, 1.4, z]} r={0.12} h={2.8} c="#6b4a30" />)}
          <B p={[0, 2.85, 0]} s={[0.3, 0.25, 2.3]} c="#5a3c26" />
          <GltfProp name="skull" p={[0.1, 2.98, 0]} r={[0, Math.PI / 2, 0]} h={0.3} />
          {[-0.4, 0, 0.4].map((z, i) => <B key={z} p={[0.05, 2.35, z]} s={[0.02, 0.8, 0.3]} c={['#9b2a1a', '#c9a03a', '#3a5a7a'][i]} />)}
        </P>
      </St>
      <P d={7}><B p={[1.0, 0.1, -4.1]} s={[2.0, 0.15, 1.3]} m={mat('#d8b878', { map: 'thatch' })} /></P>
      <P d={8}><B p={[1.0, 0.22, -4.3]} s={[1.6, 0.1, 0.8]} m={mat('#ffffff', { map: 'fur' })} /></P>
      <P d={9} position={[-0.5, 0, -4.6]}>{[-0.5, 0.5].map((x) => <Cyl key={x} p={[x, 0.9, 0]} r={0.05} h={1.8} c="#5a3c26" />)}<B p={[0, 1.1, 0]} s={[0.9, 1.0, 0.03]} m={mat('#c9a77a', { map: 'fabric' })} /></P>
      <P d={10}><Amphora p={[-3.6, 0, 3.8]} s={1.1} /></P>
      <P d={11}><Pot p={[-3.2, 0, 4.3]} /></P>
      <Window p={[3.4, 2.2, -4.98]} w={0.7} h={0.6} frame="#5a3c26" glow="#ffd49a" ei={1.5} />
      {/* outside: field & trees */}
      {Array.from({ length: 14 }, (_, i) => <Cyl key={i} p={[5.4 + (i % 2) * 0.35, 0.35, -5.0 + i * 0.75]} r={0.04} rt={0.08} h={0.7} c="#c9a03a" cast={false} />)}
      <Tree p={[-8.6, 0, -8.6]} s={1.6} />
      <Tree p={[-3.2, 0, -8.6]} s={1.3} />
      <Pine p={[2.5, 0, -8.6]} s={1.2} />
      <Tree p={[-8.6, 0, 1.6]} s={1.2} />
      <Bush p={[5.7, 0, 5.6]} flowers="#e8e8f0" />
      <Bush p={[-5.6, 0, 5.7]} />
    </group>
  );
}

// ───────── 2: Ancient ─────────
function Ancient(_: { pr: Progress }) {
  const upper = mat('#ffffff', { map: 'plaster', rep: [3, 1] });
  return (
    <group>
      <Island floor="mosaic" floorRep={[2, 2]} grass="#6b7a3a" />
      <Walls h={4} m={upper} top={mat('#e9e1d0')} />
      <B p={[0, 0.65, -4.98]} s={[10.2, 1.3, 0.05]} c="#9b3a22" />
      <B p={[-4.98, 0.65, 0.15]} s={[0.05, 1.3, 10.1]} c="#9b3a22" />
      <B p={[0, 1.33, -4.96]} s={[10.2, 0.08, 0.06]} c="#2f2a26" />
      <B p={[-4.96, 1.33, 0.15]} s={[0.06, 0.08, 10.1]} c="#2f2a26" />
      <mesh position={[-0.4, 2.55, -4.97]} material={mat('#ffffff', { map: 'fresco' })}><planeGeometry args={[3.6, 1.6]} /></mesh>
      <P d={1}><Column p={[4.7, 0, -4.7]} h={4} /></P>
      <P d={2}><Column p={[-4.7, 0, 4.7]} h={4} /></P>
      <St k="hearth">
        <P d={3} position={[0, 0, 0.2]}>
          {[0, 1, 2].map((i) => <Cyl key={i} p={[Math.cos(i * 2.1) * 0.3, 0.45, Math.sin(i * 2.1) * 0.3]} r={0.03} h={0.95} c="#8a6a3a" rot={[Math.sin(i * 2.1) * 0.25, 0, -Math.cos(i * 2.1) * 0.25]} />)}
          <mesh position={[0, 0.95, 0]} castShadow geometry={latheGeo('brazier', [[0, 0], [0.42, 0.18], [0.46, 0.24], [0, 0.12]], 20)} material={mat('#b07a3a', { metal: 0.7, rough: 0.35 })} />
          <Fire p={[0, 1.1, 0]} s={0.7} intensity={5} dist={10} />
        </P>
        <P d={4}><B p={[-1.6, 0.35, 1.6]} s={[0.7, 0.18, 1.8]} m={mat('#a63a2a', { map: 'fabric' })} r={[0, 0.5, 0]} /></P>
        <P d={4}><Table p={[1.3, 0, 1.3]} w={0.8} d={0.8} h={0.45} c="#7a4a2a" /></P>
        <P d={5}><Amphora p={[1.3, 0.5, 1.3]} s={0.35} c="#2f2a26" /></P>
      </St>
      <St k="craft">
        <P d={5} position={[3.3, 0, -3.4]}>
          <Table p={[0, 0, 0]} w={1.6} d={0.8} h={0.8} c="#7a4a2a" />
          <Cyl p={[0, 1.05, 0]} r={0.02} h={0.5} c="#b07a3a" />
          <Cyl p={[0, 1.3, 0]} r={0.015} h={0.8} c="#b07a3a" rot={[0, 0, Math.PI / 2]} />
          {[-0.4, 0.4].map((x) => <Cyl key={x} p={[x, 1.12, 0]} r={0.12} h={0.03} c="#b07a3a" />)}
          {[[1.1, 0.5], [1.3, -0.2], [-1.0, 0.6], [0.9, 1.0]].map(([x, z], i) => <Amphora key={i} p={[x, 0, z]} s={0.9 + (i % 2) * 0.2} c={i % 2 ? '#b25f32' : '#c87a42'} />)}
        </P>
      </St>
      <St k="lore">
        <P d={6} position={[-2.4, 0, -4.7]}>
          <B p={[0, 1.2, 0]} s={[1.8, 2.4, 0.45]} c="#6b4226" />
          {[0.08, 0.78, 1.48, 2.18].map((y) => <B key={y} p={[0, y + 0.1, 0.06]} s={[1.7, 0.05, 0.42]} c="#4e3018" />)}
          {Array.from({ length: 12 }, (_, i) => <Cyl key={i} p={[-0.6 + (i % 4) * 0.4, 0.33 + Math.floor(i / 4) * 0.7, 0.02]} r={0.075} h={0.3} c={i % 3 ? '#cdb487' : '#b89a68'} rot={[Math.PI / 2, 0, 0]} />)}
          <Table p={[0.2, 0, 1.2]} w={1.1} d={0.6} h={0.7} c="#7a4a2a" />
          <Cyl p={[0.2, 0.8, 1.2]} r={0.06} h={0.7} c="#e8d8b0" rot={[0, 0, Math.PI / 2]} />
          <Stool p={[0.2, 0, 1.9]} />
        </P>
      </St>
      <St k="community">
        <P d={7} position={[4.0, 0, 2.8]}>
          <B p={[0, 0.6, 0]} s={[0.6, 1.2, 0.6]} c="#e9e1d0" />
          <Sph p={[0, 1.55, 0]} r={0.25} s={[1, 1.15, 1]} c="#efe8da" />
          <B p={[0, 1.3, 0]} s={[0.45, 0.2, 0.3]} c="#efe8da" />
          <mesh position={[0, 1.78, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat('#6b8a3a')}><torusGeometry args={[0.24, 0.04, 6, 16]} /></mesh>
          <Bench p={[-0.8, 0, -1.2]} c="#e9e1d0" r={Math.PI / 2} />
        </P>
      </St>
      <P d={8}><B p={[1.2, 0.35, -4.2]} s={[2.2, 0.4, 0.9]} m={mat('#efe3c2', { map: 'fabric' })} /></P>
      <P d={9}><PottedPlant p={[-3.8, 0, 4.2]} s={1.4} pot="#b25f32" leaf="#6b8a3a" /></P>
      <P d={10}><PottedPlant p={[0.0, 0, -4.5]} s={1.1} pot="#b25f32" leaf="#6b8a3a" /></P>
      <Window p={[3.1, 2.4, -4.98]} w={1.0} h={1.4} frame="#e9e1d0" glow="#bfe0ff" ei={0.9} />
      <Window p={[-4.98, 2.6, -2.6]} r={Math.PI / 2} w={1.0} h={1.4} frame="#e9e1d0" glow="#bfe0ff" ei={0.9} />
      <Tree p={[-8.6, 0, -8.6]} s={1.4} />
      <Pine p={[-3.0, 0, -8.6]} s={1.6} c="#3a5a30" />
      <Pine p={[1.0, 0, -8.6]} s={1.9} c="#3a5a30" />
      <Tree p={[-8.6, 0, 2.2]} s={1.2} />
      <Bush p={[5.6, 0, 5.4]} flowers="#d85a8a" />
      <Bush p={[5.7, 0, -2.5]} />
    </group>
  );
}

// ───────── 3: Medieval ─────────
function Medieval(_: { pr: Progress }) {
  const plaster = mat('#ffffff', { map: 'plaster', rep: [3, 1] });
  const beam = mat('#4a2c18', { map: 'planks', rep: [0.3, 1] });
  return (
    <group>
      <Island floor="planks" floorRep={[1.8, 1.8]} floorColor="#fff2dc" />
      <Walls h={4.2} m={plaster} />
      {[-4.8, -2.4, 2.4, 4.6].map((x) => <B key={'v' + x} p={[x, 2.1, -4.96]} s={[0.22, 4.2, 0.12]} m={beam} />)}
      {[-2.4, 0, 2.4, 4.8].map((z) => <B key={'vl' + z} p={[-4.96, 2.1, z]} s={[0.12, 4.2, 0.22]} m={beam} />)}
      {[1.3, 4.1].map((y) => <B key={'h' + y} p={[0, y, -4.94]} s={[10.2, 0.2, 0.12]} m={beam} />)}
      {[1.3, 4.1].map((y) => <B key={'hl' + y} p={[-4.94, y, 0.15]} s={[0.12, 0.2, 10.1]} m={beam} />)}
      <B p={[-3.6, 2.7, -4.93]} s={[0.14, 1.9, 0.1]} m={beam} r={[0, 0, 0.75]} />
      <B p={[-4.93, 2.7, 1.2]} s={[0.1, 1.9, 0.14]} m={beam} r={[0.75, 0, 0]} />
      <Rug p={[0.4, 0.07, 0.9]} w={4.2} d={2.8} />
      <St k="hearth">
        <P d={2} position={[0, 0, -4.55]}>
          <B p={[0, 1.2, 0]} s={[2.2, 2.4, 0.9]} m={mat('#ffffff', { map: 'flagstone', rep: [1, 1] })} />
          <B p={[0, 0.65, 0.3]} s={[1.3, 1.1, 0.5]} c="#1a1210" cast={false} />
          <B p={[0, 2.45, 0.1]} s={[2.5, 0.2, 1.1]} c="#6e655e" />
          <B p={[0, 3.6, -0.1]} s={[1.2, 2.4, 0.7]} m={mat('#ffffff', { map: 'flagstone', rep: [0.6, 1] })} />
          <Fire p={[0, 0.15, 0.35]} s={0.8} intensity={8} dist={13} />
          {[-0.25, 0.25].map((x) => <Cyl key={x} p={[x, 0.15, 0.35]} r={0.07} h={0.7} c="#3d2a1c" rot={[Math.PI / 2, 0, 0.3]} />)}
          <Pot p={[0.85, 2.55, 0.1]} s={0.7} c="#6e7f86" />
          <Pot p={[-0.8, 2.55, 0.1]} s={0.8} c="#b8865a" />
        </P>
      </St>
      <P d={3}><GltfProp name="table_long_decorated_A" p={[0.4, 0, 0.9]} r={[0, Math.PI / 2, 0]} h={1.15} /></P>
      <P d={4}><GltfProp name="chair" p={[-0.4, 0, 0.0]} h={0.85} /></P>
      <P d={4}><GltfProp name="chair" p={[1.2, 0, 1.8]} r={[0, Math.PI, 0]} h={0.85} /></P>
      {/* chandelier */}
      <P d={6} position={[0.4, 3.4, 0.9]}>
        <Cyl p={[0, 0.6, 0]} r={0.015} h={1.2} c="#2a2a2a" />
        <mesh rotation={[Math.PI / 2, 0, 0]} material={mat('#3a3a3a', { metal: 0.6, rough: 0.4 })}><torusGeometry args={[0.6, 0.035, 6, 24]} /></mesh>
        {Array.from({ length: 6 }, (_, i) => <Candle key={i} p={[Math.cos(i) * 0.6, 0.02, Math.sin(i) * 0.6]} light={i === 0} />)}
        <pointLight position={[0, -0.2, 0]} color="#ffbf6a" intensity={3} distance={8} decay={1.6} />
      </P>
      <St k="craft">
        <P d={6} position={[-2.5, 0, 3.4]}>
          <mesh position={[0, 0.85, 0]} rotation={[0, Math.PI / 2 - 0.5, 0]} castShadow material={mat('#6b4226')}><torusGeometry args={[0.5, 0.05, 6, 20]} /></mesh>
          {[0, 1, 2, 3].map((i) => <Cyl key={i} p={[0, 0.85, 0]} r={0.015} h={1} c="#6b4226" rot={[i * 0.8, Math.PI / 2 - 0.5, 0]} />)}
          <B p={[0.25, 0.3, 0.4]} s={[1.0, 0.1, 0.3]} c="#5e3b22" r={[0, -0.5, 0]} />
          {[-0.3, 0.6].map((x) => <Cyl key={x} p={[x, 0.3, x * 0.4]} r={0.04} h={0.6} c="#4a2c18" />)}
          <Basket p={[0.9, 0, -0.3]} s={0.8} />
          <Stool p={[-0.6, 0, 0.6]} />
        </P>
      </St>
      <St k="lore">
        <P d={7} position={[-3.6, 0, -4.6]}>
          <Bookcase p={[0, 0, 0]} w={1.5} h={4} c="#4a2c18" />
          <Table p={[1.0, 0, 1.1]} w={1.0} d={0.6} h={0.75} c="#5e3b22" />
          <B p={[1.0, 0.82, 1.1]} s={[0.4, 0.06, 0.3]} c="#7d1f1a" r={[0, 0.3, 0]} />
          <Candle p={[1.35, 0.8, 1.0]} light />
          <Stool p={[1.0, 0, 1.7]} />
        </P>
      </St>
      <St k="community">
        <P d={8} position={[3.4, 0, -4.95]}>
          <B p={[0, 1.15, 0]} s={[1.3, 2.3, 0.15]} m={mat('#6b4226', { map: 'planks', rep: [0.3, 1] })} />
          {[0.5, 1.8].map((y) => <B key={y} p={[0, y, 0.1]} s={[1.3, 0.1, 0.05]} c="#2a2a2a" />)}
          <Sph p={[0.45, 1.15, 0.12]} r={0.05} c="#c9a03a" />
          <Lantern p={[0.95, 2.3, 0.25]} s={0.8} />
          <Barrel p={[-1.0, 0, 0.5]} />
        </P>
      </St>
      <P d={10}><Bed p={[4.0, 0, 0.5]} /></P>
      <P d={11}><Chest p={[4.0, 0, 2.2]} /></P>
      <P d={12}><Barrel p={[2.2, 0, -4.4]} s={0.9} /></P>
      <GltfProp name="shelf_small_candles" p={[1.9, 1.5, -4.82]} h={0.7} />
      <GltfProp name="crates_stacked" p={[4.3, 0, -3.3]} r={[0, 0.3, 0]} h={1.1} />
      <Window p={[-4.98, 2.5, -2.8]} r={Math.PI / 2} w={0.9} h={1.0} />
      <Window p={[-1.6, 2.6, -4.98]} w={0.7} h={0.9} />
      <Tree p={[-8.6, 0, -8.6]} s={1.5} />
      <Pine p={[-3.0, 0, -8.6]} s={1.6} />
      <Pine p={[1.8, 0, -8.6]} s={1.4} />
      <Tree p={[-8.6, 0, 2.0]} s={1.3} />
      <Bush p={[5.6, 0, 5.5]} flowers="#e8586a" />
      <Bush p={[5.7, 0, -1.0]} flowers="#f2d25a" />
      <Bush p={[-4.0, 0, 5.8]} s={0.9} flowers="#b878e8" />
      {/* front steps */}
      {[0, 1, 2].map((i) => <B key={i} p={[1.5, -0.25 - i * 0.25, 5.4 + i * 0.35]} s={[1.6, 0.25, 0.45]} m={mat('#ffffff', { map: 'flagstone' })} />)}
    </group>
  );
}

// ───────── 4: Industrial ─────────
function Clock({ p }: { p: V3 }) {
  const pend = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (pend.current) pend.current.rotation.z = Math.sin(clock.elapsedTime * 2.2) * 0.18; });
  return (
    <group position={p}>
      <B p={[0, 1.1, 0]} s={[0.6, 2.2, 0.4]} m={mat('#4a2414', { map: 'planks', rep: [0.3, 0.6] })} />
      <mesh position={[0, 1.85, 0.21]} material={mat('#f0e6cc')}><circleGeometry args={[0.22, 24]} /></mesh>
      <B p={[0, 1.88, 0.22]} s={[0.02, 0.16, 0.01]} c="#111" />
      <B p={[0.05, 1.85, 0.22]} s={[0.12, 0.02, 0.01]} c="#111" />
      <B p={[0, 1.0, 0.205]} s={[0.4, 1.0, 0.01]} m={mat('#2a1a10', { opacity: 0.5 })} cast={false} />
      <group ref={pend} position={[0, 1.45, 0.15]}>
        <Cyl p={[0, -0.35, 0]} r={0.01} h={0.7} c="#c9a03a" />
        <Cyl p={[0, -0.72, 0]} r={0.09} h={0.02} c="#d6a44a" rot={[Math.PI / 2, 0, 0]} />
      </group>
    </group>
  );
}
function Industrial(_: { pr: Progress }) {
  return (
    <group>
      <Island floor="parquet" floorRep={[2, 2]} grass="#4a5a3a" />
      <Walls h={4.3} m={mat('#ffffff', { map: 'wallpaper', rep: [4, 1.5] })} top={mat('#3e2416')} />
      <B p={[0, 0.6, -4.97]} s={[10.2, 1.2, 0.06]} m={mat('#ffffff', { map: 'bricks', rep: [3, 0.5] })} />
      <B p={[-4.97, 0.6, 0.15]} s={[0.06, 1.2, 10.1]} m={mat('#ffffff', { map: 'bricks', rep: [3, 0.5] })} />
      <B p={[0, 1.22, -4.94]} s={[10.2, 0.08, 0.1]} c="#3e2416" />
      <B p={[-4.94, 1.22, 0.15]} s={[0.1, 0.08, 10.1]} c="#3e2416" />
      <Rug p={[0.4, 0.07, 0.4]} w={3.6} d={3.0} />
      <St k="hearth">
        <P d={2} position={[0.2, 0, -4.5]}>
          <B p={[0, 0.55, 0]} s={[1.1, 1.0, 0.8]} m={mat('#2a2a2a', { metal: 0.6, rough: 0.5 })} />
          <B p={[0, 1.1, 0]} s={[1.2, 0.08, 0.9]} c="#3a3a3a" />
          <B p={[0, 0.5, 0.41]} s={[0.5, 0.4, 0.02]} m={mat('#ff7a2a', { emissive: '#ff5a00', ei: 2.5 })} cast={false} />
          <Cyl p={[0, 2.7, -0.1]} r={0.12} h={3.2} c="#2a2a2a" />
          <pointLight position={[0, 0.6, 0.8]} color="#ff8a3a" intensity={4} distance={7} decay={1.7} />
          <Pot p={[0.3, 1.14, 0]} s={0.8} c="#6e7f86" />
        </P>
        <P d={3} position={[0.2, 0, -2.5]}>
          {[-1.0, 1.0].map((x) => (
            <group key={x} position={[x, 0, 0]} rotation={[0, x > 0 ? -2.6 : 2.6, 0]}>
              <B p={[0, 0.3, 0]} s={[0.8, 0.4, 0.75]} c="#7d1f1a" />
              <B p={[0, 0.75, -0.33]} s={[0.8, 0.9, 0.12]} c="#7d1f1a" />
              {[-1, 1].map((sx) => <B key={sx} p={[sx * 0.4, 0.5, 0]} s={[0.1, 0.35, 0.75]} c="#6a1a16" />)}
            </group>
          ))}
        </P>
      </St>
      <St k="craft">
        <P d={4} position={[3.4, 0, -3.6]}>
          <Table p={[0, 0, 0]} w={1.8} d={0.8} h={0.9} c="#5e3b22" />
          <B p={[-0.6, 1.0, 0]} s={[0.2, 0.15, 0.2]} c="#3a3a3a" />
          {[0.1, 0.4].map((x, i) => <mesh key={x} position={[x, 1.0, 0.1]} rotation={[Math.PI / 2, 0, 0]} material={mat('#b07a3a', { metal: 0.8, rough: 0.3 })}><torusGeometry args={[0.12 - i * 0.04, 0.03, 6, 12]} /></mesh>)}
          <Cyl p={[0.7, 1.15, -0.2]} r={0.02} h={0.5} c="#2a2a2a" />
          <Lantern p={[0.7, 1.4, -0.2]} s={0.6} />
          <GltfProp name="crates_stacked" p={[1.3, 0, 0.8]} r={[0, 0.2, 0]} h={1.0} />
          <GltfProp name="barrel_small_stack" p={[-0.2, 0, 1.0]} h={0.7} />
        </P>
      </St>
      <St k="lore">
        <P d={5} position={[-3.6, 0, -4.6]}>
          <Bookcase p={[0, 0, 0]} w={1.5} h={5} c="#3e2416" />
          <Table p={[1.1, 0, 1.2]} w={1.1} d={0.7} h={0.78} c="#3e2416" />
          <Sph p={[1.2, 1.02, 1.2]} r={0.2} c="#3a6a8a" />
          <Cyl p={[1.2, 0.85, 1.2]} r={0.08} h={0.08} c="#b07a3a" />
        </P>
      </St>
      <St k="community">
        <P d={6} position={[3.8, 0, 2.6]}>
          <Table p={[0, 0, 0]} w={0.9} d={0.9} h={0.75} c="#3e2416" />
          <B p={[0, 0.82, 0]} s={[0.12, 0.12, 0.12]} c="#3e2416" />
          <mesh position={[0.05, 1.05, 0.1]} rotation={[-0.6, 0.5, 0]} material={mat('#d6a44a', { metal: 0.8, rough: 0.25, side: THREE.DoubleSide })}><coneGeometry args={[0.28, 0.5, 16, 1, true]} /></mesh>
          <B p={[-0.2, 0.81, -0.25]} s={[0.4, 0.01, 0.3]} c="#e9e3d2" r={[0, 0.3, 0]} />
          <Stool p={[-0.8, 0, 0.3]} c="#3e2416" />
        </P>
      </St>
      <P d={7}><Clock p={[-1.8, 0, -4.75]} /></P>
      <P d={8}><B p={[4.0, 0.45, 0.4]} s={[0.9, 0.5, 2.0]} c="#4a3a5a" /></P>
      <P d={8}><B p={[4.35, 0.85, 0.4]} s={[0.2, 0.8, 2.0]} c="#4a3a5a" /></P>
      <P d={9}><PottedPlant p={[2.0, 0, -4.6]} s={1.3} pot="#6e7f86" /></P>
      {[[-4.92, 2.4, -1.4], [1.3, 2.4, -4.92]].map((q, i) => <Lantern key={i} p={q as V3} s={0.6} c="#ffe2a8" />)}
      <Window p={[3.3, 2.5, -4.98]} w={1.0} h={1.6} frame="#3e2416" glow="#9fb4c8" ei={0.7} />
      <Window p={[-4.98, 2.6, -3.0]} r={Math.PI / 2} w={0.9} h={1.6} frame="#3e2416" glow="#9fb4c8" ei={0.7} />
      {/* chimney stacks outside */}
      <B p={[-3.5, 4.8, -5.4]} s={[0.8, 1.5, 0.8]} m={mat('#ffffff', { map: 'bricks' })} />
      <Smoke p={[-3.5, 5.6, -5.4]} s={0.9} />
      <GltfProp name="streetlight" p={[6.2, 0, 2.6]} r={[0, -Math.PI / 2, 0]} h={3.2} />
      <Tree p={[-8.6, 0, -8.6]} s={1.3} />
      <Tree p={[-8.6, 0, 1.0]} s={1.2} />
      <Bush p={[5.6, 0, 5.5]} />
      {/* fence */}
      {Array.from({ length: 10 }, (_, i) => <B key={i} p={[6.0, 0.35, -4.5 + i * 1.0]} s={[0.06, 0.7, 0.06]} c="#2a2a2a" />)}
      <B p={[6.0, 0.65, 0]} s={[0.04, 0.04, 9.2]} c="#2a2a2a" />
    </group>
  );
}

// ───────── 5: Modern ─────────
function Modern(_: { pr: Progress }) {
  const screenRef = useRef<THREE.MeshStandardMaterial>(null);
  useFrame(({ clock }) => { if (screenRef.current) screenRef.current.emissiveIntensity = 1.2 + Math.sin(clock.elapsedTime * 3) * 0.15; });
  return (
    <group>
      <Island floor="lightwood" floorRep={[2, 2]} grass="#5a7a3a" />
      <Walls h={4} m={mat('#ffffff', { map: 'painted', rep: [2, 1] })} trim={mat('#f6f2ea')} />
      <mesh position={[-0.4, 2.1, -4.98]} material={mat('#ffffff', { map: 'city', emissive: '#ffffff', ei: 0.35 })}><planeGeometry args={[2.6, 2.4]} /></mesh>
      <B p={[-0.4, 3.35, -4.95]} s={[2.8, 0.1, 0.12]} c="#2a2a2a" />
      <B p={[-0.4, 0.85, -4.95]} s={[2.8, 0.1, 0.12]} c="#2a2a2a" />
      <B p={[-0.4, 2.1, -4.95]} s={[0.06, 2.4, 0.1]} c="#2a2a2a" />
      <Rug p={[0.2, 0.07, 0.6]} w={3.6} d={3.0} map="fabric" c="#8a96a6" />
      <St k="hearth">
        <P d={2} position={[0.2, 0, 0.6]}>
          <GltfProp name="table_medium_long" p={[0, 0, 0]} r={[0, Math.PI / 2, 0]} h={0.78} />
          {[[-0.5, -0.8, 0], [0.5, -0.8, 0], [-0.5, 0.8, Math.PI], [0.5, 0.8, Math.PI]].map(([x, z, r], i) => <GltfProp key={i} name="chair_B" p={[x, 0, z]} r={[0, r, 0]} h={0.9} />)}
          {[-0.5, 0.1, 0.6].map((x) => <Cyl key={x} p={[x, 0.8, 0]} r={0.15} h={0.02} c="#ffffff" />)}
          <PottedPlant p={[0, 0.79, 0.2]} s={0.4} pot="#f0f0f0" />
          <Cyl p={[0, 2.9, 0]} r={0.01} h={1.6} c="#1a1a1a" />
          <mesh position={[0, 2.05, 0]} material={mat('#1a1a1a', { side: THREE.DoubleSide })}><coneGeometry args={[0.35, 0.3, 20, 1, true]} /></mesh>
          <Sph p={[0, 1.95, 0]} r={0.1} m={mat('#fff2c8', { emissive: '#ffd890', ei: 3 })} />
          <pointLight position={[0, 1.8, 0]} color="#ffd59a" intensity={3.5} distance={7} decay={1.6} />
        </P>
      </St>
      <St k="craft">
        <P d={3} position={[-2.6, 0, 3.6]}>
          <Table p={[0, 0, 0]} w={1.5} d={0.7} h={0.75} c="#f2efe8" r={Math.PI / 2} />
          <B p={[0.05, 0.8, 0]} s={[0.35, 0.02, 0.5]} c="#3a3a3a" />
          <mesh position={[-0.1, 0.95, 0]} rotation={[0, 0, 1.25]} material={mat('#3a3a3a')}><boxGeometry args={[0.3, 0.02, 0.5]} /></mesh>
          <mesh position={[-0.08, 0.95, 0]} rotation={[0, Math.PI / 2, 1.25 - Math.PI / 2 + Math.PI / 2]} material={mat('#9fd0ff', { emissive: '#7ab8ff', ei: 1.2 })}><planeGeometry args={[0.45, 0.26]} /></mesh>
          <group position={[0.8, 0, 0]}>
            <Cyl p={[0, 0.25, 0]} r={0.03} h={0.5} c="#2a2a2a" />
            <B p={[0, 0.5, 0]} s={[0.5, 0.1, 0.5]} c="#2f3a4a" />
            <B p={[0.25, 0.85, 0]} s={[0.08, 0.6, 0.5]} c="#2f3a4a" />
          </group>
        </P>
      </St>
      <St k="lore">
        <P d={4} position={[-3.4, 0, -4.6]}>
          <Bookcase p={[-0.6, 0, 0]} w={1.0} h={4} c="#f2efe8" />
          <Table p={[0.9, 0, 0.3]} w={1.4} d={0.7} h={0.75} c="#2f3a4a" />
          <B p={[0.9, 1.15, 0.15]} s={[0.9, 0.55, 0.04]} c="#1a1a1a" />
          <B p={[0.9, 1.15, 0.18]} s={[0.84, 0.49, 0.01]} m={mat('#7ab8ff', { emissive: '#4a90e8', ei: 1.4 })} cast={false} />
          <B p={[0.9, 0.82, 0.4]} s={[0.5, 0.02, 0.15]} c="#e6e6e6" />
        </P>
      </St>
      <St k="community">
        <P d={5} position={[2.6, 0, -4.7]}>
          <B p={[0, 0.3, 0.1]} s={[2.0, 0.5, 0.5]} c="#2a2a2a" />
          <B p={[0, 1.45, -0.05]} s={[1.8, 1.0, 0.06]} c="#111111" />
          <mesh position={[0, 1.45, -0.01]}><planeGeometry args={[1.7, 0.92]} /><meshStandardMaterial ref={screenRef} color="#3a6ab8" emissive="#3a7ad8" emissiveIntensity={1.2} /></mesh>
          <GltfProp name="couch_pillows" p={[0, 0, 2.6]} r={[0, Math.PI, 0]} h={0.6} />
          <GltfProp name="table_low" p={[0, 0, 1.5]} h={0.32} />
        </P>
      </St>
      <P d={6}><PottedPlant p={[1.2, 0, -4.4]} s={1.6} pot="#f0f0f0" leaf="#2f6a35" /></P>
      <P d={7}><PottedPlant p={[-3.8, 0, 4.4]} s={1.2} pot="#2f3a4a" /></P>
      <GltfProp name="lamp_standing" p={[4.3, 0, 1.0]} h={1.8} />
      <pointLight position={[4.3, 1.6, 1.0]} color="#ffd59a" intensity={2} distance={5} />
      {/* the street outside */}
      <GltfProp name="streetlight" p={[6.2, 0, 3.0]} r={[0, -Math.PI / 2, 0]} h={3.4} />
      <GltfProp name="car_sedan" p={[7.4, 0, -1.0]} r={[0, 0, 0]} h={1.3} />
      <GltfProp name="bench" p={[6.0, 0, 0.6]} r={[0, -Math.PI / 2, 0]} h={0.8} />
      <GltfProp name="firehydrant" p={[6.1, 0, -3.4]} h={0.7} />
      <GltfProp name="building_B_withoutBase" p={[-2.0, 0, -11.5]} h={9} />
      <GltfProp name="building_D_withoutBase" p={[-11.5, 0, -2.5]} r={[0, Math.PI / 2, 0]} h={11} />
      <Pine p={[-8.6, 0, -8.6]} s={1.5} />
      <Tree p={[-8.6, 0, 1.0]} s={1.3} />
      <Tree p={[1.6, 0, -8.6]} s={1.2} />
      <Bush p={[5.6, 0, 5.4]} flowers="#ffffff" />
      <Bush p={[5.7, 0, -3.0]} s={0.9} />
    </group>
  );
}

// ───────── 6: Future ─────────
function Holo({ p }: { p: V3 }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) { ref.current.rotation.y = clock.elapsedTime * 0.6; ref.current.position.y = 1.55 + Math.sin(clock.elapsedTime * 1.5) * 0.05; } });
  return (
    <group position={p}>
      <Cyl p={[0, 0.45, 0]} r={0.35} rt={0.55} h={0.9} c="#cfd8de" />
      <Cyl p={[0, 0.91, 0]} r={0.6} h={0.04} m={mat('#4fd6e8', { basic: true })} cast={false} />
      <group ref={ref} position={[0, 1.55, 0]}>
        <mesh material={mat('#6fe8ff', { basic: true, opacity: 0.55 })}><icosahedronGeometry args={[0.38, 1]} /></mesh>
        <mesh material={new THREE.MeshBasicMaterial({ color: '#bff6ff', wireframe: true, transparent: true, opacity: 0.8, toneMapped: false })}><icosahedronGeometry args={[0.46, 1]} /></mesh>
        <mesh rotation={[Math.PI / 2.4, 0, 0]} material={mat('#6fe8ff', { basic: true, opacity: 0.6 })}><torusGeometry args={[0.65, 0.012, 6, 48]} /></mesh>
      </group>
      <pointLight position={[0, 1.6, 0]} color="#5fe0ff" intensity={3} distance={6} />
    </group>
  );
}
function Drone() {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    const t = clock.elapsedTime * 0.35;
    if (ref.current) { ref.current.position.set(Math.cos(t) * 2.6 + 0.4, 3.0 + Math.sin(t * 3) * 0.15, Math.sin(t) * 2.2 + 0.6); ref.current.rotation.y = -t; }
  });
  return (
    <group ref={ref}>
      <Sph p={[0, 0, 0]} r={0.16} s={[1, 0.6, 1]} c="#e8eef2" />
      <Sph p={[0, -0.02, 0.13]} r={0.05} m={mat('#4fd6e8', { basic: true })} />
      {[0, 1, 2, 3].map((i) => <Cyl key={i} p={[Math.cos(i * 1.57 + 0.78) * 0.25, 0.04, Math.sin(i * 1.57 + 0.78) * 0.25]} r={0.08} h={0.015} m={mat('#9fefff', { basic: true, opacity: 0.6 })} cast={false} />)}
    </group>
  );
}
function Future(_: { pr: Progress }) {
  const glow = mat('#4fd6e8', { basic: true });
  return (
    <group>
      <Island floor="floorfuture" floorRep={[2.5, 2.5]} grass="#3f6a4a" />
      <Walls h={4.4} m={mat('#ffffff', { map: 'panel', rep: [3, 1] })} />
      {[0.15, 3.3].map((y) => <B key={y} p={[0, y, -4.97]} s={[10.2, 0.05, 0.03]} m={glow} cast={false} />)}
      {[0.15, 3.3].map((y) => <B key={'l' + y} p={[-4.97, y, 0.15]} s={[0.03, 0.05, 10.1]} m={glow} cast={false} />)}
      <mesh position={[0.0, 2.1, -4.98]} material={mat('#ffffff', { map: 'stars', emissive: '#ffffff', ei: 0.6 })}><circleGeometry args={[1.5, 48]} /></mesh>
      <mesh position={[0.0, 2.1, -4.96]} material={mat('#cfd8de', { metal: 0.5, rough: 0.3 })}><torusGeometry args={[1.55, 0.12, 10, 48]} /></mesh>
      <St k="hearth">
        <P d={2} position={[0, 0, 0.4]}>
          <Cyl p={[0, 0.2, 0]} r={0.95} h={0.4} c="#e8eef2" seg={32} />
          <Cyl p={[0, 0.41, 0]} r={0.85} h={0.02} c="#3f6a35" seg={32} />
          <Cyl p={[0, 0.42, 0]} r={0.97} h={0.03} m={glow} cast={false} seg={32} />
          <Cyl p={[0, 0.9, 0]} r={0.07} rt={0.05} h={1.0} c="#6a4a3a" />
          {[[0, 1.6, 0, 0.5], [0.35, 1.35, 0.1, 0.35], [-0.3, 1.4, -0.1, 0.38]].map(([x, y, z, r], i) => (
            <mesh key={i} geometry={undefined} position={[x, y, z]} scale={r} material={mat('#ff9fd0', { emissive: '#ff6fb0', ei: 0.6, flat: true })} castShadow><icosahedronGeometry args={[1, 1]} /></mesh>
          ))}
          <Sparkles count={30} scale={[2, 1.6, 2]} position={[0, 1.4, 0]} size={3} speed={0.3} color="#ffb8e0" />
        </P>
      </St>
      <St k="craft">
        <P d={3} position={[3.3, 0, -3.9]}>
          <B p={[0, 1.0, 0]} s={[1.6, 2.0, 0.9]} c="#e8eef2" />
          <B p={[0, 1.0, 0.46]} s={[0.9, 0.6, 0.02]} m={mat('#0c1a24')} cast={false} />
          <B p={[0, 1.0, 0.47]} s={[0.7, 0.04, 0.01]} m={glow} cast={false} />
          <B p={[0, 2.02, 0]} s={[1.6, 0.04, 0.9]} m={glow} cast={false} />
          <Sph p={[0, 0.85, 0.5]} r={0.12} m={mat('#ffcf6a', { emissive: '#ffb02e', ei: 2 })} />
        </P>
      </St>
      <St k="lore"><P d={4}><Holo p={[-2.4, 0, -3.2]} /></P></St>
      <St k="community">
        <P d={5} position={[4.1, 0, 2.6]} rotation={[0, -Math.PI / 4, 0]}>
          <mesh position={[0, 1.4, 0]} material={mat('#cfd8de', { metal: 0.5, rough: 0.3 })} castShadow><torusGeometry args={[1.0, 0.12, 12, 40]} /></mesh>
          <mesh position={[0, 1.4, 0]} material={mat('#6fb8ff', { basic: true, opacity: 0.45, side: THREE.DoubleSide })}><circleGeometry args={[0.92, 40]} /></mesh>
          <B p={[0, 0.15, 0]} s={[1.4, 0.3, 0.6]} c="#e8eef2" />
          <pointLight position={[0, 1.4, 0.4]} color="#6fb8ff" intensity={2.5} distance={6} />
        </P>
      </St>
      {[[-1.2, 3.8], [2.6, 3.6]].map(([x, z], i) => (
        <P key={i} d={6 + i} position={[x, 0, z]}>
          <mesh position={[0, 0.5, 0]} castShadow material={mat('#e8eef2')} scale={[0.5, 0.55, 0.5]}><sphereGeometry args={[1, 20, 14, 0, Math.PI * 2, 0, Math.PI / 1.6]} /></mesh>
          <Cyl p={[0, 0.06, 0]} r={0.3} h={0.12} m={glow} cast={false} />
        </P>
      ))}
      <P d={8}><PottedPlant p={[2.0, 0, -4.5]} s={1.5} pot="#e8eef2" leaf="#2f8a5a" /></P>
      <P d={9}><PottedPlant p={[-3.8, 0, 4.4]} s={1.2} pot="#e8eef2" leaf="#2f8a5a" /></P>
      <Drone />
      {/* outside: glowing spires */}
      {[[-7, -6.5, 5], [-3, -7.2, 6.5], [2, -7, 4], [-7.3, 1.5, 3.5]].map(([x, z, h], i) => (
        <group key={i} position={[x, 0, z]}>
          <Cyl p={[0, h / 2, 0]} r={0.35} rt={0.12} h={h} c="#dfe8ee" />
          <Sph p={[0, h + 0.1, 0]} r={0.15} m={glow} />
        </group>
      ))}
      {/* the colony outside: solar fields, wind and landers */}
      <GltfProp name="solarpanel" p={[6.6, 0, 3.2]} r={[0, -Math.PI / 2, 0]} h={1.2} />
      <GltfProp name="solarpanel" p={[6.6, 0, 1.2]} r={[0, -Math.PI / 2, 0]} h={1.2} />
      <GltfProp name="windturbine_tall" p={[-9.5, 0, -8.5]} h={9} />
      <GltfProp name="lander_A" p={[9.5, 0, -5.5]} r={[0, 0.6, 0]} h={1.8} />
      <GltfProp name="cargo_A_stacked" p={[7.2, 0, -7.0]} h={1.0} />
      <GltfProp name="basemodule_A" p={[-1.5, 0, -11.5]} h={4} />
      <GltfProp name="lights" p={[6.0, 0, 5.6]} h={1.6} />
      <Bush p={[5.6, 0, 5.5]} c="#2f8a5a" flowers="#7ff0ff" />
      <Bush p={[5.7, 0, -2.0]} c="#2f8a5a" />
    </group>
  );
}

/** Grows a newly earned thing into the room with a springy ease and a burst of sparks. */
function PopIn({ children, p }: { children: ReactNode; p: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(0);
  const sp = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    if (!ref.current) return;
    t.current += dt;
    const k = Math.min(1, t.current / 0.7);
    const c1 = 1.70158, c3 = c1 + 1; // ease-out-back
    const e = 1 + c3 * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2);
    ref.current.scale.setScalar(Math.max(0.001, e));
    if (sp.current) sp.current.visible = t.current < 1.8;
  });
  return (
    <>
      <group ref={ref} position={p}><group position={[-p[0], -p[1], -p[2]]}>{children}</group></group>
      <group ref={sp}><Sparkles count={30} scale={[1.4, 1.6, 1.4]} position={[p[0], p[1] + 0.8, p[2]]} size={5} speed={1.2} color="#ffe2a0" /></group>
    </>
  );
}
function EarnedDecor({ era }: { era: number }) {
  const g = useStore((s) => s.game);
  if (!g) return null;
  const built = (BUILD[era] ?? []).slice(0, g.house?.[era] ?? 0);
  return (
    <>
      {(EARNED[era] ?? []).filter((e) => e.when(g)).map((e, i) => <PopIn key={e.n + i} p={e.p}><GltfProp name={e.n} p={e.p} h={e.h} r={[0, e.r ?? 0, 0]} /></PopIn>)}
      {built.map((e, i) => <PopIn key={'b' + e.n + i} p={e.p}><GltfProp name={e.n} p={e.p} h={e.h} r={[0, e.r ?? 0, 0]} /></PopIn>)}
    </>
  );
}

export function EraRoom({ era, pr }: { era: number; pr: Progress }) {
  const R = [Cave, Village, Ancient, Medieval, Industrial, Modern, Future][era] ?? Cave;
  return (
    <group>
      {era === 0 ? <Cave pr={pr} /> : <R pr={pr} />}
      <RelicShelf era={era} />
      <Forest era={era} />
      <EarnedDecor era={era} />
      <Sparkles count={40} scale={[9, 3.5, 9]} position={[0, 2, 0]} size={2.2} speed={0.15} opacity={0.5} color={era === 6 ? '#bff6ff' : '#ffd9a0'} />
    </group>
  );
}
