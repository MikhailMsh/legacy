import { useFrame } from '@react-three/fiber';
import { useEffect, useLayoutEffect, useMemo, useRef, type ReactNode } from 'react';
import * as THREE from 'three';
import { flameMat, glowMat, mat } from './textures';
import { loadProp } from './models';
import PROP_SIZES from '../assets/prop-sizes.json';

export type V3 = [number, number, number];
const easeOutBack = (x: number) => 1 + 2.4 * Math.pow(x - 1, 3) + 1.4 * Math.pow(x - 1, 2);

/** Appear animation: scales from 0 around its own centre with an overshoot after `d` x 40ms. */
export function P({ d = 0, children, position, rotation, scale = 1 }: { d?: number; children: ReactNode; position?: V3; rotation?: V3; scale?: number }) {
  const pivot = useRef<THREE.Group>(null);
  const inner = useRef<THREE.Group>(null);
  const t = useRef(-d * 0.04);
  useLayoutEffect(() => {
    const pv = pivot.current, i = inner.current;
    if (!pv || !i) return;
    pv.scale.setScalar(1);
    pv.updateWorldMatrix(true, true);
    const box = new THREE.Box3().setFromObject(i);
    if (!box.isEmpty()) {
      const h = box.max.y - box.min.y;
      const c = box.getCenter(new THREE.Vector3());
      c.y -= h / 2;
      pv.worldToLocal(c);
      pv.position.copy(c);
      i.position.set(-c.x, -c.y, -c.z);
    }
    pv.scale.setScalar(0.0001);
  }, []);
  useFrame((_, dt) => {
    if (!pivot.current || t.current > 1) return;
    t.current += Math.min(dt, 0.05) * 2.2;
    const k = t.current <= 0 ? 0.0001 : t.current >= 1 ? 1 : Math.max(0.0001, easeOutBack(t.current));
    pivot.current.scale.setScalar(k * scale);
    if (t.current > 1) pivot.current.scale.setScalar(scale);
  });
  return (
    <group position={position} rotation={rotation}>
      <group ref={pivot}><group ref={inner}>{children}</group></group>
    </group>
  );
}

// ── geometry helpers ──
const geoCache = new Map<string, THREE.BufferGeometry>();
export function rockGeo(seed: number, detail = 1) {
  const key = 'rock' + seed + ':' + detail;
  let g = geoCache.get(key);
  if (!g) {
    g = new THREE.IcosahedronGeometry(1, detail);
    const pos = g.attributes.position;
    let s = seed * 9301 + 49297;
    const rnd = () => { s = (s * 9301 + 49297) % 233280; return s / 233280; };
    const offs = new Map<string, number>();
    for (let i = 0; i < pos.count; i++) {
      const k = `${pos.getX(i).toFixed(3)},${pos.getY(i).toFixed(3)},${pos.getZ(i).toFixed(3)}`;
      if (!offs.has(k)) offs.set(k, 0.78 + rnd() * 0.4);
      const f = offs.get(k)!;
      pos.setXYZ(i, pos.getX(i) * f, pos.getY(i) * f * 0.9, pos.getZ(i) * f);
    }
    g.computeVertexNormals();
    geoCache.set(key, g);
  }
  return g;
}
export function latheGeo(key: string, pts: [number, number][], seg = 18) {
  let g = geoCache.get('l' + key);
  if (!g) { g = new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), seg); geoCache.set('l' + key, g); }
  return g;
}

export function Rock({ p, s = [1, 1, 1], seed = 1, color = '#8a7a6e', rot = 0, shadow = true }: { p: V3; s?: V3; seed?: number; color?: string; rot?: number; shadow?: boolean }) {
  return <mesh geometry={rockGeo(seed)} position={p} scale={s} rotation={[0, rot, 0]} material={mat(color, { map: 'rock', flat: true, rough: 0.95 })} castShadow={shadow} receiveShadow />;
}

export function B({ p, s, c, m, r, cast = true }: { p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3; cast?: boolean }) {
  return <mesh position={p} rotation={r} castShadow={cast} receiveShadow material={m ?? mat(c ?? '#888')}><boxGeometry args={s} /></mesh>;
}
export function Cyl({ p, r = 0.1, rt, h, c, m, rot, seg = 12, cast = true }: { p: V3; r?: number; rt?: number; h: number; c?: string; m?: THREE.Material; rot?: V3; seg?: number; cast?: boolean }) {
  return <mesh position={p} rotation={rot} castShadow={cast} receiveShadow material={m ?? mat(c ?? '#888')}><cylinderGeometry args={[rt ?? r, r, h, seg]} /></mesh>;
}
export function Sph({ p, r = 0.1, c, m, s }: { p: V3; r?: number; c?: string; m?: THREE.Material; s?: V3 }) {
  return <mesh position={p} scale={s} castShadow receiveShadow material={m ?? mat(c ?? '#888')}><sphereGeometry args={[r, 16, 12]} /></mesh>;
}

