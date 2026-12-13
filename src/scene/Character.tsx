import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Character, FocusKind } from '../game/types';
import { mat, paintedMat, tinted } from './textures';
import PALETTE_RAW from '../assets/palette.json';
const PALETTE = PALETTE_RAW as Record<string, Record<'top' | 'bottom' | 'boots' | 'pad', string>>;
const lighten = (hex: string, k: number) => '#' + new THREE.Color(hex).lerp(new THREE.Color('#ffffff'), k).getHexString();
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
  // Painted look: the face is the same portrait shown in the UI; clothes are cut from the era's painted hero
  const portrait = portraitFor(c, age);
  const palKey = `${Math.min(era, 6)}_${(child ? 2 : elder ? 4 : 0) + (c.sex === 'f' ? 1 : 0)}`;
  const pal = PALETTE[palKey];
  const cloth = era === 0 ? 'fur' : era === 6 ? 'suit' : 'tunic';
  const m = useMemo(() => ({
    skin: mat(skin, { rough: 0.75, flat: true }),
    face: paintedMat(portrait, [0.27, 0.14, 0.73, 0.68]),
    hair: mat(hairCol, { rough: 0.85, flat: true }),
    top: tinted(cloth, lighten(pal.top, era === 6 ? 0.6 : 0.25)),
    bottom: tinted(era === 0 ? 'leather' : era >= 4 ? 'fabric' : 'tunic', lighten(pal.bottom, 0.2)),
    accent: tinted('leather', lighten(pal.pad, 0.15)),
    boots: tinted(era === 6 ? 'suit' : 'leather', lighten(pal.boots, 0.3)),
    belt: mat('#6b4426', { map: 'leather', flat: true }),
    metal: mat(era === 6 ? '#cfe6f0' : '#c9a03a', { metal: 0.7, rough: 0.35, flat: true }),
    pad: tinted(era === 0 ? 'fur' : era === 6 ? 'suit' : 'leather', lighten(pal.pad, 0.2)),
  }), [skin, hairCol, portrait, pal, cloth, era]);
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
  const adult = age >= 16;
  const broad = c.sex === 'm' ? 1.12 : 0.94;
  const pads = adult && era !== 5 && era !== 2;

  return (
    <group ref={root} position={[start[0], 0, start[1]]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); onPick(c.id); }}>
      <mesh position={[0, 0.8 * scale, 0]} visible={false}><cylinderGeometry args={[0.38, 0.38, 1.8 * scale, 8]} /></mesh>
      {(selected || hover) && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]} material={mat(selected ? '#ffd76a' : '#ffffff', { basic: true, opacity: selected ? 0.95 : 0.5 })}>
          <ringGeometry args={[0.42, 0.5, 32]} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.075, 0]} material={mat('#000000', { basic: true, opacity: 0.25 })}><circleGeometry args={[0.34 * scale, 16]} /></mesh>
      <group scale={scale}>
        <group ref={body} rotation={[elder ? 0.12 : 0, 0, 0]}>
          {/* legs + chunky boots */}
          {[[-0.11, legL], [0.11, legR]].map(([x, ref], i) => (
            <group key={i} ref={ref as React.RefObject<THREE.Group>} position={[x as number, 0.66, 0]}>
              <mesh position={[0, -0.22, 0]} material={era === 2 ? m.skin : m.bottom} castShadow><cylinderGeometry args={[0.095, 0.075, 0.44, 6]} /></mesh>
              <mesh position={[0, -0.5, 0]} material={m.boots} castShadow><cylinderGeometry args={[0.1, 0.12, 0.2, 6]} /></mesh>
              <mesh position={[0, -0.6, 0.06]} material={m.boots} castShadow><boxGeometry args={[0.19, 0.1, 0.3]} /></mesh>
              {(era === 0 || era === 3) && <mesh position={[0, -0.39, 0]} material={era === 0 ? m.pad : m.boots}><cylinderGeometry args={[0.125, 0.11, 0.08, 6]} /></mesh>}
            </group>
          ))}
          {/* hips & belt */}
          <mesh position={[0, 0.7, 0]} scale={[1, 1, 0.75]} material={o.dress ? m.bottom : m.bottom} castShadow><cylinderGeometry args={[0.21 * broad, 0.2, 0.16, 6]} /></mesh>
          <mesh position={[0, 0.79, 0]} scale={[1, 1, 0.78]} material={era === 2 ? m.accent : m.belt}><cylinderGeometry args={[0.225 * broad, 0.225 * broad, 0.07, 6]} /></mesh>
          {era !== 2 && <mesh position={[0, 0.79, 0.17]} material={m.metal}><boxGeometry args={[0.09, 0.08, 0.03]} /></mesh>}
          {o.dress && <mesh position={[0, 0.5, 0]} scale={[1, 1, 0.85]} material={era === 2 ? m.top : m.bottom} castShadow><cylinderGeometry args={[0.22, longDress ? 0.38 : 0.3, longDress ? 0.62 : 0.34, 7, 1, true]} /></mesh>}
          {/* torso: broad inverted trapezoid */}
          <mesh position={[0, 1.03, 0]} scale={[1, 1, 0.72]} material={m.top} castShadow><cylinderGeometry args={[0.3 * broad, 0.21 * broad, 0.5, 6]} /></mesh>
          <mesh position={[0, 1.3, 0]} scale={[1, 1, 0.72]} material={m.top}><cylinderGeometry args={[0.16, 0.3 * broad, 0.06, 6]} /></mesh>
          {era === 3 && <mesh position={[0, 1.02, 0.15]} rotation={[0.12, 0, 0]} material={m.accent}><boxGeometry args={[0.16, 0.42, 0.04]} /></mesh>}
          {era === 4 && <mesh position={[0, 1.12, 0.17]} rotation={[0.18, 0, 0]} material={mat('#f2ede2', { flat: true })}><boxGeometry args={[0.12, 0.24, 0.03]} /></mesh>}
          {o.glow && <mesh position={[0, 1.05, 0.175]} rotation={[0.16, 0, 0]} material={mat(o.glow, { basic: true })}><boxGeometry args={[0.05, 0.42, 0.02]} /></mesh>}
          {(era === 3 && isHead) && <mesh position={[0, 0.78, -0.2]} rotation={[0.1, 0, 0]} material={mat('#7a1f1a', { map: 'fabric', side: THREE.DoubleSide, flat: true })} castShadow><cylinderGeometry args={[0.3, 0.42, 1.0, 7, 1, true, Math.PI * 0.6, Math.PI * 0.8]} /></mesh>}
          {/* pauldrons */}
          {pads && [-1, 1].map((sx) => <mesh key={'pd' + sx} position={[sx * 0.31 * broad, 1.24, 0]} scale={[1.05, 0.75, 1]} material={m.pad} castShadow><icosahedronGeometry args={[0.13, 0]} /></mesh>)}
          {era === 0 && adult && <mesh position={[0, 1.27, -0.02]} scale={[1.5, 0.45, 1.05]} material={m.pad} castShadow><icosahedronGeometry args={[0.2, 1]} /></mesh>}
          {/* arms: thick forearms, big fists */}
          {[[-1, armL], [1, armR]].map(([sx, ref], i) => (
            <group key={i} ref={ref as React.RefObject<THREE.Group>} position={[(sx as number) * 0.31 * broad, 1.2, 0]} rotation={[0, 0, (sx as number) * 0.12]}>
              <mesh position={[0, -0.15, 0]} material={o.sleeves === 'skin' && era !== 0 ? m.top : sleeve} castShadow><cylinderGeometry args={[0.08, 0.072, 0.3, 6]} /></mesh>
              <mesh position={[0, -0.41, 0]} material={era === 0 || era === 3 ? m.boots : sleeve} castShadow><cylinderGeometry args={[0.085, 0.075, 0.26, 6]} /></mesh>
              <mesh position={[0, -0.6, 0.01]} material={m.skin} castShadow><icosahedronGeometry args={[0.085, 0]} /></mesh>
              {elder && (sx as number) === 1 && <mesh position={[0, -0.3, 0.09]} material={mat('#6b4a30', { map: 'leather', flat: true })} castShadow><cylinderGeometry args={[0.025, 0.03, 1.55, 5]} /></mesh>}
              {elder && (sx as number) === 1 && <mesh position={[0, 0.48, 0.09]} material={m.metal}><icosahedronGeometry args={[0.05, 0]} /></mesh>}
            </group>
          ))}
          {/* neck + head */}
          <mesh position={[0, 1.36, 0]} material={m.skin}><cylinderGeometry args={[0.07, 0.085, 0.1, 6]} /></mesh>
          <group ref={headRef} position={[0, 1.53, 0]} scale={headScale}>
            <mesh geometry={headGeo()} material={m.face} castShadow />
            {[-1, 1].map((sx) => <mesh key={'r' + sx} position={[sx * 0.17, -0.005, -0.01]} scale={[0.45, 1, 0.75]} material={m.skin}><icosahedronGeometry args={[0.045, 0]} /></mesh>)}
            {/* hair: chunky low-poly */}
            {!bald && <mesh position={[0, 0.06, -0.035]} scale={[1.12, hairStyle === 0 ? 0.78 : 0.9, 1.08]} material={m.hair} castShadow><sphereGeometry args={[0.175, 9, 7, 0, Math.PI * 2, 0, Math.PI * 0.55]} /></mesh>}
            {!bald && <mesh position={[0, 0.09, 0.13]} rotation={[0.5, 0, 0]} scale={[1.6, 0.45, 0.6]} material={m.hair}><icosahedronGeometry args={[0.07, 0]} /></mesh>}
            {bald && <mesh position={[0, -0.02, -0.05]} scale={[1.08, 0.55, 1.0]} material={m.hair}><sphereGeometry args={[0.175, 9, 6, Math.PI * 0.85, Math.PI * 1.3, Math.PI * 0.35, Math.PI * 0.3]} /></mesh>}
            {hairStyle === 1 && !bald && <mesh position={[0, -0.04, -0.09]} scale={[1.08, 1.1, 0.9]} material={m.hair}><sphereGeometry args={[0.17, 9, 7, Math.PI * 0.75, Math.PI * 1.5, 0, Math.PI * 0.62]} /></mesh>}
            {hairStyle === 2 && <mesh position={[0, -0.16, -0.1]} material={m.hair} castShadow><cylinderGeometry args={[0.17, 0.11, 0.4, 7, 1, false, Math.PI * 0.55, Math.PI * 0.9]} /></mesh>}
            {hairStyle === 3 && <mesh position={[0, 0.04, -0.19]} material={m.hair} castShadow><icosahedronGeometry args={[0.075, 0]} /></mesh>}
            {hairStyle === 3 && <mesh position={[0, -0.12, -0.22]} rotation={[0.3, 0, 0]} material={m.hair}><cylinderGeometry args={[0.04, 0.015, 0.28, 5]} /></mesh>}
            {c.look.beard && age >= 20 && <mesh position={[0, -0.13, 0.09]} rotation={[0.35 + Math.PI, 0, 0]} scale={[1, 1, 0.7]} material={m.hair} castShadow><coneGeometry args={[0.13, era === 0 || elder ? 0.24 : 0.14, 6]} /></mesh>}
            {era === 4 && c.sex === 'm' && age >= 25 && isHead && <group position={[0, 0.17, 0]}><mesh material={mat('#1a1a1a', { flat: true })}><cylinderGeometry args={[0.14, 0.14, 0.2, 8]} /></mesh><mesh position={[0, -0.09, 0]} material={mat('#1a1a1a', { flat: true })}><cylinderGeometry args={[0.24, 0.24, 0.02, 10]} /></mesh></group>}
            {era === 6 && <mesh position={[0, 0.02, 0]} rotation={[0, 0, Math.PI / 2]} material={mat('#4fd6e8', { basic: true, opacity: 0.8 })}><torusGeometry args={[0.19, 0.008, 6, 24, Math.PI]} /></mesh>}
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

