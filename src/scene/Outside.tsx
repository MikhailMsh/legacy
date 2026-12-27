// The house as a passer-by sees it. It is the very room the family lives in, seen from the same place: the two walls that are left open
// for the player are closed, the roof is on, and the same plaster, beams, frames and chimney show on the outside.
import { type ReactNode, useContext, useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ageOf, hasFire, houseLevel, known, living } from '../game/engine';
import type { Character } from '../game/types';
import { useStore } from '../store';
import { CaveLid } from './CaveRock';
import { Flame, Smoke } from './Flame';
import { dress } from './gear';
import { B, GltfProp, Window } from './kit';
import { clipsFor, instantiate, loadModel, lookFor } from './models';
import { mat } from './textures';
import { WEAR_OF, Wear, wornBox, wornMat } from './worn';

const L = Math.PI / 2, OUT = 5.33; // the outer face of the front walls
/** All four walls: the two at the back are the ones seen from inside. */
function Box4({ h, m }: { h: number; m: THREE.Material }) {
  const wear = useContext(Wear), w = wornMat(m);
  return <>{[-5.15, 5.15].map((q) => <group key={q}>
    <mesh position={[0, h / 2, q]} castShadow receiveShadow material={w} geometry={wornBox([10.6, h, 0.3], undefined, wear)} />
    <mesh position={[q, h / 2, 0]} castShadow receiveShadow material={w} geometry={wornBox([0.3, h, 10.6], undefined, wear)} />
  </group>)}</>;
}
/** A band that runs round the two visible sides. */
const Band = ({ y, t, d = 0.12, m }: { y: number; t: number; d?: number; m: THREE.Material }) => <><B p={[0, y, OUT]} s={[10.8, t, d]} m={m} /><B p={[OUT, y, 0]} s={[d, t, 10.8]} m={m} /></>;
/** A roof with two slopes; the ridge runs along x, the gable looks to the right. */
function Gable({ h, rise, m, wall, over = 0.6 }: { h: number; rise: number; m: THREE.Material; wall: THREE.Material; over?: number }) {
  const half = 5.3 + over, len = Math.hypot(half, rise * (half / 5.3)), a = Math.atan2(rise, 5.3);
  const end = useMemo(() => { const s = new THREE.Shape(); s.moveTo(-5.3, 0); s.lineTo(5.3, 0); s.lineTo(0, rise); s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: 0.3, bevelEnabled: false }); const uv = g.attributes.uv, p = g.attributes.position; for (let i = 0; i < uv.count; i++) uv.setXY(i, p.getX(i) / 10.6 + 0.5, p.getY(i) / 4); return g; }, [rise]);
  useEffect(() => () => end.dispose(), [end]);
  return (
    <group position={[0, h, 0]}>
      {[5.0, -5.3].map((x) => <mesh key={x} geometry={end} material={wall} position={[x, 0, 0]} rotation={[0, L, 0]} castShadow receiveShadow />)}
      {[1, -1].map((s) => <B key={s} p={[0, rise - (Math.sin(a) * len) / 2 + 0.12, (s * Math.cos(a) * len) / 2]} s={[10.6 + over * 2, 0.24, len]} m={m} r={[s * a, 0, 0]} />)}
      <B p={[0, rise + 0.2, 0]} s={[10.7 + over * 2, 0.2, 0.42]} m={m} />
    </group>
  );
}
/** Four slopes that meet in one point: the reed roof of the first houses. */
function Reed({ h, rise, m }: { h: number; rise: number; m: THREE.Material }) {
  return <mesh position={[0, h + rise / 2 - 0.25, 0]} rotation={[0, Math.PI / 4, 0]} castShadow receiveShadow material={m}><coneGeometry args={[6.35 * Math.SQRT2, rise, 4, 1]} /></mesh>;
}
/** Shingles of another colour: the painted boards are warm, so grey slate asks for a cold tint of its own. */
const slates = new Map<string, THREE.Material>();
function slate(rep: [number, number], r: number, g: number, b: number): THREE.Material {
  const key = `${rep}${r}${g}${b}`, old = slates.get(key); if (old) return old;
  const base = mat('#ffffff', { map: 'planks', rep }) as THREE.MeshStandardMaterial, m = base.clone(); m.userData = {}; m.color.setRGB(r, g, b); if (m.map) slates.set(key, m); return m;
}
const Door = ({ x, w = 1.4, h = 2.4, m, band, frame }: { x: number; w?: number; h?: number; m: THREE.Material; band?: string; frame: THREE.Material }) => (
  <group position={[x, 0, OUT]}>
    <B p={[0, h / 2 + 0.06, 0]} s={[w + 0.3, h + 0.2, 0.14]} m={frame} /><B p={[0, h / 2, 0.06]} s={[w, h, 0.12]} m={m} />
    {band && [0.5, h - 0.5].map((y) => <B key={y} p={[0, y, 0.13]} s={[w, 0.1, 0.05]} c={band} />)}
    <B p={[0, 0.04, 0.55]} s={[w + 0.7, 0.14, 1]} m={mat('#ffffff', { map: 'flagstone', rep: [0.6, 0.3] })} />
  </group>
);