// ── vegetation ──
export function Pine({ p, s = 1 }: { p: V3; s?: number; c?: string }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.8 + p[0] * 1.7 + p[2]) * 0.02; });
  // Forest Nature pack (CC0): tall conifers
  const v = Math.abs(Math.round(p[0] * 3 + p[2])) % 2;
  return <group ref={ref} position={p}><GltfProp name={v ? 'tree_4_a' : 'tree_4_b'} p={[0, 0, 0]} h={3.6 * s} r={[0, p[0], 0]} /><GltfProp name="bush_2_b" p={[0.9, 0, 0.5]} h={0.5} /></group>;
}

export function Tree({ p, s = 1 }: { p: V3; s?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.rotation.z = Math.sin(clock.elapsedTime * 0.7 + p[0]) * 0.025; });
  // Forest Nature pack (CC0): leafy trees with a bush and a stone at the foot
  const names = ['tree_1_a', 'tree_2_a', 'tree_3_a', 'tree_1_b', 'tree_2_c'];
  const v = Math.abs(Math.round(p[0] * 7 + p[2] * 3)) % names.length;
  return <group ref={ref} position={p}><GltfProp name={names[v]} p={[0, 0, 0]} h={3.2 * s} r={[0, p[2], 0]} /><GltfProp name="bush_4_a" p={[-1.0, 0, 0.8]} h={0.6} /><GltfProp name="rock_1_e" p={[0.9, 0, -0.7]} h={0.35} /></group>;
}

export function Bush({ p, s = 1 }: { p: V3; s?: number; c?: string; flowers?: string }) {
  const names = ['bush_1_a', 'bush_2_b', 'bush_4_a'];
  const v = Math.abs(Math.round(p[0] * 5 + p[2] * 2)) % names.length;
  return <group position={p}><GltfProp name={names[v]} p={[0, 0, 0]} h={0.75 * s} r={[0, p[0], 0]} /><GltfProp name="grass_1_a" p={[0.45, 0, 0.3]} h={0.35} /></group>;
}
/** Moss clinging to rock: soft, flattened, irregular — not a bush. */
export function Moss({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh geometry={rockGeo(11, 1)} scale={[0.55, 0.12, 0.42]} material={mat('#4f6e34', { flat: true, rough: 1 })} />
      <mesh geometry={rockGeo(12, 1)} position={[0.32, -0.06, 0.1]} scale={[0.3, 0.08, 0.26]} material={mat('#5d7d3c', { flat: true, rough: 1 })} />
      {[[-0.2, -0.1, 0.2], [0.15, -0.12, 0.25], [0.35, -0.14, 0.05]].map((q, i) => <mesh key={i} position={q as V3} scale={[0.02, 0.35 + i * 0.1, 0.02]} material={mat('#5a4630', { rough: 1 })}><cylinderGeometry args={[1, 0.6, 1, 4]} /></mesh>)}
    </group>
  );
}
export function Fern({ p, s = 1, c = '#4f7d33' }: { p: V3; s?: number; c?: string }) {
  return (
    <group position={p} scale={s}>
      {[0, 1, 2, 3, 4, 5].map((i) => (
        <mesh key={i} rotation={[0.9, (i / 6) * Math.PI * 2, 0]} position={[0, 0.15, 0]} castShadow material={mat(c, { side: THREE.DoubleSide, flat: true })}>
          <coneGeometry args={[0.12, 0.7, 3]} />
        </mesh>
      ))}
    </group>
  );
}
export function PottedPlant({ p, s = 1, pot = '#a0522d', leaf = '#3f7a35' }: { p: V3; s?: number; pot?: string; leaf?: string }) {
  return (
    <group position={p} scale={s}>
      <Cyl p={[0, 0.2, 0]} r={0.18} rt={0.24} h={0.4} c={pot} />
      <Fern p={[0, 0.35, 0]} s={0.9} c={leaf} />
      <mesh geometry={rockGeo(5, 1)} position={[0, 0.62, 0]} scale={0.24} castShadow material={mat(leaf, { flat: true })} />
    </group>
  );
}

