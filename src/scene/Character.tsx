import { useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Character, FocusKind } from '../game/types';
import { mat, tex } from './textures';
import SPRITE_META_RAW from '../assets/sprites.json';
const SPRITE_META = SPRITE_META_RAW as Record<string, number>;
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
  const sprite = useRef<THREE.Mesh>(null);
  const flip = useRef(1);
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
  const faceKey = faceFor(c, age);
  const topMap = o.furTop ? 'fur' : era === 6 ? 'suit' : era === 1 || era === 3 ? 'tunic' : 'fabric';
  const m = useMemo(() => ({
    skin: mat(skin, { rough: 0.75, flat: true }),
    face: mat(skin, { map: faceKey, rough: 0.7 }),
    hair: mat(hairCol, { rough: 0.85, flat: true }),
    top: mat(o.top, { map: topMap, flat: true }),
    bottom: mat(o.bottom, { map: era >= 4 ? 'fabric' : era === 0 ? 'leather' : 'tunic', flat: true }),
    accent: mat(o.accent, { map: era === 3 ? 'leather' : undefined, flat: true }),
    boots: mat(o.boots, { map: era === 6 ? 'suit' : 'leather', rough: 0.6, flat: true }),
    belt: mat('#6b4426', { map: 'leather', flat: true }),
    metal: mat(era === 6 ? '#cfe6f0' : '#c9a03a', { metal: 0.7, rough: 0.35, flat: true }),
    pad: era === 0 ? mat('#c9a77a', { map: 'fur', flat: true }) : era === 6 ? mat('#dfe8ee', { map: 'suit', flat: true }) : era === 3 ? mat('#8a5a32', { map: 'leather', flat: true }) : mat(o.top, { map: topMap, flat: true }),
  }), [skin, hairCol, o.top, o.bottom, o.accent, o.boots, faceKey, topMap, era]);

  const sleeve = o.sleeves === 'skin' ? m.skin : m.top;

  // initial position
  const start = useMemo<XZ>(() => {
    const L = LAYOUTS[era];
    return L.wander[Math.floor(Math.random() * L.wander.length)];
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame((state, dtRaw) => {
    const { clock } = state;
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
      const step = Math.sin(t * (elder ? 6 : 8));
      body.current.position.y = moving ? Math.abs(step) * 0.07 : 0;
      body.current.rotation.z = moving ? step * 0.05 : Math.sin(t * 1.1) * 0.012;
      body.current.scale.y = moving ? 1 - Math.abs(step) * 0.03 : 1 + Math.sin(t * 2) * 0.012;
    }
    if (sprite.current) {
      // billboard: always face the camera, mirror when walking to the left of the screen
      const cam = state.camera.position;
      const az = Math.atan2(cam.x - g.position.x, cam.z - g.position.z);
      body.current!.rotation.y = az - g.rotation.y;
      if (moving && s.target) {
        const rx = Math.cos(az), rz = -Math.sin(az);
        const d = (s.target[0] - g.position.x) * rx + (s.target[1] - g.position.z) * rz;
        if (Math.abs(d) > 0.05) flip.current = d < 0 ? -1 : 1;
      }
      sprite.current.scale.x = THREE.MathUtils.lerp(sprite.current.scale.x, flip.current, 0.25);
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

  const spriteKey = `${Math.min(era, 6)}_${(child ? 2 : elder ? 4 : 0) + (c.sex === 'f' ? 1 : 0)}`;
  const spriteH = (child ? 0.78 + age * 0.05 : age < 18 ? 1.6 : elder ? 1.72 : 1.82) * c.look.build;
  const spriteW = spriteH * (SPRITE_META[spriteKey] ?? 0.4);
  const tint = useMemo(() => '#' + new THREE.Color().setHSL((c.look.cloth * 0.23 + c.look.hair * 0.11) % 1, 0.25, 0.88).getHexString(), [c.look.cloth, c.look.hair]);
  const spriteMat = useMemo(() => {
    const m = new THREE.MeshStandardMaterial({ map: tex('sprite_' + spriteKey), color: tint, alphaTest: 0.45, side: THREE.DoubleSide, roughness: 1, metalness: 0 });
    m.color.lerp(new THREE.Color('#ffffff'), 0.55);
    return m;
  }, [spriteKey, tint]);

  return (
    <group ref={root} position={[start[0], 0, start[1]]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); onPick(c.id); }}>
      <mesh position={[0, spriteH / 2, 0]} visible={false}><cylinderGeometry args={[0.38, 0.38, spriteH, 8]} /></mesh>
      {(selected || hover) && (
        <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.09, 0]} material={mat(selected ? '#ffd76a' : '#ffffff', { basic: true, opacity: selected ? 0.95 : 0.5 })}>
          <ringGeometry args={[0.42, 0.5, 32]} />
        </mesh>
      )}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.075, 0]} material={mat('#000000', { basic: true, opacity: 0.3 })} scale={[1, 0.6, 1]}><circleGeometry args={[spriteW * 0.55, 18]} /></mesh>
      <group ref={body}>
        <mesh ref={sprite} position={[0, spriteH / 2, 0]} material={spriteMat}>
          <planeGeometry args={[spriteW, spriteH]} />
        </mesh>
      </group>
      {isHead && (
        <group ref={crown} position={[0, spriteH + 0.25, 0]}>
          <mesh material={mat('#ffd76a', { metal: 0.8, rough: 0.25, emissive: '#b8860b', ei: 0.8 })}><octahedronGeometry args={[0.09, 0]} /></mesh>
        </group>
      )}
      {(hover || selected) && (
        <Html position={[0, spriteH + 0.55, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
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
    else uv.setXY(i, x < 0 ? 0.03 : 0.97, 0.5); // back & sides: plain cheek skin from the face edge
  }
  uv.needsUpdate = true;
  _head = g;
  return g;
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