function Village() {
  const clay = mat('#ffffff', { map: 'adobe', rep: [3, 1.2] }), wood = mat('#5a3c26', { map: 'planks', rep: [0.3, 1] });
  return <><Box4 h={3.2} m={clay} /><Reed h={3.2} rise={3.6} m={mat('#e8d2ac', { map: 'thatch', rep: [20, 5] })} />
    <Door x={0} m={mat('#c9a06a', { map: 'thatch', rep: [0.5, 1] })} frame={wood} />
    {[-3.4, 3.3].map((x) => <Window key={x} p={[x, 1.9, OUT]} w={0.7} h={0.6} frame="#5a3c26" glow="#ffd49a" ei={0.6} />)}<Window p={[OUT, 1.9, 1.6]} r={L} w={0.7} h={0.6} frame="#5a3c26" glow="#ffd49a" ei={0.6} />
    <Smoke p={[0, 6.7, 0]} s={0.7} n={12} rise={2.2} color="#d2ccc0" alpha={0.22} /></>;
}
function Ancient() {
  const wall = mat('#ffffff', { map: 'plaster', rep: [3, 1] }), stone = mat('#e9e1d0'), red = mat('#9b3a22');
  return <><Box4 h={4} m={wall} /><Band y={0.7} t={1.3} d={0.06} m={red} /><Band y={4.02} t={0.3} d={0.4} m={stone} />
    <Gable h={4.15} rise={1.9} m={mat('#b8583a', { map: 'planks', rep: [6, 1.6] })} wall={wall} over={0.5} />
    <Door x={0} w={1.6} h={2.6} m={mat('#7a4a2c', { map: 'planks', rep: [0.4, 1] })} frame={stone} />
    {[-4.5, -1.7, 1.7, 4.5].map((x) => <group key={x} position={[x, 0, 6.6]}><B p={[0, 1.8, 0]} s={[0.42, 3.4, 0.42]} m={stone} /><B p={[0, 0.12, 0]} s={[0.7, 0.24, 0.7]} m={stone} /><B p={[0, 3.45, 0]} s={[0.66, 0.2, 0.66]} m={stone} /></group>)}<B p={[0, 3.75, 6.25]} s={[10.4, 0.3, 1.9]} m={stone} />
    {[-3.1, 3.1].map((x) => <Window key={x} p={[x, 2.45, OUT]} w={0.9} h={1.3} frame="#e9e1d0" glow="#bfe0ff" ei={0.5} />)}{[-2.6, 0.6, 3.4].map((z) => <Window key={z} p={[OUT, 2.6, z]} r={L} w={0.9} h={1.3} frame="#e9e1d0" glow="#bfe0ff" ei={0.5} />)}</>;
}
function Medieval() {
  const wall = mat('#ffffff', { map: 'plaster', rep: [3, 1] }), beam = mat('#4a2c18', { map: 'planks', rep: [0.3, 1] }), stone = mat('#ffffff', { map: 'flagstone', rep: [0.6, 1.4] });
  return <><Box4 h={4.2} m={wall} />
    {[-5.1, -2.4, 0, 2.4, 5.1].map((q) => <group key={q}><B p={[q, 2.1, OUT]} s={[0.24, 4.2, 0.14]} m={beam} /><B p={[OUT, 2.1, q]} s={[0.14, 4.2, 0.24]} m={beam} /></group>)}
    <Band y={4.1} t={0.24} d={0.16} m={beam} /><Band y={1.4} t={0.18} m={beam} /><Band y={0.22} t={0.5} d={0.2} m={mat('#ffffff', { map: 'flagstone', rep: [5, 0.3] })} />
    <Gable h={4.2} rise={3.9} m={mat('#a4523a', { map: 'planks', rep: [7, 2.4] })} wall={wall} />
    {[-1, 1].map((s) => <B key={s} p={[OUT, 6.0, s * 2.55]} s={[0.14, 6.2, 0.24]} m={beam} r={[s * -0.945, 0, 0]} />)}<B p={[OUT, 6.0, 0]} s={[0.14, 3.6, 0.22]} m={beam} />
    <B p={[0, 6.6, -4.4]} s={[1.3, 5.4, 0.9]} m={stone} /><B p={[0, 9.35, -4.4]} s={[1.6, 0.25, 1.2]} c="#6e655e" /><Smoke p={[0, 9.7, -4.4]} s={0.8} n={14} rise={2.2} color="#d4d0cc" />
    <Door x={1.2} w={1.3} m={mat('#6b4226', { map: 'planks', rep: [0.3, 1] })} band="#2a2a2a" frame={beam} />
    {[-3.75, -1.2, 3.75].map((x) => <Window key={x} p={[x, 2.7, OUT]} w={0.8} h={1.0} ei={0.6} />)}{[-3.75, -1.2, 1.2, 3.75].map((z) => <Window key={z} p={[OUT, 2.7, z]} r={L} w={0.8} h={1.0} ei={0.6} />)}<GltfProp name="lantern" p={[2.3, 1.9, 5.6]} h={0.5} /></>;
}
function Industrial() {
  const brick = mat('#ffffff', { map: 'bricks', rep: [4, 1.7] }), dark = mat('#3e2416'), pale = mat('#cdbfa6');
  return <><Box4 h={4.3} m={brick} /><Band y={0.3} t={0.6} d={0.16} m={mat('#ffffff', { map: 'flagstone', rep: [5, 0.3] })} /><Band y={4.25} t={0.3} d={0.36} m={dark} />
    <Gable h={4.3} rise={3.1} m={slate([8, 2.4], 0.42, 0.62, 0.95)} wall={brick} over={0.45} />
    <B p={[0.4, 6.3, -4.4]} s={[1.1, 5, 0.8]} m={mat('#ffffff', { map: 'bricks', rep: [0.4, 1.8] })} /><B p={[0.4, 8.85, -4.4]} s={[1.4, 0.22, 1.1]} m={pale} /><Smoke p={[0.4, 9.2, -4.4]} s={0.9} n={14} rise={2.4} color="#d8d4d0" />
    <Door x={0} w={1.3} h={2.6} m={mat('#3f5a4a', { map: 'planks', rep: [0.3, 1] })} frame={dark} />
    {[-3.5, 3.5].map((x) => <group key={x}><Window p={[x, 2.4, OUT]} w={1} h={1.6} frame="#3e2416" glow="#ffd9a0" ei={0.5} /><B p={[x, 1.42, OUT + 0.08]} s={[1.5, 0.14, 0.3]} m={pale} /></group>)}
    {[-3.2, 0, 3.2].map((z) => <group key={z}><Window p={[OUT, 2.4, z]} r={L} w={1} h={1.6} frame="#3e2416" glow="#ffd9a0" ei={0.5} /><B p={[OUT + 0.08, 1.42, z]} s={[0.3, 0.14, 1.5]} m={pale} /></group>)}<Window p={[OUT + 0.02, 5.7, 0]} r={L} w={0.8} h={0.9} frame="#3e2416" glow="#ffd9a0" ei={0.5} /></>;
}
function Modern() {
  const wall = mat('#ffffff', { map: 'painted', rep: [2, 1] }), white = mat('#f6f2ea'), wood = mat('#ffffff', { map: 'lightwood', rep: [2, 1] });
  const pane = (w: number) => <><B p={[0, 0, 0]} s={[w + 0.2, 2.1, 0.12]} m={white} /><B p={[0, 0, 0.04]} s={[w, 1.9, 0.08]} m={mat('#ffe2b0', { emissive: '#ffe2b0', ei: 0.45 })} cast={false} />{[-w / 4, w / 4].map((x) => <B key={x} p={[x, 0, 0.09]} s={[0.08, 1.9, 0.06]} m={white} />)}</>;
  return <><Box4 h={4} m={wall} /><B p={[3.0, 2.0, OUT - 0.02]} s={[4.4, 4, 0.12]} m={wood} />
    <Gable h={4} rise={2.3} m={slate([8, 2], 0.5, 0.85, 1.45)} wall={wall} over={0.7} /><Band y={0.16} t={0.32} m={white} />
    <Door x={2.2} w={1.3} h={2.5} m={mat('#2f6f78')} frame={white} /><B p={[2.2, 2.95, 6]} s={[2.6, 0.14, 1.4]} m={white} />
    <group position={[-2.6, 2.05, OUT]}>{pane(3.6)}</group><group position={[4.3, 2.3, OUT]}><Window p={[0, 0, 0.04]} w={0.7} h={1.2} frame="#f6f2ea" glow="#ffe2b0" ei={0.45} /></group>
    <group position={[OUT, 2.05, 1.6]} rotation={[0, L, 0]}>{pane(3)}</group><Window p={[OUT, 2.3, -2.8]} r={L} w={1.1} h={1.3} frame="#f6f2ea" glow="#ffe2b0" ei={0.45} /></>;
}
function Future() {
  const wall = mat('#ffffff', { map: 'panel', rep: [3, 1] }), glow = mat('#4fd6e8', { basic: true }), white = mat('#eef4f7');
  const line = (y: number) => <><B p={[0, y, OUT + 0.01]} s={[10.6, 0.06, 0.04]} m={glow} cast={false} /><B p={[OUT + 0.01, y, 0]} s={[0.04, 0.06, 10.6]} m={glow} cast={false} /></>;
  const port = <><B p={[0, 0, 0]} s={[3.4, 2.1, 0.12]} m={white} /><mesh position={[0, 0, 0.08]} material={mat('#ffffff', { map: 'stars' })}><planeGeometry args={[3.2, 1.9]} /></mesh></>;
  return <><Box4 h={4.4} m={wall} />{line(0.3)}{line(3.9)}
    <B p={[0, 4.55, 0]} s={[11.4, 0.34, 11.4]} m={white} /><mesh position={[-1, 4.7, -1]} castShadow receiveShadow material={mat('#bfe6f2', { rough: 0.15, metal: 0.2, emissive: '#3a8ea0', ei: 0.25 })}><sphereGeometry args={[2.7, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2]} /></mesh>
    <GltfProp name="solarpanel" p={[3.6, 4.72, 1.2]} h={1} r={[0, L, 0]} /><GltfProp name="solarpanel" p={[3.6, 4.72, -2.4]} h={1} r={[0, L, 0]} />
    <Door x={2.6} w={1.5} h={2.6} m={mat('#9fb4c0')} frame={white} /><B p={[2.6, 2.85, OUT + 0.08]} s={[1.5, 0.08, 0.06]} m={glow} cast={false} />
    <group position={[-2.2, 2.2, OUT]}>{port}</group><group position={[OUT, 2.2, 0.4]} rotation={[0, L, 0]}>{port}</group></>;
}
const SHELL: (() => ReactNode)[] = [CaveLid, Village, Ancient, Medieval, Industrial, Modern, Future];