// ── fire & smoke ──
export function Fire({ p, s = 1, light = true, intensity = 3.2, color = '#ff9a3c', dist = 9 }: { p: V3; s?: number; light?: boolean; intensity?: number; color?: string; dist?: number }) {
  const g = useRef<THREE.Group>(null);
  const l = useRef<THREE.PointLight>(null);
  const embers = useRef<THREE.Points>(null);
  const seed = useMemo(() => Math.random() * 100, []);
  const emberGeo = useMemo(() => {
    const geo = new THREE.BufferGeometry();
    const arr = new Float32Array(24 * 3);
    for (let i = 0; i < 24; i++) { arr[i * 3] = (Math.random() - 0.5) * 0.4; arr[i * 3 + 1] = Math.random() * 1.6; arr[i * 3 + 2] = (Math.random() - 0.5) * 0.4; }
    geo.setAttribute('position', new THREE.BufferAttribute(arr, 3));
    return geo;
  }, []);
  // flame sprites: [x, z, width, height, base opacity, flip]
  const parts = useMemo(() => [[0, 0, 0.75, 1.25, 1, 1], [0.12, 0.05, 0.55, 0.95, 0.9, -1], [-0.12, -0.04, 0.5, 0.85, 0.9, 1], [0, 0.02, 0.38, 0.6, 0.85, -1]], []);
  useFrame(({ clock }, dt) => {
    const t = clock.elapsedTime + seed;
    if (g.current) g.current.children.forEach((c, i) => {
      const pr = parts[i]; if (!pr) return;
      const f = 1 + Math.sin(t * (9 + i * 1.7) + i) * 0.09 + Math.sin(t * 15.3 + i * 3) * 0.05;
      c.scale.set(pr[2] * pr[5] * (1 + Math.sin(t * 7 + i) * 0.06), pr[3] * f, 1);
      c.position.y = (pr[3] * f) / 2 - 0.05;
      c.position.x = pr[0] + Math.sin(t * 3 + i) * 0.02;
    });
    if (l.current) l.current.intensity = intensity * (0.85 + Math.sin(t * 11) * 0.06 + Math.sin(t * 17.3) * 0.05 + Math.random() * 0.06);
    if (embers.current) {
      const a = embers.current.geometry.attributes.position as THREE.BufferAttribute;
      for (let i = 0; i < a.count; i++) {
        let y = a.getY(i) + dt * (0.5 + (i % 5) * 0.12);
        let x = a.getX(i) + Math.sin(t * 2 + i) * dt * 0.2;
        if (y > 1.8) { y = 0.1; x = (Math.random() - 0.5) * 0.3; }
        a.setXY(i, x, y);
      }
      a.needsUpdate = true;
    }
  });
  return (
    <group position={p} scale={s}>
      <sprite material={glowMat()} position={[0, 0.45, 0]} scale={[2.2, 2.2, 1]} />
      <group ref={g}>
        {parts.map((pr, i) => <sprite key={i} material={flameMat(pr[4], i === 3)} position={[pr[0], pr[3] / 2, pr[1]]} />)}
      </group>
      <points ref={embers} geometry={emberGeo}>
        <pointsMaterial color="#ffb347" size={0.06} sizeAttenuation transparent opacity={0.9} toneMapped={false} />
      </points>
      {light && <pointLight ref={l} position={[0, 0.7, 0]} color={color} intensity={intensity} distance={dist} decay={1.6} />}
    </group>
  );
}

export function Smoke({ p, s = 1 }: { p: V3; s?: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame((_, dt) => {
    ref.current?.children.forEach((c, i) => {
      c.position.y += dt * 0.35;
      c.position.x += Math.sin(c.position.y * 2 + i) * dt * 0.1;
      const k = c.position.y / 3;
      c.scale.setScalar(0.25 + k * 0.6);
      ((c as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.3 * (1 - k));
      if (c.position.y > 3) c.position.set(0, 0, 0);
    });
  });
  const mats = useMemo(() => [0, 1, 2, 3, 4].map(() => new THREE.MeshBasicMaterial({ color: '#9a8f88', transparent: true, opacity: 0.25, depthWrite: false })), []);
  return (
    <group position={p} scale={s} ref={ref}>
      {mats.map((m, i) => <mesh key={i} position={[0, i * 0.6, 0]} material={m}><sphereGeometry args={[0.5, 10, 8]} /></mesh>)}
    </group>
  );
}

export function Torch({ p, wall = false }: { p: V3; wall?: boolean }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0, 0]} r={0.04} rt={0.06} h={0.6} c="#4a3020" rot={wall ? [0, 0, -0.4] : undefined} />
      <Fire p={[wall ? 0.13 : 0, 0.28, 0]} s={0.32} intensity={1.6} dist={5} />
    </group>
  );
}

