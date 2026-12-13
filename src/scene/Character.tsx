import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Character, FocusKind } from '../game/types';
import { mat } from './textures';
import { LAYOUTS, type XZ } from './layout';
import { latheGeo } from './kit';

export const SKIN = ['#f1c9a5', '#e2ae84', '#c98d62', '#9a6643', '#6e4a32'];
export const HAIR = ['#2a1c14', '#4a2e1a', '#7a4a26', '#a8743a', '#cfa66a', '#151515'];

interface Outfit { top: string; bottom: string; accent: string; boots: string; dress: boolean; furTop?: boolean; glow?: string; sleeves: 'skin' | 'top' }
function outfitFor(era: number, c: Character, age: number): Outfit {
  const v = c.look.cloth;
  const f = c.sex === 'f';
  switch (era) {
    case 0: return { top: ['#8a6440', '#7a5434', '#9c7a52', '#6b4a30'][v], bottom: '#5a3c26', accent: '#c9a77a', boots: '#4a3020', dress: f, furTop: true, sleeves: 'skin' };
    case 1: return { top: ['#c9b08a', '#b0906a', '#a8a07a', '#d0b890'][v], bottom: '#7a5a3a', accent: '#9b4a2a', boots: '#6b4a30', dress: f, sleeves: 'skin' };
    case 2: return { top: ['#efe8da', '#e6d6b6', '#dcd0bc', '#f0e2c8'][v], bottom: '#efe8da', accent: ['#9b2224', '#2f5a7a', '#6b8a3a', '#b0703c'][v], boots: '#8a5a32', dress: true, sleeves: 'skin' };
    case 3: return { top: ['#5a3c26', '#2f4a6a', '#7a2a20', '#4a5a3a'][v], bottom: f ? ['#3a4a6a', '#6a3a3a', '#4a5a3a', '#7a5a3a'][v] : '#4a3a30', accent: '#d8c8a0', boots: '#5a3a22', dress: f, sleeves: 'top' };
    case 4: return { top: ['#2f2f3a', '#4a3a2a', '#3a4a5a', '#5a2a2a'][v], bottom: f ? ['#3a2a3a', '#2a3a4a', '#4a3a2a', '#5a2a3a'][v] : '#2a2a30', accent: '#e8e3d6', boots: '#1a1a1a', dress: f, sleeves: 'top' };
    case 5: return { top: ['#d85a4a', '#4a8ad8', '#e8b84a', '#5aa86a'][v], bottom: '#3a5a8a', accent: '#f0f0f0', boots: '#f0f0f0', dress: f && v % 2 === 1 && age >= 14, sleeves: 'skin' };
    default: return { top: '#e8eef2', bottom: '#b8c6d0', accent: '#4fd6e8', boots: '#cfd8de', dress: false, glow: '#4fd6e8', sleeves: 'top' };
  }
}

// ── spot reservation shared by all walkers ──
const reserved = new Map<string, string>();
const keyOf = (p: XZ) => `${p[0].toFixed(2)},${p[1].toFixed(2)}`;
function reserve(id: string, options: XZ[], prev?: string): XZ {
  if (prev && reserved.get(prev) === id) reserved.delete(prev);
  const free = options.filter((o) => !reserved.has(keyOf(o)));
  const list = free.length ? free : options;
  const p = list[Math.floor(Math.random() * list.length)];
  reserved.set(keyOf(p), id);
  return p;
}
export function releaseSpots(id: string) { for (const [k, v] of reserved) if (v === id) reserved.delete(k); }

function torsoGeo() {
  return latheGeo('torso', [[0, 0], [0.19, 0], [0.205, 0.12], [0.215, 0.32], [0.235, 0.44], [0.2, 0.52], [0.08, 0.56], [0, 0.56]], 16);
}
function skirtGeo(long: boolean) {
  return latheGeo(long ? 'skirtL' : 'skirt', long ? [[0.2, 0], [0.24, -0.15], [0.32, -0.45], [0.36, -0.62], [0, -0.62]] : [[0.2, 0], [0.26, -0.12], [0.32, -0.32], [0, -0.32]], 16);
}

interface Props {
  c: Character;
  age: number;
  era: number;
  focus: FocusKind;
  isHead: boolean;
  selected: boolean;
  onPick: (id: string) => void;
}