/** [model, height, x, z, turn, from which level of the house it stands here] — all along the front, clear of the road and the river. */
type Thing = [string, number, number, number, number, number];
export const YARDS: Thing[][] = [
  [['v_stump', 0.45, 3.4, 8.2, 0.4, 0], ['resource_lumber', 0.5, 0.4, 8.6, 0.6, 0], ['bone_A', 0.35, 8.4, 5, 1.2, 0], ['weaponrack', 1.3, 8.6, 1.8, 0.9, 1], ['v_basket', 0.7, 8, 3.4, 0, 2], ['post_skull', 1.7, 1.9, 8.4, 0.6, 3]],
  [['v_pots', 0.8, 5.9, 4.6, 0.3, 0], ['v_basket', 0.6, 4.4, 6.1, 0, 0], ['fence_wood_straight', 0.8, -5.6, 7.3, 0, 0], ['v_oven', 1.4, -7.6, 4.2, 0.3, 1], ['fence_wood_straight', 0.8, -7.4, 7.3, 0, 1], ['v_sheep', 0.9, -6.4, 6.2, 0.9, 2], ['crate_open', 0.6, 5.9, 0.4, 0.4, 3]],
  [['v_pots', 0.9, 6, 5.6, 0.3, 0], ['v_pots', 0.7, 6, -0.9, 0.8, 1], ['v_fountain', 1.5, -7.4, 5.4, 0.5, 2], ['v_stall', 2.2, -8.2, 1.4, 0.5, 3]],
  [['barrel_large', 0.95, 6, 4.4, 0, 0], ['resource_lumber', 0.6, 6, 2.4, 1.5, 0], ['v_flowers', 0.6, -3.8, 5.9, 0, 0], ['fence_wood_straight', 0.8, -5.6, 7.3, 0, 1], ['fence_wood_straight', 0.8, -7.4, 7.3, 0, 1], ['building_well_yellow', 1.9, -7.4, 4.6, 0, 2], ['v_haycart', 1.5, -8.4, 1.6, 0.7, 3]],
  [['bush_1_a', 0.7, 6, 5.4, 0, 0], ['bush_1_a', 0.7, 6, -1.6, 0, 0], ['streetlight', 3.4, -5.8, 6.9, 0, 0], ['bench', 0.5, -4.4, 6.1, 0, 1], ['v_flowers', 0.5, 4.6, 6.1, 0, 2], ['barrel_small', 0.6, 5.9, 3.4, 0, 3]],
  [['bush_1_a', 0.7, 6, 5.2, 0, 0], ['v_flowers', 0.5, -4.6, 5.9, 0, 0], ['v_flowers', 0.5, -1, 5.9, 0, 0], ['bush_1_a', 0.7, 6, -1, 0, 1], ['v_bicycle', 1, 4.6, 6.2, 0.2, 1], ['bench', 0.5, -5.6, 7, 0.2, 2], ['streetlight', 3.4, -6.8, 6.6, 0, 3]],
  [['v_planter', 0.7, 5, 6.1, 0, 0], ['lights', 1.4, -5.4, 6.8, 0, 0], ['v_planter', 0.7, -4.6, 6.1, 0, 1], ['v_robotdog', 0.8, 4.4, 7.4, 0.8, 1], ['cargo_A_stacked', 1.3, -7.2, 4, 0.4, 2], ['solarpanel', 1.4, -8.2, 1.6, 0.3, 3]],
];

