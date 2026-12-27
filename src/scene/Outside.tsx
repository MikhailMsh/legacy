// The house as a passer-by sees it: the building of the age, what the family has added round it, and the family itself at the door.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import { ageOf, houseLevel, known, living } from '../game/engine';
import type { Character } from '../game/types';
import { useStore } from '../store';
import { Flame, Smoke } from './Flame';
import { dress } from './gear';
import { GltfProp } from './kit';
import { clipsFor, instantiate, loadModel, lookFor } from './models';
import { mat } from './textures';

/** [model, height, x, z, turn, from which level of the house it stands here] */
type Thing = [string, number, number, number, number, number];
interface Yard { house: [string, number, number, number, number]; things: Thing[] }
export const YARDS: Yard[] = [
  { house: ['v_cave', 6.4, -2.2, -2.2, 0.5], things: [['v_stump', 0.45, 4.4, 1.2, 0.4, 0], ['resource_lumber', 0.5, 5, -1.4, 0.6, 0], ['bone_A', 0.35, -2.2, 5, 1.2, 0], ['weaponrack', 1.3, -4.6, 3.6, 0.9, 1], ['v_basket', 0.7, 4.2, -2.8, 0, 2], ['post_skull', 1.7, -5, 5, 0.6, 3]] },
  { house: ['v_hut', 5.6, -2.1, -2.1, 0.3], things: [['v_pots', 0.8, 4.2, -2.4, 0.3, 0], ['fence_wood_straight', 0.8, -5.2, 4.8, 0, 0], ['v_basket', 0.6, 3.9, -0.9, 0, 0], ['v_oven', 1.5, -8, 1.2, 0.3, 1], ['fence_wood_straight', 0.8, -3.6, 4.8, 0, 1], ['v_sheep', 0.9, -5.6, 3.2, 0.9, 2], ['building_grain', 0.7, 6.8, -7, 0, 3]] },
  { house: ['v_mudhouse', 6.1, -2.3, -2.5, 0.15], things: [['v_pots', 0.9, 4.6, -0.6, 0.3, 0], ['v_pottery', 1.4, 5.4, -3.6, -0.6, 1], ['tree_single_B', 3.4, -5.6, 3.6, 0, 1], ['v_fountain', 1.5, -4.2, 6.2, 0, 2], ['v_stall', 2.2, -7.8, 1.6, 0.5, 3]] },
  { house: ['building_home_A_red', 7.6, -2, -2.3, 0.2], things: [['barrel_large', 0.95, 4.2, -1.6, 0, 0], ['resource_lumber', 0.6, 4.8, -3, 1.5, 0], ['v_flowers', 0.6, -4.6, 3.4, 0, 0], ['fence_wood_straight', 0.8, -5.4, 5.2, 0, 1], ['fence_wood_straight', 0.8, -3.8, 5.2, 0, 1], ['building_well_yellow', 1.9, 5.4, -5.2, 0, 2], ['v_haycart', 1.5, -5.6, 7.4, 0.7, 3]] },
  { house: ['building_B_withoutBase', 6.9, -2.5, -2.8, 0.12], things: [['bush_1_a', 0.8, 4.6, 1, 0, 0], ['streetlight', 3.4, -4.9, 4.2, 0, 0], ['barrel_small', 0.6, 4.7, -1.8, 0, 0], ['bench', 0.5, -3, 4, 0, 1], ['bush_1_a', 0.8, 4.7, -3.6, 1, 1], ['v_flowers', 0.5, -4.2, 5.4, 0, 2], ['firehydrant', 0.6, 5.6, 0.2, 0, 3]] },
  { house: ['building_G_withoutBase', 8.2, -2.4, -2.7, 0.12], things: [['bush_1_a', 0.8, 4.8, 0.4, 0, 0], ['streetlight', 3.4, -5.2, 4.4, 0, 0], ['v_flowers', 0.5, 4.6, 2, 0, 0], ['bench', 0.5, -3, 4, 0, 1], ['v_bicycle', 1, 4.9, -2.6, 1.2, 1], ['bush_1_a', 0.8, -5.4, 2.6, 0, 2], ['car_hatchback', 1.35, 5.2, -6, 0, 3]] },
  { house: ['basemodule_E', 5.6, -2, -2.2, 0.2], things: [['solarpanel', 1.4, 5, -3.4, -0.6, 0], ['v_planter', 0.7, 4.6, 0.6, 1.4, 0], ['lights', 1.4, -4.6, 4, 0, 0], ['v_planter', 0.7, -3.4, 5, 0.1, 1], ['v_robotdog', 0.8, 6.3, -0.8, 0.8, 1], ['cargo_A_stacked', 1.3, -5.6, 2.2, 0.4, 2], ['spacetruck', 1.7, 5.6, -7, -0.4, 3]] },
];

const R2 = Math.SQRT1_2;
/** Along the picture and towards the viewer → world. */
const at = (side: number, near: number): [number, number] => [(side + near) * R2, (near - side) * R2];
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
  const k = Math.ceil(i / 2) * (i % 2 ? 1 : -1), [x, z] = at(k * 1.05 - 0.7, 5.5 - Math.abs(k) * 0.22 + (age < 14 ? 0.8 : 0));
  const H = 1.75 * look.scale;
  return (
    <group position={[x, 0, z]} rotation={[0, Math.PI / 4 - k * 0.09, 0]}>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} material={mat('#000000', { basic: true, opacity: 0.22 })}><circleGeometry args={[0.4, 18]} /></mesh>
      <group ref={holder} />
      <Html position={[0, H + 0.3, 0]} center zIndexRange={[6, 5]} style={{ pointerEvents: 'none' }}><div className="walker-tag">{known(c)}</div></Html>
    </group>
  );
}

export function Outside({ era }: { era: number }) {
  const g = useStore((s) => s.game); if (!g) return null;
  const { house: [n, h, x, z, r], things } = YARDS[era], level = houseLevel(g);
  const kin = living(g).sort((a, b) => (a.id === g.headId ? -1 : b.id === g.headId ? 1 : ageOf(g, b) - ageOf(g, a))).slice(0, 9);
  return (
    <group>
      <GltfProp name={n} p={[x, -0.03, z]} h={h} r={[0, r, 0]} />
      {things.filter((t) => level >= t[5]).map(([m, mh, mx, mz, mr], i) => <GltfProp key={m + i} name={m} p={[mx, -0.02, mz]} h={mh} r={[0, mr, 0]} />)}
      {era === 0 && g.flags.fire && <><Flame p={[3.4, 0.06, 0.2]} s={0.8} intensity={7} dist={11} /><GltfProp name="resource_lumber" p={[3.4, 0, 0.2]} h={0.2} /></>}
      {era === 3 && <Smoke p={[-0.4, 7.7, -3.6]} s={0.9} n={12} rise={2.4} color="#d6d0c6" alpha={0.25} />}
      {kin.map((c, i) => <Kin key={c.id} c={c} age={ageOf(g, c)} era={era} i={i} />)}
    </group>
  );
}
