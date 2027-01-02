import { useContext, useEffect, useMemo, useRef } from 'react';
import * as THREE from 'three';
import { type Home, Land, RIVER, ROAD_AT, houseLand, noise2 } from './Terrain';
import { softRoad } from './look';
import { Smoke } from './Flame';
import { mat } from './textures';
import { loadProp } from './models';
import { useStore } from '../store';
import { Wear, wornBox, wornMat } from './worn';
import { Copies, mulberry, reach, SIZE, type Copy } from './instanced';

export type V3 = [number, number, number];
/** Plain slabs are only for walls, floors and masonry; everything that stands in a room is a real model. */
export function B({ p, s, c, m, r, cast = true }: { p: V3; s: V3; c?: string; m?: THREE.Material; r?: V3; cast?: boolean }) {
  const wear = useContext(Wear), k = m ?? mat(c ?? '#888'); // things that glow are new and stay straight
  if (!cast) return <mesh position={p} rotation={r} receiveShadow material={k}><boxGeometry args={s} /></mesh>;
  return <mesh position={p} rotation={r} castShadow receiveShadow material={wornMat(k)} geometry={wornBox(s, undefined, wear)} />;
}

export { Flame as Fire } from './Flame';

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
      // whatever the model's own pivot is, it stands on its lowest point with its middle over the given place
      if (size && size.length > 3) obj.position.add(new THREE.Vector3(-size[3] - size[0] / 2, -size[4], -size[5] - size[2] / 2));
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
  { ground: '#7d9150', trees: [T('tree_4_a', 5.2, 3), T('tree_4_b', 4.8, 2), T('tree_1_a', 4.2, 2), T('tree_bare_2_c', 3.6)], low: [T('bush_1_a', 0.7, 2), T('rock_3_c', 0.8), T('grass_2_d', 0.5, 2), T('rock_1_e', 0.5)], count: 84, town: [], yard: [['v_deer', 1.7, 9.5, -7.5, -0.8]] },
  { ground: '#97a552', road: { map: 'dirt', c: '#ffe3bd' }, trees: [T('tree_1_a', 4.0, 2), T('tree_1_a', 4.2), T('tree_3_a', 3.6, 2)], low: [T('bush_1_a', 0.7, 2), T('grass_2_d', 0.5, 3), T('v_flowers', 0.5, 2), T('rock_1_a', 0.4)], count: 34, town: [['v_hut', 2.8], ['building_grain', 0.6], ['v_hut', 2.6], ['v_oven', 1.6], ['v_hut', 3], ['building_grain', 0.6]], yard: [['fence_wood_straight', 0.7, 6.1, -4.4], ['fence_wood_straight', 0.7, 6.1, -2.93], ['v_sheep', 0.95, 10.2, 0.5, -1.2], ['v_sheep', 0.85, 11, -0.8, 0.4], ['v_haycart', 1.5, 10.6, -4.2, 0.4]] },
  { ground: '#c3ad68', road: { map: 'flagstone', c: '#fff0d4' }, trees: [T('tree_3_a', 3.8, 2), T('tree_3_c', 3.4), T('tree_single_B', 3.2, 3)], low: [T('bush_3_a', 0.6, 2), T('grass_1_c', 0.45), T('cactus_medium_A', 0.6), T('rock_1_a', 0.4)], count: 28, town: [['v_mudhouse', 3.4], ['v_arcade', 2.2], ['v_gate', 4], ['building_tower_B_yellow', 4.2], ['v_mudhouse', 3], ['v_pottery', 2.2]], yard: [['v_pots', 0.8, 6.2, -4.2], ['v_camel', 2.1, 10.4, -3.6, -1], ['v_fountain', 2.4, 10.8, 1.6, -0.8]] },
  { ground: '#7fa04e', road: { map: 'flagstone' }, trees: [T('tree_single_A', 3.6, 3), T('tree_1_a', 4.0, 2), T('tree_4_a', 4.8, 2)], low: [T('bush_1_a', 0.6, 2), T('grass_2_d', 0.5, 2), T('v_flowers', 0.5, 2)], count: 32, town: [['building_windmill_red', 4.2], ['building_blacksmith_red', 2.4], ['building_castle_blue', 6.4], ['building_tavern_green', 2.8], ['building_church_blue', 4.2], ['building_home_A_red', 2.2], ['building_home_A_green', 2.2]], yard: [['building_well_yellow', 1.6, 10.6, -4.4], ['v_horse', 1.7, 10.6, 0.8, -1.3], ['post_lantern', 2.2, 6.2, 2.9, -1.4]] },
  { ground: '#9a9484', road: { map: 'flagstone', c: '#c8c2b8' }, trees: [T('tree_single_B', 3.4, 2), T('tree_1_a', 3.8)], low: [T('bush_1_a', 0.6, 3), T('box_A', 0.5), T('barrel_small', 0.6)], count: 14, town: [['building_C_withoutBase', 5.4], ['watertower', 4], ['building_D_withoutBase', 5.8], ['building_B_withoutBase', 5], ['building_H_withoutBase', 6.2], ['v_signalbox', 3.4]], yard: [['streetlight', 3.2, 6.2, 2.6, -1.57], ['v_oildrum', 0.8, 6.1, -4.4], ['crates_stacked', 1, 10.4, -4.8, 0.3], ['v_semaphore', 3.2, 10.6, 1.4, -0.8]] },
  { ground: '#86a860', road: 'asphalt', trees: [T('tree_1_b', 3.8, 2), T('tree_1_a', 3.8, 2), T('tree_1_b', 3.6)], low: [T('bush_1_a', 0.7, 3), T('bush', 0.7, 2), T('v_flowers', 0.45, 2)], count: 22, town: [['building_C_withoutBase', 6.4], ['building_G_withoutBase', 7.4], ['building_A_withoutBase', 5.8], ['building_E_withoutBase', 7], ['building_H_withoutBase', 7], ['building_F_withoutBase', 5.8]], yard: [['streetlight', 3.2, 6.1, 3.0, -1.57], ['car_sedan', 1.2, 8.25, -2.2], ['v_bicycle', 1.05, 6.0, -1.6, 1.57], ['firehydrant', 0.65, 6.1, -4.4], ['v_busstop', 2.3, 10.7, -5.4, -1.57]] },
  { ground: '#b4c8d4', trees: [T('tree_1_b', 3.6, 3), T('tree_1_a', 3.8, 2)], low: [T('v_planter', 0.6, 2), T('bush_1_a', 0.7, 2), T('lights', 1.2)], count: 16, town: [['basemodule_E', 3.2], ['windturbine_tall', 7.5], ['basemodule_B', 2.8], ['v_telescope', 3.6], ['structure_tall', 3.6], ['basemodule_garage', 2.8], ['windturbine_low', 5]], yard: [['solarpanel', 1.2, 10.5, -4.4, -0.8], ['spacetruck', 1.5, 8.4, -2.0], ['v_rocket', 5.5, 11.2, 1.8], ['landingpad_large', 0.4, 11.2, 1.8]] },
];
/** The family went south: dry sand, thin trees and bones instead of the cold wood. */
export const SOUTH: Partial<Around> = {
  ground: '#c6b07a', trees: [T('tree_3_a', 3.6, 2), T('tree_3_c', 3.4, 2), T('tree_single_B', 3.2, 2)], low: [T('bush_3_a', 0.6, 2), T('grass_1_c', 0.45, 3), T('rock_1_a', 0.45, 2), T('rock_3_c', 0.8), T('bone_B', 0.3)], count: 30,
};
const CAMEL: Around['yard'][0] = ['v_camel', 2.1, 9.5, -7.5, -0.8];
/** The great work of each age on its own ground beside the house: [model, height, dx, dz, turn], and the heaps of the first step. */
type Bit = [string, number, number, number, number];
const SITE: { heap: Bit[]; whole: Bit[] }[] = [
  { heap: [['resource_lumber', 0.5, 1.6, 0.6, 0.4]], whole: Array.from({ length: 7 }, (_, i): Bit => [i % 2 ? 'rock_3_k' : 'rock_3_m', 1.05 - (i % 3) * 0.12, Math.cos(i * 0.898) * 2.3 - 1.5, Math.sin(i * 0.898) * 2.3 + 1.4, i]) },
  { heap: [['resource_lumber', 0.6, 0, 0.6, 0.4], ['resource_stone', 0.5, 1.2, -0.6, 0]], whole: [['v_barn', 3.6, 0, 0, 0.8]] },
  { heap: [['resource_stone', 0.7, 0, 0.6, 0.4], ['resource_lumber', 0.6, 1.3, -0.5, 0]], whole: [['v_gate', 3.5, 0, 0, 0.8]] },
  { heap: [['resource_stone', 0.7, 0, 0.6, 0.4], ['resource_lumber', 0.6, 1.3, -0.5, 0]], whole: [['building_church_blue', 6.2, 0, 0, 0.8]] },
  { heap: [['resource_stone', 0.7, 0, 0.6, 0.4], ['crates_stacked', 0.9, 1.3, -0.5, 0]], whole: [['watertower', 6.4, 0, 0, 0.8]] },
  { heap: [['box_large', 0.7, 0, 0.6, 0.4], ['resource_lumber', 0.5, 1.3, -0.5, 0]], whole: [['v_telescope', 4, 0, 0, 0.9]] },
  { heap: [['cargo_A_stacked', 1.1, 0, 0.6, 0.4], ['box_large', 0.7, 1.4, -0.5, 0]], whole: [['v_rocket', 9.5, 0, 0, 0]] },
];
const SITE_AT = { x: -10.6, z: 4.3, r: 2.9 };
/** What already stands on the site: heaps, then scaffolding, then the work itself. */
function GreatWork({ era, y }: { era: number; y: number }) {
  const n = useStore((s) => s.game?.works?.[era] ?? 0); if (!n) return null;
  const { heap, whole } = SITE[era];
  const bits: Bit[] = n >= 3 ? whole : era === 0 ? [...heap, ...whole.slice(0, n * 2)] : n === 2 ? [['building_scaffolding', 3, 0, 0, 0.8], ...heap.map(([m, h, dx, dz, r]): Bit => [m, h, dx + 1.6, dz + 1.3, r])] : heap;
  return <group position={[SITE_AT.x, y, SITE_AT.z]}>{bits.map(([m, h, dx, dz, r], i) => <GltfProp key={m + i} name={m} p={[dx, 0, dz]} h={h} r={[0, r, 0]} />)}</group>;
}
const ROAD_X = ROAD_AT, ROAD_W = 2.3;
/** Ground tiles, a straight road past the door, woods that never reach into the house, a town on the horizon. */
const WHEAT = new THREE.MeshStandardMaterial({ color: '#e2b04a', roughness: 0.9, side: THREE.DoubleSide });
export function Forest({ era, home }: { era: number; home: Home }) {
  const river = home === 'river';
  const south = useStore((s) => era < 2 && !!s.game?.flags.south);
  const A = useMemo(() => (south ? { ...AROUND[era], ...SOUTH, yard: era === 0 ? [CAMEL] : AROUND[era].yard } : AROUND[era]), [era, south]);
  const ground = useMemo(() => houseLand(era, home), [era, home]);
  const set = useMemo(() => {
    const rnd = mulberry(1000 + era);
    const wet = (x: number, z: number, r: number) => river && Math.abs(z - RIVER.z(x)) < RIVER.half + 0.5 + r;
    const taken: { x: number; z: number; r: number }[] = A.yard.map(([n, h, x, z]) => ({ x, z, r: reach(n, h) + 0.3 })); taken.push(SITE_AT);
    const town = new Map<string, Copy[]>();
    const put = (m: Map<string, Copy[]>, n: string, c: Copy) => { const l = m.get(n) ?? []; l.push(c); m.set(n, l); };
    // the town stands in an arc behind the walls, each building on its own ground
    let a = Math.PI * 0.86;
    for (let k = 0; k < A.town.length * 2 && a < Math.PI * 1.66; k++) {
      const [n, h] = A.town[k % A.town.length]; const r = reach(n, h) * 1.15 + 0.25; const R = 11.4 + (k % 2) * 3.2;
      a += (r / R) * 1.05; const x = Math.cos(a) * R, z = Math.sin(a) * R; a += (r / R) * 1.05;
      if (Math.max(Math.abs(x), Math.abs(z)) < 6.4 + r || Math.abs(x - ROAD_X) < r + ROAD_W || wet(x, z, r) || taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r)) continue;
      taken.push({ x, z, r }); put(town, n, { x, z, h, y: ground(x, z) - 0.08, rot: /hill|mountain/.test(n) ? rnd() * 6 : Math.PI / 4 + (rnd() - 0.5) * 0.4 });
    }
    const wild = new Map<string, Copy[]>();
    const choose = (l: Kind[]) => { let q = rnd() * l.reduce((s, k) => s + k.w, 0); for (const k of l) { q -= k.w; if (q <= 0) return k; } return l[0]; };
    const scatter = (list: Kind[], count: number, low: boolean) => {
      for (let g = 0, made = 0; g < count * 30 && made < count; g++) {
        const k = choose(list), h = k.h * (0.8 + rnd() * 0.4), r = reach(k.n, h);
        const ang = rnd() * Math.PI * 2, R = 7 + Math.sqrt(rnd()) * 17; const x = Math.cos(ang) * R, z = Math.sin(ang) * R;
        // the whole crown stays outside the walls, not just the trunk
        if (Math.max(Math.abs(x), Math.abs(z)) < 6.1 + r) continue;
        if (A.road && Math.abs(x - ROAD_X) < ROAD_W / 2 + r + 0.15) continue;
        if (wet(x, z, low ? 0 : r * 0.5)) continue;
        if (!low && x + z > -3 && Math.abs(x - z) < 15) continue; // nothing tall between the viewer and the house
        if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r * 0.8)) continue;
        taken.push({ x, z, r: r * 0.8 }); put(wild, k.n, { x, z, h, y: ground(x, z) - 0.05, rot: rnd() * 6.28 }); made++;
      }
    };
    const wheat: Copy[] = [];
    // every home has a face of its own: open fields, or a wall of trees
    if (home === 'plain') {
      taken.push(...[-4.5, -1.5, 1.5, 4.5].map((x) => ({ x, z: 7, r: 1.5 }))); // the place before the door, where the family stands
      for (let i = 0; i < 9; i++) { const x = -14 + rnd() * 19, z = 7.6 + rnd() * 8; if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + 0.9)) continue; taken.push({ x, z, r: 0.8 }); put(wild, 'v_bale', { x, z, h: 0.8, y: ground(x, z) - 0.05, rot: rnd() * 6 }); }
      for (let z = 7.1; z < 17; z += 0.5) for (let x = -19; x < 5.6; x += 0.42) { const px = x + (rnd() - 0.5) * 0.22, pz = z + (rnd() - 0.5) * 0.12; if (Math.sin(px * 0.21 + 2) + Math.sin(pz * 0.5) * 0.5 < -0.35 || taken.some((q) => Math.hypot(q.x - px, q.z - pz) < q.r + 0.15)) continue; wheat.push({ x: px, z: pz, y: ground(px, pz) - 0.03, h: 0.5 + rnd() * 0.18, rot: rnd() * 6.28 }); }
    }
    if (home === 'forest') for (let i = 0, made = 0; i < 900 && made < 64; i++) {
      const k = choose(A.trees), h = k.h * (0.85 + rnd() * 0.5), r = reach(k.n, h); const near = rnd() < 0.55; const x = near ? -14 + rnd() * 20 : (rnd() - 0.5) * 44, z = near ? 8.6 + rnd() * 9 : (rnd() - 0.5) * 44;
      if (Math.max(Math.abs(x), Math.abs(z)) < 6.3 + r || (A.road && Math.abs(x - ROAD_X) < ROAD_W / 2 + r + 0.2)) continue;
      if (x + z > 0 && (z - x < 9 && x - z < 9)) continue; // never between the viewer and the house
      if (taken.some((q) => Math.hypot(q.x - x, q.z - z) < q.r + r * 0.55)) continue;
      taken.push({ x, z, r: r * 0.6 }); put(wild, k.n, { x, z, h, y: ground(x, z) - 0.05, rot: rnd() * 6.28 }); made++;
    }
    scatter(A.trees, home === 'plain' ? 8 : A.count, false); scatter(A.low, home === 'plain' ? 26 : 46, true);
    // reeds and stones along both banks
    if (river) for (let i = 0; i < 44; i++) { const x = -22 + rnd() * 42, side = rnd() < 0.5 ? -1 : 1; if (Math.abs(x - ROAD_X) < 2 && A.road) continue; const z = RIVER.z(x) + side * (RIVER.half - 0.25 + rnd() * 0.7); const n = era === 6 ? 'grass_2_d' : ['waterplant_A', 'waterplant_B', 'grass_2_d', 'grass_1_c', 'rock_1_a', 'rock_1_e'][Math.floor(rnd() * 6)]; const h = /rock/.test(n) ? 0.2 + rnd() * 0.25 : /water/.test(n) ? 0.55 + rnd() * 0.3 : 0.4; put(wild, n, { x, z, h, y: Math.max(ground(x, z), -0.32) - 0.04, rot: rnd() * 6 }); }
    const grass: Copy[] = []; for (let i = 0; i < 700 && grass.length < 150; i++) { const x = (rnd() - 0.5) * 40, z = (rnd() - 0.5) * 40; if (Math.max(Math.abs(x), Math.abs(z)) < 5.7 || (A.road && Math.abs(x - ROAD_X) < 1.5) || wet(x, z, -0.2) || noise2(x * 0.4, z * 0.4) < 0.45) continue; grass.push({ x, z, y: ground(x, z) - 0.03, h: 0.2 + rnd() * 0.22, rot: rnd() * 6.28 }); }
    const asphalt: Copy[] = A.road === 'asphalt' ? Array.from({ length: 24 }, (_, i) => ({ x: ROAD_X, z: -24 + i * 2.3, y: -0.075, s: 1.15 })) : [];
    return { grass, wheat, town: [...town], wild: [...wild], asphalt };
  }, [era, A, ground, home, river]);
  const road = useMemo(() => (A.road && A.road !== 'asphalt' ? softRoad(mat(A.road.c ?? '#ffffff', { map: A.road.map, rep: [1, 22] })) : null), [A]);
  const bank = RIVER.z(ROAD_X);
  return (
    <group>
      <Land color={A.ground} height={ground} sky={era === 6 ? '#bfe4ff' : '#a9cdf0'} snow={(era === 0 && !south) || era === 6} dry={era === 2 || south} water={river} />
      <Copies name="grass_2_d" at={set.grass} />
      <Copies name="grass_2_d" at={set.wheat} skin={WHEAT} />
      {A.road && river && <group position={[ROAD_X, 0, bank]}>
        {/* the deck lies over the road, so it reads as a bridge; two beams carry it, rails run along it */}
        <B p={[0, A.road === 'asphalt' ? -0.16 : -0.05, 0]} s={[ROAD_W + 0.3, 0.26, 4.7]} m={mat(era === 1 ? '#ffffff' : '#d8cfc2', { map: era === 1 ? 'planks' : 'flagstone', rep: [1, 2] })} />
        {[-1, 1].map((sd) => <B key={'beam' + sd} p={[sd * (ROAD_W / 2 + 0.05), -0.24, 0]} s={[0.2, 0.34, 5.1]} m={mat(era === 1 ? '#c9a27a' : '#a59c90', { map: era === 1 ? 'planks' : 'flagstone', rep: [0.3, 2] })} />)}
        {[-1, 1].map((sd) => [-1.47, 0, 1.47].map((z) => <GltfProp key={sd + ':' + z} name="fence_wood_straight" p={[sd * (ROAD_W / 2 + 0.05), A.road === 'asphalt' ? -0.04 : 0.06, z]} h={0.5} r={[0, 0, 0]} />))}
      </group>}
      {A.road && A.road !== 'asphalt' && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[ROAD_X, 0.0, 0]} receiveShadow material={road!}><planeGeometry args={[ROAD_W + 0.7, 60]} /></mesh>
      )}
      <Copies name="road_straight" at={set.asphalt} receive />
      {set.town.map(([n, at]) => <Copies key={'t' + n} name={n} at={at} tint={A.ground} />)}
      {set.wild.map(([n, at]) => <Copies key={'w' + n} name={n} at={at} />)}
      {/* chimneys of the industrial town smoke over three of its houses */}
      {era === 4 && set.town.flatMap(([n, at]) => (n.startsWith('building_') ? at.map((c) => ({ c, n })) : [])).slice(0, 3).map(({ c }, i) => <Smoke key={'s' + i} p={[c.x, (c.y ?? 0) + (c.h ?? 5), c.z]} s={1.1} n={14} rise={2.8} color="#d8d4d0" />)}
      <GreatWork era={era} y={ground(SITE_AT.x, SITE_AT.z) - 0.04} />
      {A.yard.map(([n, h, x, z, r], i) => <GltfProp key={n + i} name={n} p={[x, ground(x, z) - 0.02, z]} h={h} r={[0, r ?? 0, 0]} />)}
    </group>
  );
}
