import { useFrame } from '@react-three/fiber';
import { useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { flameMat, glowMat, mat } from './textures';
import { loadProp } from './models';
import { Copies, mulberry, reach, SIZE, type Copy } from './instanced';

export type V3 = [number, number, number];
/** Plain slabs are only for walls, floors and masonry; everything that stands in a room is a real model. */
export function B({ p, s, c, m, r, cast = true }: { p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3; cast?: boolean }) {
  return <mesh position={p} rotation={r} castShadow={cast} receiveShadow material={m ?? mat(c ?? '#888')}><boxGeometry args={s} /></mesh>;
}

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
    if (l.current) l.current.intensity = intensity * (0.94 + Math.sin(t * 2.3) * 0.04 + Math.sin(t * 3.7) * 0.02);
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
/** A real modelled prop (KayKit, CC0) loaded from a compressed GLB. `h` = target height in world units. */
export function GltfProp({ name, p, r = [0, 0, 0], s, h }: { name: string; p: V3; r?: V3; s?: number; h?: number }) {
  const ref = useRef<THREE.Group>(null);
  const size = SIZE[name];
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

// ───────── The world around the house, different in every era ─────────
interface Kind { n: string; h: number; w: number }
interface Around { ground: string; road?: { map: string; c?: string } | 'asphalt'; trees: Kind[]; low: Kind[]; count: number; town: [string, number][]; yard: [string, number, number, number, number?][] }
const T = (n: string, h: number, w = 1): Kind => ({ n, h, w });
export const AROUND: Around[] = [
  { ground: '#7d9150', trees: [T('tree_4_a', 5.2, 3), T('tree_4_b', 4.8, 2), T('tree_1_a', 4.2, 2), T('tree_bare_1_a', 3.6)], low: [T('bush_4_a', 0.8, 2), T('rock_3_c', 0.8), T('grass_2_d', 0.5, 2), T('rock_1_e', 0.5)], count: 60, town: [['mountain_A_grass_trees', 4], ['mountain_B', 4.4], ['hills_A_trees', 2.6], ['mountain_C_grass_trees', 4.2], ['hills_C_trees', 2.6]], yard: [['v_deer', 1.7, 9.5, -7.5, -0.8]] },
  { ground: '#97a552', road: { map: 'dirt', c: '#ffe3bd' }, trees: [T('tree_1_a', 4.0, 2), T('tree_2_a', 4.2), T('tree_3_a', 3.6, 2)], low: [T('bush_1_a', 0.7, 2), T('grass_2_d', 0.5, 3), T('v_flowers', 0.5, 2), T('rock_1_a', 0.4)], count: 34, town: [['v_hut', 2.8], ['building_grain', 0.6], ['v_hut', 2.6], ['v_oven', 1.6], ['v_hut', 3], ['building_grain', 0.6], ['hills_B_trees', 2.6]], yard: [['fence_wood_straight', 0.7, 6.1, -4.4], ['fence_wood_straight', 0.7, 6.1, -2.93], ['v_sheep', 0.95, 10.2, 0.5, -1.2], ['v_sheep', 0.85, 11, -0.8, 0.4], ['v_haycart', 1.5, 10.6, -4.2, 0.4]] },
  { ground: '#c3ad68', road: { map: 'flagstone', c: '#fff0d4' }, trees: [T('tree_3_a', 3.8, 2), T('tree_3_c', 3.4), T('tree_single_B', 3.2, 3)], low: [T('bush_3_a', 0.6, 2), T('grass_1_c', 0.45), T('cactus_medium_A', 0.6), T('rock_1_a', 0.4)], count: 28, town: [['v_mudhouse', 3.4], ['v_arcade', 2.2], ['v_gate', 4], ['building_tower_B_yellow', 4.2], ['v_mudhouse', 3], ['v_pottery', 2.2]], yard: [['v_pots', 0.8, 6.2, -4.2], ['v_camel', 2.1, 10.4, -3.6, -1], ['v_fountain', 2.4, 10.8, 1.6, -0.8]] },
  { ground: '#7fa04e', road: { map: 'flagstone' }, trees: [T('tree_single_A', 3.6, 3), T('tree_1_a', 4.0, 2), T('tree_4_a', 4.8, 2)], low: [T('bush_2_b', 0.6, 2), T('grass_2_d', 0.5, 2), T('v_flowers', 0.5, 2)], count: 32, town: [['building_windmill_red', 4.2], ['building_blacksmith_red', 2.4], ['building_castle_blue', 6.4], ['building_tavern_green', 2.8], ['building_church_blue', 4.2], ['building_home_A_red', 2.2], ['building_home_A_green', 2.2]], yard: [['building_well_yellow', 1.6, 10.6, -4.4], ['v_horse', 1.7, 10.6, 0.8, -1.3], ['post_lantern', 2.2, 6.2, 2.9, -1.4]] },
  { ground: '#9a9484', road: { map: 'flagstone', c: '#c8c2b8' }, trees: [T('tree_single_B', 3.4, 2), T('tree_2_a', 3.8)], low: [T('bush_2_b', 0.6, 3), T('box_A', 0.5), T('barrel_small', 0.6)], count: 14, town: [['building_C_withoutBase', 5.4], ['watertower', 4], ['building_D_withoutBase', 5.8], ['building_B_withoutBase', 5], ['building_H_withoutBase', 6.2], ['v_signalbox', 3.4]], yard: [['streetlight', 3.2, 6.2, 2.6, -1.57], ['v_oildrum', 0.8, 6.1, -4.4], ['crates_stacked', 1, 10.4, -4.8, 0.3], ['v_semaphore', 3.2, 10.6, 1.4, -0.8]] },
  { ground: '#86a860', road: 'asphalt', trees: [T('tree_1_b', 3.8, 2), T('tree_2_a', 3.8, 2), T('tree_2_c', 3.6)], low: [T('bush_1_a', 0.7, 3), T('bush', 0.7, 2), T('v_flowers', 0.45, 2)], count: 22, town: [['building_C_withoutBase', 6.4], ['building_G_withoutBase', 7.4], ['building_A_withoutBase', 5.8], ['building_E_withoutBase', 7], ['building_H_withoutBase', 7], ['building_F_withoutBase', 5.8]], yard: [['streetlight', 3.2, 6.1, 3.0, -1.57], ['car_sedan', 1.2, 8.25, -2.2], ['v_bicycle', 1.05, 6.0, -1.6, 1.57], ['firehydrant', 0.65, 6.1, -4.4], ['v_busstop', 2.3, 10.7, -5.4, -1.57]] },
  { ground: '#b4c8d4', trees: [T('tree_2_e', 3.6, 3), T('tree_1_a', 3.8, 2)], low: [T('v_planter', 0.6, 2), T('bush_1_a', 0.7, 2), T('lights', 1.2)], count: 16, town: [['basemodule_E', 3.2], ['windturbine_tall', 7.5], ['basemodule_B', 2.8], ['v_telescope', 3.6], ['structure_tall', 3.6], ['basemodule_garage', 2.8], ['windturbine_low', 5]], yard: [['solarpanel', 1.2, 10.5, -4.4, -0.8], ['spacetruck', 1.5, 8.4, -2.0], ['v_rocket', 5.5, 11.2, 1.8], ['landingpad_large', 0.4, 11.2, 1.8]] },
];
const ROAD_X = 7.9, ROAD_W = 2.3;
/** Ground tiles, a straight road past the door, woods that never reach into the house, a town on the horizon. */
export function Forest({ era }: { era: number }) {
  const A = AROUND[era];
  const set = useMemo(() => {
    const rnd = mulberry(1000 + era);
    const tiles: Copy[] = [];
    for (let row = -12; row <= 12; row++) for (let col = -13; col <= 13; col++) {
      const x = col * 2 + (row & 1 ? 1 : 0), z = row * 1.732; const r = Math.hypot(x, z);
      if (r > 25) continue;
      tiles.push({ x, z, y: -1.03 });
    }
    const taken: { x: number; z: number; r: number }[] = A.yard.map(([n, h, x, z]) => ({ x, z, r: reach(n, h) + 0.3 }));
    const town = new Map<string, Copy[]>();
    const put = (m: Map<string, Copy[]>, n: string, c: Copy) => { const l = m.get(n) ?? []; l.push(c); m.set(n, l); };
    // the town stands in an arc behind the walls, each building on its own ground
    let a = Math.PI * 0.86;
    for (let k = 0; k < A.town.length * 2 && a < Math.PI * 1.66; k++) {
      const [n, h] = A.town[k % A.town.length]; const r = reach(n, h) * 1.15 + 0.25; const R = 11.4 + (k % 2) * 3.2;
      a += (r / R) * 1.05; const x = Math.cos(a) * R, z = Math.sin(a) * R; a += (r / R) * 1.05;
      if (Math.max(Math.abs(x), Math.abs(z)) < 6.4 + r || Math.abs(x - ROAD_X) < r + ROAD_W || taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) continue;
      taken.push({ x, z, r }); put(town, n, { x, z, h, y: -0.04, rot: /hill|mountain/.test(n) ? rnd() * 6 : Math.PI / 4 + (rnd() - 0.5) * 0.4 });
    }
    const wild = new Map<string, Copy[]>();
    const choose = (l: Kind[]) => { let q = rnd() * l.reduce((s, k) => s + k.w, 0); for (const k of l) { q -= k.w; if (q <= 0) return k; } return l[0]; };
    const scatter = (list: Kind[], count: number, low: boolean) => {
      for (let g = 0, made = 0; g < count * 30 && made < count; g++) {
        const k = choose(list), h = k.h * (0.8 + rnd() * 0.4), r = reach(k.n, h);
        const ang = rnd() * Math.PI * 2, R = 7 + Math.sqrt(rnd()) * 14; const x = Math.cos(ang) * R, z = Math.sin(ang) * R;
        // the whole crown stays outside the walls, not just the trunk
        if (Math.max(Math.abs(x), Math.abs(z)) < 6.1 + r) continue;
        if (A.road && Math.abs(x - ROAD_X) < ROAD_W / 2 + r + 0.15) continue;
        if (!low && x + z > -3 && Math.abs(x - z) < 15) continue; // nothing tall between the viewer and the house
        if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r * 0.8)) continue;
        taken.push({ x, z, r: r * 0.8 }); put(wild, k.n, { x, z, h, y: -0.03, rot: rnd() * 6.28 }); made++;
      }
    };
    scatter(A.trees, A.count, false); scatter(A.low, 34, true);
    const asphalt: Copy[] = A.road === 'asphalt' ? Array.from({ length: 24 }, (_, i) => ({ x: ROAD_X, z: -24 + i * 2.3, y: -0.075, s: 1.15 })) : [];
    return { tiles, town: [...town], wild: [...wild], asphalt };
  }, [era, A]);
  return (
    <group>
      <Copies name="hex_grass" at={set.tiles} tint={A.ground} receive />
      {A.road && A.road !== 'asphalt' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X, 0.0, 0]} receiveShadow material={mat(A.road.c ?? '#ffffff', { map: A.road.map, rep: [1, 22] })}><planeGeometry args={[ROAD_W, 50]} /></mesh>
      )}
      <Copies name="road_straight" at={set.asphalt} receive />
      {set.town.map(([n, at]) => <Copies key={'t' + n} name={n} at={at} tint={A.ground} />)}
      {set.wild.map(([n, at]) => <Copies key={'w' + n} name={n} at={at} />)}
      {A.yard.map(([n, h, x, z, r], i) => <GltfProp key={n + i} name={n} p={[x, -0.02, z]} h={h} r={[0, r ?? 0, 0]} />)}
    </group>
  );
}