function Kin({ c, age, era, i }: { c: Character; age: number; era: number; i: number }) {
  const holder = useRef<THREE.Group>(null), mixer = useRef<THREE.AnimationMixer | null>(null);
  const look = useMemo(() => lookFor(c, age, era), [c, age, era]);
  useEffect(() => {
    let on = true;
    Promise.all([loadModel(look.model), loadModel(look.head), clipsFor(look.model)]).then(([g, hg, clips]) => {
      if (!on || !holder.current) return; const inst = instantiate(g, look.model, look, era, hg); void dress(inst, look.gear, era).catch(() => {});
      holder.current.clear(); holder.current.add(inst); const m = new THREE.AnimationMixer(inst); mixer.current = m;
      const clip = clips.find((k) => k.name === (i % 2 ? 'Idle_B' : 'Idle_A')) ?? clips[0]; if (clip) { const a = m.clipAction(clip); a.play(); a.time = (i * 0.7) % clip.duration; }
    }).catch(() => {});
    return () => { on = false; mixer.current?.stopAllAction(); mixer.current = null; };
  }, [look, era, i]);
  useFrame((_, dt) => { mixer.current?.update(Math.min(dt, 0.05)); });
  // the head of the family stands in the middle, the rest on both sides; children a step nearer
  const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1), H = 1.75 * look.scale;
  // before the door on the front side; by the cave, at its mouth
  const small = age < 14 ? 0.5 : 0, [x, z] = era ? [k * 1.02 - 0.2, (era === 2 ? 7.6 : 6.75) + small] : [(k * 1.05 + 8.6 + small - Math.abs(k) * 0.2) * Math.SQRT1_2, (8.6 + small - Math.abs(k) * 0.2 - k * 1.05) * Math.SQRT1_2];
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 4 - k * 0.07, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} material={mat('#000000', { basic: true, opacity: 0.22 })}><circleGeometry args={[0.4, 18]} /></mesh>
      <group ref={holder} />
      <Html position={[0, H + 0.3, 0]} center zIndexRange={[6, 5]} style={{ pointerEvents: 'none' }}><div className="walker-tag">{known(c)}</div></Html>
    </group>
  );
}

export function Outside({ era }: { era: number }) {
  const g = useStore((s) => s.game); if (!g) return null;
  const Shell = SHELL[era], level = houseLevel(g);
  const kin = living(g).sort((a, b) => (a.id === g.headId ? -1 : b.id === g.headId ? 1 : ageOf(g, b) - ageOf(g, a))).slice(0, 9);
  return (
    <group>
      <Wear.Provider value={era ? WEAR_OF[era] ?? 1 : 1}><Shell /></Wear.Provider>
      {YARDS[era].filter((t) => level >= t[5]).map(([m, h, x, z, r], i) => <GltfProp key={m + i} name={m} p={[x, -0.02, z]} h={h} r={[0, r, 0]} />)}
      {era === 0 && hasFire(g) && <><Flame p={[0, 0.14, 0.4]} s={1.05} intensity={13} dist={16} /><GltfProp name="resource_lumber" p={[0, 0, 0.4]} h={0.22} /></>}
      {kin.map((c, i) => <Kin key={c.id} c={c} age={ageOf(g, c)} era={era} i={i} />)}
    </group>
  );
}