export function CharacterModel({ c, age, era, focus, isHead, selected, onPick }: Props) {
  const root = useRef<THREE.Group>(null);
  const body = useRef<THREE.Group>(null);
  const legL = useRef<THREE.Group>(null);
  const legR = useRef<THREE.Group>(null);
  const armL = useRef<THREE.Group>(null);
  const armR = useRef<THREE.Group>(null);
  const headRef = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const ring = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);

  const st = useRef({ target: null as XZ | null, spot: '' as string, wait: Math.random() * 2, phase: Math.random() * 10, face: 0, atStation: null as FocusKind | null, layoutEra: -1, focus: focus });

  const elder = age >= 55;
  const child = age < 14;
  const scale = (child ? 0.5 + age * 0.034 : age < 18 ? 0.94 : elder ? 0.97 : 1) * c.look.build * 1.18;
  const headScale = (child ? 1.32 - age * 0.022 : 1) * 1.12;
  const skin = SKIN[c.look.skin % SKIN.length];
  const hairCol = age >= 68 ? '#e8e6e0' : age >= 55 ? '#b8b2a8' : HAIR[c.look.hair % HAIR.length];
  const o = outfitFor(era, c, age);
  const longDress = o.dress && era !== 0 && era !== 5;
  const m = useMemo(() => ({
    skin: mat(skin, { rough: 0.7 }),
    hair: mat(hairCol, { rough: 0.8 }),
    top: o.furTop ? mat(o.top, { map: 'fur' }) : mat(o.top, { map: 'fabric' }),
    bottom: mat(o.bottom, { map: 'fabric' }),
    accent: mat(o.accent),
    boots: mat(o.boots, { rough: 0.6 }),
    belt: mat('#4a2c18', { rough: 0.6 }),
    eye: mat('#1a1410', { rough: 0.3 }),
    white: mat('#f6f2ea'),
  }), [skin, hairCol, o.top, o.bottom, o.accent, o.boots, o.furTop]);
  const sleeve = o.sleeves === 'skin' ? m.skin : m.top;

  // initial position
  const start = useMemo<XZ>(() => {
    const L = LAYOUTS[era];
    return L.wander[Math.floor(Math.random() * L.wander.length)];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }, dtRaw) => {
    const g = root.current; if (!g) return;
    const dt = Math.min(dtRaw, 0.05);
    const s = st.current;
    const L = LAYOUTS[era];
    const t = clock.elapsedTime + s.phase;
    // re-plan on era / focus change
    if (s.layoutEra !== era || s.focus !== focus) { s.layoutEra = era; s.focus = focus; s.wait = Math.random() * 0.8; s.target = null; }
    if (selected) { s.target = null; s.wait = 1.5; }
    if (!s.target) {
      s.wait -= dt;
      if (s.wait <= 0 && !selected) {
        let opts: XZ[]; let station: FocusKind | null = null;
        if (elder && Math.random() < 0.6) opts = L.elderSpots;
        else if (!child && age >= 14 && Math.random() < 0.75) { opts = L.stations[focus].spots; station = focus; }
        else if (child && Math.random() < 0.3) { opts = L.stations.hearth.spots; station = 'hearth'; }
        else opts = L.wander;
        const p = reserve(c.id, opts, s.spot);
        s.spot = keyOf(p); s.target = p; s.atStation = station;
      }
    }
    let moving = false;
    if (s.target) {
      const dx = s.target[0] - g.position.x, dz = s.target[1] - g.position.z;
      const d = Math.hypot(dx, dz);
      const speed = (elder ? 0.7 : child ? 1.1 : 1.0) * dt * 1.2;
      if (d < 0.05) {
        s.target = null;
        s.wait = s.atStation ? 6 + Math.random() * 8 : 3 + Math.random() * 5;
        if (s.atStation) { const sp = L.stations[s.atStation].pos; s.face = Math.atan2(sp[0] - g.position.x, sp[1] - g.position.z); }
        else s.face = Math.PI / 4 + (Math.random() - 0.5) * 1.6;
      } else {
        moving = true;
        g.position.x += (dx / d) * Math.min(speed, d);
        g.position.z += (dz / d) * Math.min(speed, d);
        s.face = Math.atan2(dx, dz);
      }
    }
    const targetRot = selected ? Math.PI / 4 : s.face;
    let diff = targetRot - g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    g.rotation.y += diff * Math.min(1, dt * 6);
    // limbs
    const w = moving ? Math.sin(t * (elder ? 6 : 8)) : 0;
    const amp = elder ? 0.35 : 0.6;
    if (legL.current) legL.current.rotation.x = THREE.MathUtils.lerp(legL.current.rotation.x, w * amp, 0.3);
    if (legR.current) legR.current.rotation.x = THREE.MathUtils.lerp(legR.current.rotation.x, -w * amp, 0.3);
    const working = !moving && s.atStation && !selected;
    const armW = working ? Math.sin(t * 3) * 0.35 - 0.5 : 0;
    if (armL.current) armL.current.rotation.x = THREE.MathUtils.lerp(armL.current.rotation.x, moving ? -w * 0.5 : working ? armW * 0.6 : Math.sin(t * 1.3) * 0.04, 0.25);
    if (armR.current) armR.current.rotation.x = THREE.MathUtils.lerp(armR.current.rotation.x, moving ? w * 0.5 : working ? armW : -Math.sin(t * 1.3) * 0.04, 0.25);
    if (armR.current && selected) armR.current.rotation.z = THREE.MathUtils.lerp(armR.current.rotation.z, Math.PI * 0.85 + Math.sin(t * 8) * 0.2, 0.15);
    else if (armR.current) armR.current.rotation.z = THREE.MathUtils.lerp(armR.current.rotation.z, 0.08, 0.15);
    if (body.current) {
      body.current.position.y = moving ? Math.abs(Math.sin(t * 8)) * 0.04 : 0;
      body.current.scale.y = 1 + Math.sin(t * 2) * 0.008;
    }
    if (headRef.current && !moving) headRef.current.rotation.y = Math.sin(t * 0.4) * 0.35;
    if (crown.current) { crown.current.rotation.y += dt * 1.5; crown.current.position.y = 1.95 * scale + 0.1 + Math.sin(t * 2) * 0.04; }
    if (ring.current) { const k = 1 + Math.sin(t * 4) * 0.06; ring.current.scale.set(k, k, k); }
  });

  const hairStyle = c.sex === 'm' ? c.look.style % 2 : 2 + (c.look.style % 2);
  const bald = c.sex === 'm' && age >= 62 && c.look.style === 1;

  return (
    <group ref={root} position={[start[0], 0, start[1]]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); onPick(c.id); }}>
      {/* hit area for easy picking of small children */}
      <mesh position={[0, 0.8 * scale, 0]} visible={false}><cylinderGeometry args={[0.35, 0.35, 1.7 * scale, 8]} /></mesh>
      {(selected || hover) && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]} material={mat(selected ? '#ffd76a' : '#ffffff', { basic: true, opacity: selected ? 0.95 : 0.5 })}>
          <ringGeometry args={[0.38, 0.46, 32]} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.075, 0]} material={mat('#000000', { basic: true, opacity: 0.22 })}><circleGeometry args={[0.3 * scale, 16]} /></mesh>
      <group scale={scale}>
        <group ref={body} rotation={[elder ? 0.1 : 0, 0, 0]}>
          {/* legs */}
          {[[-0.1, legL], [0.1, legR]].map(([x, ref], i) => (
            <group key={i} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.72, 0]}>
              <mesh position={[0, -0.3, 0]} material={era === 2 ? m.skin : m.bottom} castShadow><cylinderGeometry args={[0.07, 0.075, 0.6, 10]} /></mesh>
              <mesh position={[0, -0.65, 0.045]} material={m.boots} castShadow><boxGeometry args={[0.17, 0.15, 0.3]} /></mesh>
              {(era === 0 || era === 3) && <mesh position={[0, -0.52, 0]} material={era === 0 ? m.top : m.boots}><cylinderGeometry args={[0.085, 0.08, 0.2, 10]} /></mesh>}
            </group>
          ))}
          {/* torso */}
          <mesh position={[0, 0.7, 0]} scale={[c.sex === 'm' ? 1.05 : 0.95, 1, 0.78]} geometry={torsoGeo()} material={m.top} castShadow />
          {era === 3 && <mesh position={[0, 0.98, 0.135]} material={m.accent}><boxGeometry args={[0.16, 0.38, 0.04]} /></mesh>}
          {era === 4 && <mesh position={[0, 1.06, 0.15]} material={m.accent}><boxGeometry args={[0.1, 0.18, 0.03]} /></mesh>}
          {o.glow && <mesh position={[0, 0.98, 0.165]} material={mat(o.glow, { basic: true })}><boxGeometry args={[0.04, 0.42, 0.02]} /></mesh>}
          <mesh position={[0, 0.79, 0]} scale={[1, 1, 0.8]} material={era === 2 ? m.accent : m.belt}><cylinderGeometry args={[0.215, 0.215, 0.06, 16]} /></mesh>
          {era !== 2 && era !== 6 && <mesh position={[0, 0.79, 0.17]} material={mat('#c9a03a', { metal: 0.7, rough: 0.35 })}><boxGeometry args={[0.07, 0.06, 0.02]} /></mesh>}
          {o.dress && <mesh position={[0, 0.78, 0]} scale={[1, 1, 0.85]} geometry={skirtGeo(longDress)} material={era === 2 ? m.top : m.bottom} castShadow />}
          {/* fur mantle / cape */}
          {(era === 0 && age >= 16) && <mesh position={[0, 1.18, -0.02]} scale={[1.25, 0.55, 0.95]} material={mat('#c9a77a', { map: 'fur' })} castShadow><sphereGeometry args={[0.22, 12, 8, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>}
          {(era === 3 && isHead) && <mesh position={[0, 0.75, -0.16]} rotation={[0.08, 0, 0]} material={mat('#7a1f1a', { map: 'fabric', side: THREE.DoubleSide })} castShadow><cylinderGeometry args={[0.25, 0.36, 0.95, 12, 1, true, Math.PI * 0.6, Math.PI * 0.8]} /></mesh>}
          {age >= 16 && era !== 5 && era !== 2 && [-1, 1].map((sx) => <mesh key={'sp' + sx} position={[sx * 0.25, 1.2, 0]} scale={[1, 0.7, 1]} material={era === 0 ? mat('#c9a77a', { map: 'fur' }) : era === 6 ? mat('#cfd8de', { metal: 0.4, rough: 0.4 }) : m.top} castShadow><sphereGeometry args={[0.11, 10, 8]} /></mesh>)}
          {/* arms */}
          {[[-1, armL], [1, armR]].map(([sx, ref], i) => (
            <group key={i} ref={ref as React.RefObject<THREE.Group>} position={[(sx as number) * 0.27, 1.19, 0]} rotation={[0, 0, (sx as number) * 0.08]}>
              <mesh position={[0, -0.15, 0]} material={o.sleeves === 'skin' && era !== 0 ? m.top : sleeve} castShadow><cylinderGeometry args={[0.065, 0.06, 0.3, 8]} /></mesh>
              <mesh position={[0, -0.42, 0]} material={sleeve} castShadow><cylinderGeometry args={[0.058, 0.05, 0.28, 8]} /></mesh>
              <mesh position={[0, -0.61, 0]} material={m.skin}><sphereGeometry args={[0.078, 10, 8]} /></mesh>
              {elder && (sx as number) === 1 && <mesh position={[0, -0.25, 0.08]} material={mat('#6b4a30')} castShadow><cylinderGeometry args={[0.02, 0.025, 1.5, 6]} /></mesh>}
            </group>
          ))}
          {/* head */}
          <mesh position={[0, 1.29, 0]} material={m.skin}><cylinderGeometry args={[0.06, 0.07, 0.1, 8]} /></mesh>
          <group ref={headRef} position={[0, 1.46, 0]} scale={headScale}>
            <mesh scale={[1.05, 1.1, 1.02]} material={m.skin} castShadow><sphereGeometry args={[0.17, 18, 14]} /></mesh>
            {[-1, 1].map((sx) => <mesh key={'e' + sx} position={[sx * 0.058, 0.02, 0.152]} material={m.eye}><sphereGeometry args={[0.024, 8, 6]} /></mesh>)}
            {[-1, 1].map((sx) => <mesh key={'w' + sx} position={[sx * 0.064, 0.03, 0.16]} material={m.white}><sphereGeometry args={[0.008, 6, 4]} /></mesh>)}
            {[-1, 1].map((sx) => <mesh key={'b' + sx} position={[sx * 0.06, 0.075, 0.155]} rotation={[0, 0, sx * -0.15]} material={m.hair}><boxGeometry args={[0.06, 0.014, 0.02]} /></mesh>)}
            <mesh position={[0, -0.025, 0.168]} material={m.skin}><sphereGeometry args={[0.028, 8, 6]} /></mesh>
            <mesh position={[0, -0.085, 0.152]} material={mat('#8a4a3a')}><boxGeometry args={[0.05, 0.012, 0.01]} /></mesh>
            {[-1, 1].map((sx) => <mesh key={'r' + sx} position={[sx * 0.168, 0, 0]} scale={[0.5, 1, 0.8]} material={m.skin}><sphereGeometry args={[0.04, 8, 6]} /></mesh>)}
            {/* hair */}
            {!bald && <mesh position={[0, 0.035, -0.012]} scale={[1.07, 1.06, 1.08]} material={m.hair} castShadow><sphereGeometry args={[0.172, 16, 10, 0, Math.PI * 2, 0, hairStyle === 0 ? Math.PI * 0.42 : Math.PI * 0.55]} /></mesh>}
            {bald && <mesh position={[0, -0.02, -0.03]} scale={[1.06, 0.6, 1.05]} material={m.hair}><sphereGeometry args={[0.17, 14, 8, Math.PI * 0.85, Math.PI * 1.3, Math.PI * 0.35, Math.PI * 0.3]} /></mesh>}
            {hairStyle === 1 && !bald && <mesh position={[0, -0.02, -0.06]} scale={[1.05, 1.0, 1.0]} material={m.hair}><sphereGeometry args={[0.17, 14, 10, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.62]} /></mesh>}
            {hairStyle === 2 && <mesh position={[0, -0.14, -0.08]} material={m.hair} castShadow><cylinderGeometry args={[0.15, 0.1, 0.36, 12, 1, false, Math.PI * 0.6, Math.PI * 0.8]} /></mesh>}
            {hairStyle === 2 && <mesh position={[0, -0.12, -0.13]} scale={[1.6, 2.2, 0.8]} material={m.hair}><sphereGeometry args={[0.08, 10, 8]} /></mesh>}
            {hairStyle === 3 && <mesh position={[0, 0.06, -0.17]} material={m.hair} castShadow><sphereGeometry args={[0.07, 10, 8]} /></mesh>}
            {hairStyle === 3 && <mesh position={[0, -0.08, -0.2]} rotation={[0.3, 0, 0]} material={m.hair}><cylinderGeometry args={[0.035, 0.02, 0.24, 8]} /></mesh>}
            {/* beard */}
            {c.look.beard && age >= 20 && <mesh position={[0, -0.09, 0.07]} scale={[1, 1.1 + (era === 0 ? 0.3 : 0), 0.85]} material={m.hair} castShadow><sphereGeometry args={[0.13, 12, 8, 0, Math.PI * 2, Math.PI * 0.45, Math.PI * 0.55]} /></mesh>}
            {era === 4 && c.sex === 'm' && age >= 25 && isHead && <group position={[0, 0.16, 0]}><mesh material={mat('#1a1a1a')}><cylinderGeometry args={[0.13, 0.13, 0.2, 14]} /></mesh><mesh position={[0, -0.09, 0]} material={mat('#1a1a1a')}><cylinderGeometry args={[0.22, 0.22, 0.02, 16]} /></mesh></group>}
            {era === 6 && <mesh position={[0, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} material={mat('#4fd6e8', { basic: true, opacity: 0.8 })}><torusGeometry args={[0.185, 0.008, 6, 24, Math.PI]} /></mesh>}
          </group>
        </group>
      </group>
      {isHead && (
        <group ref={crown} position={[0, 2, 0]}>
          <mesh material={mat('#ffd76a', { metal: 0.8, rough: 0.25, emissive: '#b8860b', ei: 0.8 })}><octahedronGeometry args={[0.09, 0]} /></mesh>
        </group>
      )}
      {(hover || selected) && (
        <Html position={[0, 2.05 * scale + 0.35, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="world-label">{c.name}<span>{age} {ageWord(age)}</span></div>
        </Html>
      )}
    </group>
  );
}

export function ageWord(n: number) {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return 'лет';
  if (b === 1) return 'год';
  if (b >= 2 && b <= 4) return 'года';
  return 'лет';
}