export function Candle({ p, light = false }: { p: V3; light?: boolean }) {
  return (
    <group position={p}>
      <Cyl p={[0, 0.08, 0]} r={0.035} h={0.16} c="#efe3c2" cast={false} />
      <Fire p={[0, 0.16, 0]} s={0.09} light={light} intensity={0.8} dist={3} />
    </group>
  );
}

// ── furniture & props ──
export function Barrel({ p, s = 1 }: { p: V3; s?: number }) {
  return <GltfProp name="barrel_small" p={p} h={0.85 * s} r={[0, p[0] * 3, 0]} />;
}

export function Crate({ p, s = 1, r = 0 }: { p: V3; s?: number; r?: number }) {
  return <GltfProp name="box_small" p={p} h={0.55 * s} r={[0, r, 0]} />;
}

export function Chest({ p, r = 0 }: { p: V3; r?: number; c?: string }) {
  return <GltfProp name="chest" p={p} h={0.6} r={[0, r, 0]} />;
}

export function Amphora({ p, s = 1, c = '#b25f32' }: { p: V3; s?: number; c?: string }) {
  return <mesh position={p} scale={s} castShadow receiveShadow geometry={latheGeo('amph', [[0, 0], [0.06, 0.02], [0.2, 0.25], [0.22, 0.45], [0.12, 0.7], [0.07, 0.82], [0.1, 0.88], [0, 0.88]], 16)} material={mat(c, { rough: 0.7 })} />;
}
export function Pot({ p, s = 1, c = '#8c5a3c' }: { p: V3; s?: number; c?: string }) {
  return <mesh position={p} scale={s} castShadow receiveShadow geometry={latheGeo('pot', [[0, 0], [0.14, 0.01], [0.2, 0.12], [0.17, 0.25], [0.12, 0.3], [0.14, 0.33], [0, 0.33]], 14)} material={mat(c, { rough: 0.7 })} />;
}
export function Basket({ p, s = 1 }: { p: V3; s?: number }) {
  return (
    <group position={p} scale={s}>
      <mesh castShadow receiveShadow geometry={latheGeo('bask', [[0, 0], [0.22, 0], [0.28, 0.3], [0.26, 0.3], [0.2, 0.04], [0, 0.04]], 14)} material={mat('#b08a4a', { map: 'thatch', side: THREE.DoubleSide })} />
      <Sph p={[0.05, 0.25, 0]} r={0.09} c="#a63a2a" />
      <Sph p={[-0.08, 0.24, 0.06]} r={0.08} c="#c9a03a" />
    </group>
  );
}
export function Table({ p, w = 2, d = 0.9, h = 0.75, c = '#6b4226', r = 0 }: { p: V3; w?: number; d?: number; h?: number; c?: string; r?: number }) {
  const m = mat(c, { map: 'planks', rep: [w / 3, 0.4] });
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B p={[0, h, 0]} s={[w, 0.09, d]} m={m} />
      {[[-1, -1], [1, -1], [-1, 1], [1, 1]].map(([x, z], i) => <B key={i} p={[x * (w / 2 - 0.1), h / 2, z * (d / 2 - 0.1)]} s={[0.09, h, 0.09]} c="#4a2c18" />)}
    </group>
  );
}
export function Bench({ p, w = 1.6, r = 0, c = '#5e3b22' }: { p: V3; w?: number; r?: number; c?: string }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B p={[0, 0.42, 0]} s={[w, 0.07, 0.32]} m={mat(c, { map: 'planks', rep: [0.5, 0.2] })} />
      {[-1, 1].map((x) => <B key={x} p={[x * (w / 2 - 0.15), 0.2, 0]} s={[0.07, 0.4, 0.28]} c="#4a2c18" />)}
    </group>
  );
}
export function Stool({ p }: { p: V3; c?: string }) {
  return <GltfProp name="stool" p={p} h={0.42} />;
}

export function Bed({ p, r = 0 }: { p: V3; r?: number; frame?: string; blanket?: string; w?: number; l?: number }) {
  return <GltfProp name="bed_decorated" p={p} h={0.95} r={[0, r, 0]} />;
}