/** Low-poly head whose front is planar-projected onto a painted face (no sphere stretching). */
let _head: THREE.BufferGeometry | null = null;
function headGeo() {
  if (_head) return _head;
  const g = new THREE.SphereGeometry(0.17, 14, 12);
  g.scale(1.0, 1.12, 0.98);
  const pos = g.attributes.position; const uv = g.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i);
    if (z > 0) uv.setXY(i, 0.5 + (x / 0.17) * 0.5, 0.47 + (y / 0.19) * 0.5);
    else uv.setXY(i, x < 0 ? 0.2 : 0.8, 0.42); // back & sides: cheek skin from the portrait
  }
  uv.needsUpdate = true;
  _head = g;
  return g;
}

/** Painted hero portrait chosen by sex, age and hair colour — shared by the UI and the 3D head. */
export function portraitFor(c: { sex: 'm' | 'f'; look: Character['look'] }, age: number): string {
  const h = c.look.hair % 6; // 0 dark brown, 1 brown, 2 auburn, 3 light brown, 4 blond, 5 black
  if (age < 14) return c.sex === 'm' ? (h === 2 ? 'portrait_k2' : 'portrait_k0') : (h === 3 || h === 4 ? 'portrait_k1' : 'portrait_k3');
  if (age >= 55) return c.sex === 'm' ? (c.look.beard ? 'portrait_e0' : 'portrait_e1') : (c.look.style % 2 ? 'portrait_e3' : 'portrait_e2');
  if (c.sex === 'm') return h === 2 ? 'portrait_m3' : h === 3 || h === 4 ? 'portrait_m2' : (h === 5 || c.look.beard) ? 'portrait_m0' : 'portrait_m1';
  return h === 2 ? 'portrait_f3' : h === 4 ? 'portrait_f2' : h === 1 || h === 3 ? 'portrait_f1' : 'portrait_f0';
}

const FACES = { m: ['face_m0', 'face_m1', 'face_m2', 'face_m3', 'face_m4'], f: ['face_f0', 'face_f1', 'face_f2', 'face_f3'] };
export function faceFor(c: { id: string; sex: 'm' | 'f' }, age: number): string {
  if (age < 14) return 'face_c0';
  if (age >= 58) return c.sex === 'm' ? 'face_e0' : 'face_g0';
  let h = 0; for (const ch of c.id) h = (h * 31 + ch.charCodeAt(0)) % 9973;
  const list = FACES[c.sex];
  return list[h % list.length];
}

export function ageWord(n: number) {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return 'лет';
  if (b === 1) return 'год';
  if (b >= 2 && b <= 4) return 'года';
  return 'лет';
}