export function Shelf({ p, r = 0, w = 1.6, c = '#5e3b22', rows = 3, items = true }: { p: V3; r?: number; w?: number; c?: string; rows?: number; items?: boolean }) {
  const m = mat(c, { map: 'planks', rep: [0.5, 0.3] });
  const cols = ['#8c5a3c', '#b8865a', '#6e7f86', '#a63a2a', '#c9a03a', '#d8cbb0'];
  return (
    <group position={p} rotation={[0, r, 0]}>
      {[-1, 1].map((x) => <B key={x} p={[x * w / 2, rows * 0.35, 0]} s={[0.07, rows * 0.7, 0.4]} m={m} />)}
      {Array.from({ length: rows + 1 }, (_, i) => <B key={i} p={[0, 0.05 + i * 0.7, 0]} s={[w, 0.05, 0.4]} m={m} />)}
      {items && Array.from({ length: rows }, (_, i) => [-0.5, -0.15, 0.2, 0.5].map((x, j) => (
        <Pot key={i + '-' + j} p={[x * w * 0.8, 0.08 + i * 0.7, 0]} s={0.55 + ((i + j) % 3) * 0.15} c={cols[(i * 3 + j) % cols.length]} />
      )))}
    </group>
  );
}
export function Bookcase({ p, r = 0, w = 1.4, c = '#4a2c18', h = 4 }: { p: V3; r?: number; w?: number; c?: string; h?: number }) {
  const books = ['#7d1f1a', '#1f3d5a', '#2f5a35', '#a0742a', '#4b2a4a', '#8c5a3c', '#2a2a2a'];
  const m = mat(c, { map: 'planks', rep: [0.5, 0.5] });
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B p={[0, h * 0.387 + 0.03, -0.17]} s={[w, h * 0.774 + 0.06, 0.05]} m={m} />
      {[-1, 1].map((x) => <B key={x} p={[x * w / 2, h * 0.387 + 0.03, 0]} s={[0.07, h * 0.774 + 0.06, 0.4]} m={m} />)}
      {Array.from({ length: h + 1 }, (_, i) => <B key={i} p={[0, 0.04 + i * 0.86 * 0.9 * (4 / h) * (h / 4), 0]} s={[w, 0.05, 0.4]} m={m} />)}
      {Array.from({ length: h }, (_, i) => {
        let x = -w / 2 + 0.08; const out: ReactNode[] = []; let j = 0;
        while (x < w / 2 - 0.14) {
          const bw = 0.06 + ((i * 7 + j * 3) % 4) * 0.02; const bh = 0.5 + ((i + j * 5) % 3) * 0.08;
          out.push(<B key={j} p={[x + bw / 2, 0.07 + i * 0.774 + bh / 2, 0]} s={[bw, bh, 0.28]} c={books[(i * 5 + j) % books.length]} cast={false} />);
          x += bw + 0.01; j++;
        }
        return out;
      })}
    </group>
  );
}
export function Rug({ p, w = 3, d = 2, r = 0, map = 'rug', c = '#ffffff' }: { p: V3; w?: number; d?: number; r?: number; map?: string; c?: string }) {
  return <mesh position={p} rotation={[-Math.PI / 2, 0, r]} receiveShadow material={mat(c, { map })}><planeGeometry args={[w, d]} /></mesh>;
}
export function Window({ p, r = 0, w = 1, h = 1.2, frame = '#4a2c18', glow = '#ffcf87', ei = 1.2 }: { p: V3; r?: number; w?: number; h?: number; frame?: string; glow?: string; ei?: number }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      <B p={[0, 0, 0]} s={[w + 0.16, h + 0.16, 0.12]} c={frame} />
      <B p={[0, 0, 0.04]} s={[w, h, 0.06]} m={mat(glow, { emissive: glow, ei })} cast={false} />
      <B p={[0, 0, 0.08]} s={[0.06, h, 0.04]} c={frame} />
      <B p={[0, 0, 0.08]} s={[w, 0.06, 0.04]} c={frame} />
    </group>
  );
}
export function Skull({ p, r = 0, s = 1 }: { p: V3; r?: number; s?: number }) {
  const bone = mat('#e6dcc6', { rough: 0.6 });
  return (
    <group position={p} rotation={[0, r, 0]} scale={s}>
      <mesh material={bone} scale={[0.22, 0.2, 0.3]} castShadow><sphereGeometry args={[1, 12, 10]} /></mesh>
      <mesh material={bone} position={[0, -0.06, 0.25]} scale={[0.12, 0.1, 0.18]}><sphereGeometry args={[1, 10, 8]} /></mesh>
      {[-1, 1].map((sx) => (
        <group key={sx} position={[sx * 0.12, 0.12, -0.05]} rotation={[0, 0, sx * -0.6]}>
          <Cyl p={[0, 0.25, 0]} r={0.025} rt={0.015} h={0.5} m={bone} />
          <Cyl p={[sx * 0.1, 0.35, 0]} r={0.02} rt={0.01} h={0.25} m={bone} rot={[0, 0, sx * -0.9]} />
          <Cyl p={[sx * -0.05, 0.45, 0.04]} r={0.02} rt={0.01} h={0.2} m={bone} rot={[0.3, 0, sx * 0.6]} />
        </group>
      ))}
    </group>
  );
}
export function Banner({ p, r = 0, c = '#9b2224', w = 0.7, h = 1.4 }: { p: V3; r?: number; c?: string; w?: number; h?: number }) {
  return (
    <group position={p} rotation={[0, r, 0]}>
      <Cyl p={[0, h / 2 + 0.05, 0]} r={0.03} h={w + 0.2} c="#5e3b22" rot={[0, 0, Math.PI / 2]} />
      <mesh position={[0, 0, 0.02]} castShadow material={mat(c, { map: 'fabric', side: THREE.DoubleSide })}>
        <shapeGeometry args={[bannerShape(w, h)]} />
      </mesh>
      <mesh position={[0, 0.1, 0.03]} material={mat('#e0b34a', { metal: 0.6, rough: 0.4, emissive: '#5a3a00', ei: 0.4 })}><circleGeometry args={[w * 0.22, 6]} /></mesh>
    </group>
  );
}
const shapes = new Map<string, THREE.Shape>();
function bannerShape(w: number, h: number) {
  const k = `${w}:${h}`;
  if (!shapes.has(k)) {
    const s = new THREE.Shape();
    s.moveTo(-w / 2, h / 2); s.lineTo(w / 2, h / 2); s.lineTo(w / 2, -h / 2); s.lineTo(0, -h / 2 + 0.22); s.lineTo(-w / 2, -h / 2); s.closePath();
    shapes.set(k, s);
  }
  return shapes.get(k)!;
}
export function Column({ p, h = 3.6, c = '#e9e1d0' }: { p: V3; h?: number; c?: string }) {
  const m = mat(c, { rough: 0.6 });
  return (
    <group position={p}>
      <B p={[0, 0.1, 0]} s={[0.6, 0.2, 0.6]} m={m} />
      <mesh position={[0, h / 2, 0]} material={m} castShadow receiveShadow><cylinderGeometry args={[0.2, 0.24, h - 0.4, 16]} /></mesh>
      <B p={[0, h - 0.1, 0]} s={[0.62, 0.2, 0.62]} m={m} />
    </group>
  );
}

/** A real modelled prop (KayKit, CC0) loaded from a compressed GLB. `h` = target height in world units. */
export function GltfProp({ name, p, r = [0, 0, 0], s, h }: { name: string; p: V3; r?: V3; s?: number; h?: number }) {
  const ref = useRef<THREE.Group>(null);
  const size = (PROP_SIZES as Record<string, number[]>)[name];
  const scale = h && size ? h / size[1] : s ?? 0.6;
  useEffect(() => {
    let alive = true;
    loadProp(name).then((g) => {
      if (!alive || !ref.current) return;
      const obj = g.scene.clone(true);
      obj.traverse((o) => { if ((o as THREE.Mesh).isMesh) { o.castShadow = true; o.receiveShadow = true; } });
      ref.current.clear(); ref.current.add(obj);
    }).catch(() => {});
    return () => { alive = false; };
  }, [name]);
  return <group ref={ref} position={p} rotation={r} scale={scale} />;
}

// ───────── Forest all around the house: GPU instancing, one draw call per tree part ─────────
interface ForestKind { name: string; h: number; weight: number }
const FOREST: Record<'wild' | 'park' | 'colony', ForestKind[]> = {
  wild: [{ name: 'tree_4_a', h: 5.5, weight: 3 }, { name: 'tree_4_b', h: 5.0, weight: 2 }, { name: 'tree_1_a', h: 4.6, weight: 2 }, { name: 'tree_3_a', h: 4.2, weight: 2 }, { name: 'bush_4_a', h: 0.9, weight: 3 }, { name: 'rock_3_c', h: 0.8, weight: 1 }],
  park: [{ name: 'tree_1_b', h: 4.2, weight: 3 }, { name: 'tree_2_a', h: 4.6, weight: 2 }, { name: 'bush_1_a', h: 0.8, weight: 4 }],
  colony: [{ name: 'tree_bare_1_a', h: 3.6, weight: 2 }, { name: 'rock_3_h', h: 1.2, weight: 3 }, { name: 'rock_2_b', h: 0.7, weight: 3 }],
};
function mulberry(seed: number) { return () => { seed |= 0; seed = (seed + 0x6d2b79f5) | 0; let t = Math.imul(seed ^ (seed >>> 15), 1 | seed); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ───────── Roads and the world on the horizon ─────────
type Far = [string, number, number, number, number]; // name, x, z, height, rotation
// Buildings of each era, in the order they are laid out along the arc behind the house
const SKYLINE: Record<number, [string, number][]> = {
  0: [],
  1: [['building_home_A_red', 2.2], ['building_grain', 1.8], ['building_home_B_yellow', 2.4], ['building_home_A_blue', 2.2], ['building_home_B_yellow', 2.2]],
  2: [['building_market_yellow', 2.6], ['building_home_A_red', 2.2], ['building_tower_A_blue', 4.2], ['building_church_blue', 4.0], ['building_home_B_yellow', 2.4], ['building_watermill_red', 2.8]],
  3: [['building_windmill_red', 4.4], ['building_blacksmith_red', 2.6], ['building_castle_blue', 7.5], ['building_tavern_green', 2.8], ['building_church_blue', 4.6], ['building_home_A_red', 2.4], ['building_lumbermill_green', 2.8]],
  4: [['building_C_withoutBase', 7], ['watertower', 5], ['building_E_withoutBase', 8], ['building_A_withoutBase', 7], ['building_G_withoutBase', 8], ['building_windmill_red', 4.2]],
  5: [['building_C_withoutBase', 9], ['building_H_withoutBase', 8], ['building_E_withoutBase', 11], ['building_G_withoutBase', 12], ['building_A_withoutBase', 10], ['watertower', 5], ['building_E_withoutBase', 10]],
  6: [['basemodule_A', 3.2], ['structure_low', 2.2], ['windturbine_tall', 9], ['drill_structure', 5], ['lander_A', 2.4]],
};
const PROP_W = PROP_SIZES as Record<string, number[]>;
/** Lay the skyline out on an arc behind the house, never overlapping and keeping clear of the road. */
function layoutSkyline(era: number): Far[] {
  const list = SKYLINE[era] ?? [];
  const out: Far[] = [];
  const placed: { x: number; z: number; r: number }[] = [];
  let a = Math.PI * 0.62; // start at the left side and sweep behind the house to the right
  for (const [name, h] of list) {
    const sz = PROP_W[name] ?? [1, 1, 1];
    const k = h / Math.max(0.001, sz[1]);
    const r = Math.hypot(sz[0], sz[2]) * k * 0.55 + 0.6; // footprint radius with a margin
    for (let guard = 0; guard < 200; guard++, a += 0.02) {
      const R = 15 + (out.length % 2) * 3;
      const x = Math.cos(a) * R, z = -Math.abs(Math.sin(a)) * R - (Math.cos(a) < 0 ? 0 : 0);
      const px = Math.cos(a) < 0 ? x : x, pz = Math.cos(a) < 0 ? -Math.abs(z) : z;
      if (px + pz > -6) continue; // stay behind the house
      if (Math.abs(px - ROAD_X) < r + 1.6) continue; // keep the road clear
      if (placed.some((p) => Math.hypot(p.x - px, p.z - pz) < p.r + r)) continue;
      placed.push({ x: px, z: pz, r });
      out.push([name, +px.toFixed(2), +pz.toFixed(2), h, Math.atan2(-px, -pz) + Math.PI]);
      a += 0.12;
      break;
    }
  }
  return out;
}
const HORIZON: Record<number, { road?: 'dirt' | 'stone' | 'asphalt'; far: Far[] }> = {};
const ROADS: Record<number, 'dirt' | 'stone' | 'asphalt' | undefined> = { 1: 'dirt', 2: 'dirt', 3: 'stone', 4: 'stone', 5: 'asphalt' };
const ROAD_X = 3.0;
for (let e = 0; e <= 6; e++) HORIZON[e] = { road: ROADS[e], far: layoutSkyline(e) };
function Road({ kind }: { kind: 'dirt' | 'stone' | 'asphalt' }) {
  const len = 24, z0 = -6.4;
  if (kind === 'asphalt') return <group>{Array.from({ length: 12 }, (_, i) => <GltfProp key={i} name="road_straight" p={[ROAD_X, -0.04, z0 - 1 - i * 2]} s={1} />)}</group>;
  return (
    <mesh rotation={[-Math.PI / 2, 0, Math.PI / 2]} position={[ROAD_X, -0.015, z0 - len / 2]} receiveShadow material={mat(kind === 'dirt' ? '#8a6a46' : '#9a948a', { map: kind === 'dirt' ? 'dirt' : 'flagstone', rep: [8, 1] })}>
      <planeGeometry args={[len, 1.8]} />
    </mesh>
  );
}
export function Horizon({ era }: { era: number }) {
  const h = HORIZON[era] ?? HORIZON[0];
  return (
    <group>
      {h.road && <Road kind={h.road} />}
      {h.far.map(([n, x, z, hh, r], i) => <GltfProp key={n + i} name={n} p={[x, -0.03, z]} h={hh} r={[0, r, 0]} />)}
    </group>
  );
}

export function Forest({ era }: { era: number }) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    const kinds = era >= 6 ? FOREST.colony : era === 5 ? FOREST.park : FOREST.wild;
    const rnd = mulberry(1000 + era);
    const total = kinds.reduce((a, k) => a + k.weight, 0);
    const count = era >= 5 ? 110 : 240;
    // place: a ring around the island; the side facing the camera keeps only low bushes and rocks
    const spots: { kind: ForestKind; x: number; z: number; rot: number; sc: number }[] = [];
    let guard = 0;
    while (spots.length < count && guard++ < count * 20) {
      const a = rnd() * Math.PI * 2, r = 8 + Math.sqrt(rnd()) * 18;
      const x = Math.cos(a) * r, z = Math.sin(a) * r;
      if (Math.abs(x) < 7.4 && Math.abs(z) < 7.4) continue;
      if (HORIZON[era]?.road && z < -5 && Math.abs(x - ROAD_X) < 2.2) continue; // the road
      if ((HORIZON[era]?.far ?? []).some(([, bx, bz, bh]) => Math.hypot(x - bx, z - bz) < 2.2 + bh * 0.3)) continue; // buildings
      let pickW = rnd() * total, kind = kinds[0];
      for (const k of kinds) { pickW -= k.weight; if (pickW <= 0) { kind = k; break; } }
      const front = x + z > -1 && Math.abs(x - z) < 13; // on the camera's side: nothing tall may hide the house
      if (front && kind.h > 1.5) continue;
      spots.push({ kind, x, z, rot: rnd() * Math.PI * 2, sc: 0.8 + rnd() * 0.45 });
    }
    let alive = true;
    const group = ref.current!;
    const made: THREE.InstancedMesh[] = [];
    Promise.all(kinds.map((k) => loadProp(k.name).then((g) => ({ k, g })).catch(() => null))).then((loaded) => {
      if (!alive) return;
      const m = new THREE.Matrix4(), place = new THREE.Matrix4(), q = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0);
      for (const item of loaded) {
        if (!item) continue;
        const mine = spots.filter((s) => s.kind === item.k);
        if (!mine.length) continue;
        const box = new THREE.Box3().setFromObject(item.g.scene);
        const unit = item.k.h / Math.max(0.001, box.max.y - box.min.y);
        item.g.scene.updateMatrixWorld(true);
        item.g.scene.traverse((o) => {
          const mesh = o as THREE.Mesh;
          if (!mesh.isMesh) return;
          const im = new THREE.InstancedMesh(mesh.geometry, mesh.material, mine.length);
          mine.forEach((s, i) => {
            q.setFromAxisAngle(up, s.rot);
            place.compose(new THREE.Vector3(s.x, 0, s.z), q, new THREE.Vector3().setScalar(unit * s.sc));
            m.multiplyMatrices(place, mesh.matrixWorld);
            im.setMatrixAt(i, m);
          });
          im.instanceMatrix.needsUpdate = true;
          im.castShadow = false; im.receiveShadow = false;
          im.frustumCulled = false;
          group.add(im); made.push(im);
        });
      }
    });
    return () => { alive = false; for (const im of made) { group.remove(im); im.dispose(); } };
  }, [era]);
  return (
    <group>
      {/* the meadow the forest stands on, level with the island top */}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -0.04, 0]} receiveShadow material={mat(era >= 6 ? '#8a8f96' : era === 5 ? '#6f8f4a' : '#4f6e2e', { map: era >= 6 ? 'dirt' : 'grass', rep: [14, 14] })}>
        <circleGeometry args={[34, 64]} />
      </mesh>
      <group ref={ref} />
      <Horizon era={era} />
    </group>
  );
}
