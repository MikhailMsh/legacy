import { Outside } from './Outside';
import { useStore } from '../store';
import { WEAR_OF, Wear, wornBox, wornMat } from './worn';
import { BUILD, EARNED } from './earned';
import { createContext, Fragment, useContext, useRef, type ReactNode } from 'react';
import { useFrame } from '@react-three/fiber';
import { Gloss } from './Mirror';
import { CaveArt, CaveRock } from './CaveRock';
import * as THREE from 'three';
import type { FocusKind } from '../game/types';
import { mat } from './textures';
import { Flame, Smoke } from './Flame';
import { B, Fire, Forest, GltfProp, Rug, Window } from './kit';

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

// ───────── furniture as data: [model, height, x, z, turn, lift] ─────────
export type Item = [string, number, number, number, number?, number?];
/** Where the wicks of the candle models are, as parts of their height: a candle put into a room is always lit. */
const WICKS: Record<string, [number, number, number][]> = { candle_lit: [[0, 1, 0]], candle_triple: [[0.18, 1, -0.1], [-0.1, 0.8, -0.04], [0.06, 0.74, 0.11]] };
export function Set3({ of }: { of: Item[] }) {
  return <>{of.map(([n, h, x, z, r = 0, y = 0], i) => <Fragment key={n + i}>
    <GltfProp name={n} p={[x, 0.06 + y, z]} h={h} r={[0, r, 0]} />
    {WICKS[n]?.map(([wx, wy, wz], k) => <Flame key={k} p={[x + (wx * Math.cos(r) + wz * Math.sin(r)) * h, 0.06 + y + wy * h - 0.02, z + (wz * Math.cos(r) - wx * Math.sin(r)) * h]} s={0.12} light={false} sparks={0} />)}
  </Fragment>)}</>;
}
const L = Math.PI / 2;

function Floor({ map, rep, c = '#ffffff', gloss = 0 }: { map: string; rep: [number, number]; c?: string; /** how clearly the room stands in the polish */ gloss?: number }) {
  const ref = useRef<THREE.Mesh>(null), wear = useContext(Wear);
  return (
    <>
      <mesh ref={ref} position={[0.1, 0.02, 0.1]} receiveShadow material={wornMat(mat(c, { map, rep }))} geometry={wornBox([10.2, 0.08, 10.2], map === 'dirt' ? 'earth' : 'floor', wear)} />
      {gloss > 0 && <Gloss y={0.06} size={10.1} k={gloss} floor={ref} />}
    </>
  );
}
function Walls({ h = 4, m, trim, top }: { h?: number; m: THREE.Material; trim?: THREE.Material; top?: THREE.Material }) {
  const wear = useContext(Wear);
  return (
    <group>
      <mesh position={[0, h / 2, -5.15]} castShadow receiveShadow material={wornMat(m)} geometry={wornBox([10.6, h, 0.3], 'wallX', wear)} />
      <mesh position={[-5.15, h / 2, 0.15]} castShadow receiveShadow material={wornMat(m)} geometry={wornBox([0.3, h, 10.3], 'wallZ', wear)} />
      {trim && <>
        <B p={[0, 0.16, -4.98]} s={[10.2, 0.24, 0.06]} m={trim} />
        <B p={[-4.98, 0.16, 0.15]} s={[0.06, 0.24, 10.1]} m={trim} />
      </>}
      {top && <>
        <B p={[0, h + 0.08, -5.15]} s={[10.8, 0.16, 0.5]} m={top} />
        <B p={[-5.15, h + 0.08, 0.15]} s={[0.5, 0.16, 10.5]} m={top} />
      </>}
    </group>
  );
}

export interface Progress { fire: boolean; turn: number; married: boolean; kids: boolean; did: Record<string, boolean>; /** how much the family has done in this age: the house fills up with it */ grown: number }

/** Things that come with time: one group for every invention, building stage and few decades lived in the age. */
export function Later({ pr, of }: { pr: Progress; of: Item[][] }) { return <>{of.slice(0, pr.grown).map((g, i) => <Set3 key={i} of={g} />)}</>; }

/** The carved pole of the tribe: a skull on top, three stones at the foot. */
export const TOTEM_AT: [number, number] = [4.0, 2.9];
export function Totem() {
  const [x, z] = TOTEM_AT;
  return (
    <group>
      {/* the big face of the picture sits half way round the cylinder: turned to look at the camera */}
      <mesh position={[x, 1.26, z]} rotation={[0, -Math.PI * 0.75, 0]} castShadow receiveShadow material={mat('#ffffff', { map: 'totem', rep: [1, 1.4] })}><cylinderGeometry args={[0.26, 0.32, 2.4, 12]} /></mesh>
      <Set3 of={[['skull', 0.42, x, z, Math.PI / 4, 2.4], ['rock_3_a', 0.34, x - 0.42, z + 0.12, 0.7], ['rock_1_a', 0.26, x + 0.1, z + 0.46, 2.1], ['rock_1_a', 0.2, x + 0.4, z - 0.18, 4]]} />
    </group>
  );
}

// ───────── 0: Cave ─────────
/** The rooms are also called as plain functions to measure the furniture, so what listens to the game is a component of its own. */
function CaveShell() {
  const south = useStore((s) => !!s.game?.flags.south);
  return <><Floor map="dirt" rep={[2, 2]} c={south ? '#ffcf7a' : '#fff4e2'} /><CaveRock south={south} /></>;
}
function Cave({ pr }: { pr: Progress }) {
  return (
    <group>
      <CaveShell />
      <St k="hearth">
        <Set3 of={[...Array.from({ length: 8 }, (_, i): Item => ['rock_1_a', 0.24, Math.cos(i * 0.785) * 0.66, 0.4 + Math.sin(i * 0.785) * 0.66, i * 1.3]), ['resource_lumber', 0.22, 0, 0.4, 0.5], ['v_stump', 0.4, -1.5, 1.5, 0.75]]} />
        {pr.fire && <><Fire p={[0, 0.14, 0.4]} s={1.05} intensity={11} dist={16} /><Smoke p={[0, 1.9, 0.4]} s={0.6} n={12} rise={2.0} color="#c2bbb2" alpha={0.2} /></>}
      </St>
      <St k="craft">
        {pr.did.craft ? <Set3 of={[['weaponrack', 1.2, 3.5, -3.9, 0.2], ['bone_A', 0.36, 3.2, -2.5, 0.7]]} /> : <Set3 of={[['rock_3_a', 0.8, 3.2, -3.6, 0.5, -0.36]]} />}
      </St>
      <St k="lore">
        <CaveArt shown={pr.did.lore} />
      </St>
      <St k="community">
        {pr.did.community ? <Totem /> : <Set3 of={[['v_stump', 0.6, 3.9, 2.9]]} />}
      </St>
      {pr.married && <Set3 of={[['bed_floor', 0.36, 0.9, -3.9, L]]} />}
      {pr.kids && <Set3 of={[['v_nest', 0.24, -3.7, 0.5]]} />}
      <Later pr={pr} of={[[['v_stump', 0.42, 1.55, 1.5, 0.4]], [['v_calabash', 0.28, -2.5, -4.3], ['v_calabash', 0.22, -2.05, -4.2, 1]], [['v_mat', 0.18, -3.5, 2.4, 0.3]], [['ribcage', 0.7, 4.3, -2.6, 0.8]], [['v_basket', 0.55, 2.3, -2.9]], [['v_tiki', 2.2, 4.5, 1.8]], [['skull', 0.3, 4.4, -4.2, 0.4], ['v_mushrooms', 0.4, -2.6, 4.7]]]} />
    </group>
  );
}

// ───────── 1: Village ─────────
function Village({ pr }: { pr: Progress }) {
  return (
    <group>
      <Floor map="dirt" rep={[3, 3]} c="#ffe9cc" />
      <Walls h={3.2} m={mat('#ffffff', { map: 'adobe', rep: [3, 1.2] })} />
      <B p={[0, 3.45, -5.35]} s={[11.2, 0.5, 1.3]} m={mat('#ffffff', { map: 'thatch', rep: [4, 0.5] })} r={[0.35, 0, 0]} />
      <B p={[-5.35, 3.45, 0.1]} s={[1.3, 0.5, 11]} m={mat('#ffffff', { map: 'thatch', rep: [0.5, 4] })} r={[0, 0, -0.35]} />
      <St k="hearth">
        <Set3 of={[['v_mat', 0.16, -1.5, 1.7, 0.8], ...Array.from({ length: 9 }, (_, i): Item => ['rock_1_e', 0.26, Math.cos(i * 0.698) * 0.7, 0.3 + Math.sin(i * 0.698) * 0.7, i]), ['resource_lumber', 0.24, 0, 0.3, 0.9]]} />
        <Fire p={[0, 0.16, 0.3]} s={0.9} intensity={4.5} dist={11} />
      </St>
      <St k="craft"><Set3 of={[['table_small', 0.75, 3.3, -3.4], ['stool', 0.42, 2.5, -3.6], ['barrel_small', 0.75, 4.4, -3.6]]} /></St>
      <St k="lore">
        <mesh position={[-2.0, 1.85, -4.96]} material={mat('#ffffff', { map: 'caveart' })}><planeGeometry args={[2.0, 1.3]} /></mesh>
        <Set3 of={[['bench', 0.46, -2.0, -4.2]]} />
      </St>
      <St k="community"><Set3 of={[['banner_patternB_yellow', 2.0, 4.2, 2.6, -L * 0.6, 0.3]]} /></St>
      <Set3 of={[['bed_floor', 0.4, -3.6, -2.5]]} />
      <Later pr={pr} of={[[['v_mat', 0.16, 1.6, 1.5, -0.7]], [['v_calabash', 0.3, 3.3, -3.4, 0, 0.75]], [['pumpkin_orange', 0.35, -3.0, 4.5], ['pumpkin_yellow', 0.3, -2.5, 4.7, 1]], [['box_small', 0.5, 4.3, -2.7, 0.4]], [['flag_red', 2.2, 4.3, 1.2, -0.6]], [['v_basket', 0.5, -2.7, -3.4]], [['resource_stone', 0.3, -2.5, -4.2, 0.4, 0.46]], [['shield_round', 0.8, 3.9, 3.4, -0.9]], [['crate_open', 0.6, 2.9, -4.4, 0.6]]]} />
      <Window p={[3.4, 2.2, -4.98]} w={0.7} h={0.6} frame="#5a3c26" glow="#ffd49a" ei={0.6} />
    </group>
  );
}

// ───────── 2: Ancient ─────────
function Ancient({ pr }: { pr: Progress }) {
  return (
    <group>
      <Floor map="mosaic" rep={[2, 2]} gloss={0.42} />
      <Walls h={4} m={mat('#ffffff', { map: 'plaster', rep: [3, 1] })} top={mat('#e9e1d0')} />
      <B p={[0, 0.7, -4.98]} s={[10.2, 1.3, 0.05]} c="#9b3a22" />
      <B p={[-4.98, 0.7, 0.15]} s={[0.05, 1.3, 10.1]} c="#9b3a22" />
      <mesh position={[-0.4, 2.6, -4.97]} material={mat('#ffffff', { map: 'fresco' })}><planeGeometry args={[3.0, 1.5]} /></mesh>
      <St k="hearth">
        <Set3 of={[['rug_oval_A', 0.09, 0, 0.2], ['v_brazier', 0.85, 0, 0.2]]} />
        <Fire p={[0, 0.72, 0.2]} s={0.7} intensity={5} dist={10} />
        <Set3 of={[['bench', 0.48, -1.7, 1.8, 0.8]]} />
      </St>
      <St k="craft"><Set3 of={[['table_medium', 0.8, 3.4, -3.5], ['barrel_large', 0.8, 4.6, -2.3]]} /></St>
      <St k="lore"><Set3 of={[['v_bookshelf', 2.3, -3.4, -4.7], ['table_small', 0.66, -1.6, -3.6]]} /></St>
      <St k="community"><Set3 of={[['shrine', 2.3, 4.1, 2.9, -0.8]]} /></St>
      <Set3 of={[['bed_frame', 0.75, 0.6, -3.9, L]]} />
      <Later pr={pr} of={[[['v_pots', 0.75, 2.2, -4.35]], [['table_small', 0.5, 1.7, 1.6], ['v_goblet', 0.3, 1.7, 1.6, 0, 0.5]], [['stool', 0.42, -1.6, -2.8], ['spellbook_closed', 0.3, -1.75, -3.6, 0.4, 0.66]], [['column', 1.2, 4.6, -4.6], ['v_pots', 0.45, 4.6, -4.6, 0.4, 1.2]], [['candle_triple', 0.35, 3.5, 3.6]], [['banner_patternB_yellow', 1.8, 2.5, -4.92, 0, 1.5]], [['coin_stack_medium', 0.22, 2.95, -3.4, 0, 0.8]], [['v_planter', 0.6, -3.0, 4.6]], [['column', 1.2, -4.7, 4.75], ['v_goblet', 0.45, -4.7, 4.75, 0, 1.2]], [['v_pots', 0.7, 4.4, 1.7, -0.8]], [['crate_open', 0.55, 3.3, -4.65]]]} />
      <Window p={[3.9, 2.6, -4.98]} w={0.9} h={1.3} frame="#e9e1d0" glow="#bfe0ff" ei={0.5} />
      <Window p={[-4.98, 2.7, -3.2]} r={L} w={0.9} h={1.3} frame="#e9e1d0" glow="#bfe0ff" ei={0.5} />
    </group>
  );
}

// ───────── 3: Medieval ─────────
function Medieval({ pr }: { pr: Progress }) {
  const beam = mat('#4a2c18', { map: 'planks', rep: [0.3, 1] });
  return (
    <group>
      <Floor map="planks" rep={[1.8, 1.8]} c="#fff2dc" gloss={0.14} />
      <Walls h={4.2} m={mat('#ffffff', { map: 'plaster', rep: [3, 1] })} />
      {[-4.8, -2.4, 2.4, 4.9].map((x) => <B key={'v' + x} p={[x, 2.1, -4.96]} s={[0.22, 4.2, 0.12]} m={beam} />)}
      {[-2.4, 4.9].map((z) => <B key={'vl' + z} p={[-4.96, 2.1, z]} s={[0.12, 4.2, 0.22]} m={beam} />)}
      <B p={[0, 4.1, -4.94]} s={[10.2, 0.2, 0.12]} m={beam} /><B p={[-4.94, 4.1, 0.15]} s={[0.12, 0.2, 10.1]} m={beam} />
      <Rug p={[0.4, 0.09, 0.9]} w={4.6} d={3.2} />
      <St k="hearth">
        <group position={[0, 0.06, -4.55]}>
          <B p={[-0.85, 1.1, 0]} s={[0.55, 2.2, 0.9]} m={mat('#ffffff', { map: 'flagstone', rep: [0.4, 1] })} />
          <B p={[0.85, 1.1, 0]} s={[0.55, 2.2, 0.9]} m={mat('#ffffff', { map: 'flagstone', rep: [0.4, 1] })} />
          <B p={[0, 1.8, 0]} s={[1.3, 0.8, 0.9]} m={mat('#ffffff', { map: 'flagstone', rep: [0.7, 0.4] })} />
          <B p={[0, 0.7, -0.35]} s={[1.3, 1.5, 0.15]} c="#1a1210" cast={false} />
          <B p={[0, 2.3, 0.08]} s={[2.5, 0.2, 1.1]} c="#6e655e" />
          <B p={[0, 3.5, -0.15]} s={[1.2, 2.4, 0.6]} m={mat('#ffffff', { map: 'flagstone', rep: [0.6, 1] })} />
        </group>
        <Set3 of={[['resource_lumber', 0.24, 0, -4.35, 0.2]]} />
        <Fire p={[0, 0.2, -4.3]} s={0.8} intensity={8} dist={13} />
        <Smoke p={[0, 4.85, -4.7]} s={0.75} n={14} rise={2.2} color="#d4d0cc" />
      </St>
      <Set3 of={[['table_long_tablecloth_decorated_A', 1.35, 0.4, 0.9, L], ['chair', 0.9, -0.5, -0.3], ['chair', 0.9, 1.2, -0.3]]} />
      <St k="craft"><Set3 of={[['table_medium', 0.75, -2.7, 3.6, L * 0.7]]} /></St>
      <St k="lore"><Set3 of={[['v_bookshelf', 2.6, -3.9, -4.75], ['table_small', 0.7, -2.6, -3.5]]} /></St>
      <St k="community">
        <group position={[3.4, 0.06, -4.95]}>
          <B p={[0, 1.2, 0]} s={[1.3, 2.4, 0.15]} m={mat('#6b4226', { map: 'planks', rep: [0.3, 1] })} />
          {[0.5, 1.9].map((y) => <B key={y} p={[0, y, 0.1]} s={[1.3, 0.1, 0.05]} c="#2a2a2a" />)}
        </group>
        <Set3 of={[['barrel_large', 0.95, 2.3, -4.4], ['lantern', 0.5, 4.3, -4.5, 0, 1.9]]} />
        <pointLight position={[4.3, 2.4, -4.2]} color="#ffcf87" intensity={1.6} distance={5} decay={1.8} />
      </St>
      <Set3 of={[['bed_decorated', 1.2, 4.0, 0.6]]} />
      <Later pr={pr} of={[[['chair', 0.85, -2.6, -2.6, Math.PI], ['candle_lit', 0.26, -2.9, -3.65, 0, 0.7]], [['mallet', 0.3, -2.5, 3.4, 0.5, 0.75], ['saw', 0.22, -2.9, 3.8, 1, 0.75]], [['stool', 0.45, -0.5, 2.1], ['stool', 0.45, 1.2, 2.1]], [['trunk_medium_A', 0.65, 4.2, 2.9, -L]], [['candle_lit', 0.26, -0.8, -4.4, 0, 2.38], ['mug_full', 0.26, 0.8, -4.4, 0, 2.38]], [['shield_round', 0.75, 3.4, -4.8, 0, 2.7]], [['grindstone', 0.85, -3.6, 1.5, 0.6]], [['crates_stacked', 1.15, 4.4, -3.1, 0.3]], [['barrel_small', 0.7, -1.7, 4.5]]]} />
      <Window p={[-4.98, 2.7, -3.6]} r={L} w={0.8} h={1.0} ei={0.6} />
      <Window p={[-1.65, 2.8, -4.98]} w={0.7} h={0.9} ei={0.6} />
      <pointLight position={[0.4, 2.8, 1.2]} color="#ffbf6a" intensity={2.6} distance={8} decay={1.6} />
    </group>
  );
}

// ───────── 4: Industrial ─────────
function Industrial({ pr }: { pr: Progress }) {
  return (
    <group>
      <Floor map="parquet" rep={[2, 2]} gloss={0.34} />
      <Walls h={4.3} m={mat('#ffffff', { map: 'wallpaper', rep: [4, 1.5] })} top={mat('#3e2416')} />
      <B p={[0, 0.65, -4.97]} s={[10.2, 1.2, 0.06]} m={mat('#6a4128', { map: 'planks', rep: [3, 0.4] })} />
      <B p={[-4.97, 0.65, 0.15]} s={[0.06, 1.2, 10.1]} m={mat('#6a4128', { map: 'planks', rep: [3, 0.4] })} />
      <Rug p={[0.4, 0.09, 0.2]} w={4.0} d={3.2} />
      <St k="hearth">
        <Set3 of={[['v_stove', 1.25, 0.4, -4.45], ['v_kettle', 0.34, 0.6, -4.45, 0.5, 1.25], ['cabinet_medium', 1.0, -1.0, -4.5], ['armchair_pillows', 1.0, -1.0, -1.1, 2.5]]} />
        <pointLight position={[0.2, 0.9, -3.6]} color="#ff9a4a" intensity={3.4} distance={7} decay={1.7} />
        <Smoke p={[0.62, 1.68, -4.45]} s={0.3} n={10} rise={0.95} color="#f4f6f8" />
      </St>
      <St k="craft"><Set3 of={[['table_medium_long', 0.85, 3.4, -3.6]]} /></St>
      <St k="lore"><Set3 of={[['v_bookshelf', 2.9, -3.9, -4.75], ['table_medium', 0.78, -2.65, -3.15], ['chair_A_wood', 0.95, -2.65, -2.25, Math.PI]]} /></St>
      <St k="community"><Set3 of={[['table_small', 0.8, 3.9, 2.6], ['v_phone', 0.28, 3.9, 2.6, -0.9, 0.8]]} /></St>
      <Set3 of={[['couch', 0.95, 0.4, 2.6, Math.PI]]} />
      <Later pr={pr} of={[[['v_typewriter', 0.34, 3.9, -3.5, 0.2, 0.86]], [['table_low', 0.4, 0.3, 0.6], ['mug_full', 0.2, 0.0, 0.6, 0, 0.4]], [['lamp_table', 0.45, -2.25, -3.35, 0, 0.78], ['book_set', 0.28, -3.05, -3.25, 0.2, 0.78]], [['pictureframe_large_B', 0.8, -4.92, -1.9, L, 2.6]], [['armchair', 1.0, 1.5, -1.1, -2.5]], [['pictureframe_standing_A', 0.3, 4.2, 2.95, -0.8, 0.8]], [['handdrill', 0.24, 2.7, -3.6, 0.6, 0.86]], [['crates_stacked', 1.0, 4.5, 0.2, 0.2]], [['chair_stool_wood', 0.5, 3.1, 2.9]], [['barrel_small_stack', 0.8, 1.75, -4.5]]]} />
      <Window p={[3.4, 2.6, -4.98]} w={1.0} h={1.6} frame="#3e2416" glow="#c4d4e2" ei={0.5} />
      <Window p={[-4.98, 2.7, -3.4]} r={L} w={0.9} h={1.5} frame="#3e2416" glow="#c4d4e2" ei={0.5} />
    </group>
  );
}

// ───────── 5: Modern ─────────
function Modern({ pr }: { pr: Progress }) {
  return (
    <group>
      <Floor map="lightwood" rep={[2, 2]} gloss={0.3} />
      <Walls h={4} m={mat('#ffffff', { map: 'painted', rep: [2, 1] })} trim={mat('#f6f2ea')} />
      <mesh position={[-0.7, 2.45, -4.98]} material={mat('#ffffff', { map: 'city' })}><planeGeometry args={[2.4, 1.9]} /></mesh>
      {[3.42, 1.48].map((y) => <B key={y} p={[-0.7, y, -4.95]} s={[2.6, 0.1, 0.12]} c="#f6f2ea" />)}{[-1.95, -0.7, 0.55].map((x) => <B key={x} p={[x, 2.45, -4.95]} s={[0.08, 2.0, 0.1]} c="#f6f2ea" />)}
      <St k="hearth">
        <Set3 of={[['rug_rectangle_B', 0.12, 0.2, 0.6], ['table_medium_long', 0.8, 0.2, 0.6], ['chair_B', 1.0, -0.5, -0.6], ['chair_B', 1.0, 0.9, -0.6]]} />
        <pointLight position={[0.2, 2.4, 0.6]} color="#ffd59a" intensity={3} distance={7} decay={1.6} />
      </St>
      <St k="craft"><Set3 of={[['v_desk', 0.78, -3.4, 3.5, L], ['v_officechair', 1.1, -2.4, 3.5, -L]]} /></St>
      <St k="lore"><Set3 of={[['v_bookshelf', 2.5, -4.1, -4.75], ['v_desk', 0.78, -2.5, -4.35], ['chair_A', 0.95, -2.5, -3.4, Math.PI]]} /></St>
      <St k="community"><Set3 of={[['cabinet_medium', 0.6, 3.1, -4.5], ['v_tv', 0.95, 3.1, -4.5, 0, 0.6], ['couch_pillows', 0.95, 2.9, -1.7, Math.PI]]} /></St>
      <Set3 of={[['v_stove', 0.98, 0.2, -4.5], ['cabinet_medium', 0.95, 1.48, -4.45]]} />
      <Smoke p={[0.2, 1.12, -4.45]} s={0.34} n={10} rise={1.0} color="#d6dde6" />
      <Later pr={pr} of={[[['v_kettle', 0.3, 1.65, -4.5, 0.4, 0.95]], [['plate_food_A', 0.2, -0.4, 0.6, 0, 0.82], ['plate_food_B', 0.12, 0.95, 0.6, 1, 0.82]], [['lamp_standing', 1.8, 4.5, -4.3]], [['chair_C', 1.0, -0.5, 1.8, Math.PI], ['chair_C', 1.0, 0.9, 1.8, Math.PI]], [['lamp_table', 0.42, -3.5, 4.0, 0, 0.78]], [['table_low', 0.35, 2.9, -3.0]], [['cactus_medium_B', 0.7, -4.4, -2.0]], [['book_set', 0.28, -3.1, -4.5, 0, 0.78]], [['cactus_small_A', 0.3, 0.3, 0.6, 0, 0.82]], [['book_single', 0.24, -3.3, 3.1, 0.6, 0.78]]]} />
    </group>
  );
}

// ───────── 6: Future ─────────
function Future({ pr }: { pr: Progress }) {
  const glow = mat('#4fd6e8', { basic: true });
  return (
    <group>
      <Floor map="floorfuture" rep={[2.5, 2.5]} gloss={0.42} />
      <Walls h={4.4} m={mat('#ffffff', { map: 'panel', rep: [3, 1] })} />
      {[0.15, 3.6].map((y) => <B key={y} p={[0, y, -4.97]} s={[10.2, 0.05, 0.03]} m={glow} cast={false} />)}
      {[0.15, 3.6].map((y) => <B key={'l' + y} p={[-4.97, y, 0.15]} s={[0.03, 0.05, 10.1]} m={glow} cast={false} />)}
      <mesh position={[0.0, 2.2, -4.98]} material={mat('#ffffff', { map: 'stars' })}><planeGeometry args={[3.2, 1.9]} /></mesh>
      <St k="hearth">
        <Set3 of={[['landingpad_large', 0.42, 0, 0.4], ['tree_2_e', 2.3, 0, 0.4, 0.4, 0.4]]} />
        <pointLight position={[0, 2.6, 1.2]} color="#d8f4ff" intensity={2.4} distance={7} decay={1.6} />
      </St>
      <St k="craft"><Set3 of={[['v_robotarm', 1.8, 3.2, -3.9, 0.3]]} /></St>
      <St k="lore"><Set3 of={[['v_pad', 1.7, -2.3, -3.6, 0.3]]} /><pointLight position={[-2.5, 1.6, -3.0]} color="#5fe0ff" intensity={2.4} distance={5} /></St>
      <St k="community"><Set3 of={[['v_ringgate', 2.2, 3.7, 2.4, -L * 0.6]]} /><pointLight position={[3.6, 1.4, 2.3]} color="#6fb8ff" intensity={2} distance={5} /></St>
      <Set3 of={[['couch', 0.9, -1.0, 4.2, Math.PI * 0.95], ['bed_single_A', 0.7, -3.75, -1.85, L]]} />
      <Later pr={pr} of={[[['v_flowers', 0.4, 0.5, 0.9, 0, 0.4], ['v_flowers', 0.35, -0.5, 0.1, 2, 0.4]], [['v_crystals', 0.5, -4.3, -4.3]], [['v_desk', 0.8, 4.3, -3.3, -L]], [['table_low', 0.35, -1.2, 2.9]], [['lights', 1.7, -4.4, 4.6]], [['cargo_A_stacked', 0.95, 1.95, -4.45]], [['cactus_medium_A', 0.7, 4.6, 0.3]]]} />
    </group>
  );
}

/** Grows a newly earned thing into the room with a springy ease. */
function PopIn({ children, p }: { children: ReactNode; p: [number, number, number] }) {
  const ref = useRef<THREE.Group>(null);
  const t = useRef(0);
  useFrame((_, dt) => {
    if (!ref.current || t.current > 0.75) return;
    t.current += dt;
    const k = Math.min(1, t.current / 0.7), c1 = 1.70158;
    ref.current.scale.setScalar(Math.max(0.001, 1 + (c1 + 1) * Math.pow(k - 1, 3) + c1 * Math.pow(k - 1, 2)));
  });
  return <group ref={ref} position={p}><group position={[-p[0], -p[1], -p[2]]}>{children}</group></group>;
}
function EarnedDecor({ era }: { era: number }) {
  const g = useStore((s) => s.game);
  if (!g) return null;
  const built = (BUILD[era] ?? []).slice(0, g.house?.[era] ?? 0);
  return (
    <>
      {(EARNED[era] ?? []).filter((e) => e.when(g)).map((e, i) => <PopIn key={e.n + i} p={e.p}><GltfProp name={e.n} p={[e.p[0], e.p[1] + 0.06, e.p[2]]} h={e.h} r={[0, e.r ?? 0, 0]} /></PopIn>)}
      {built.map((e, i) => <PopIn key={'b' + e.n + i} p={e.p}><GltfProp name={e.n} p={[e.p[0], e.p[1] + 0.06, e.p[2]]} h={e.h} r={[0, e.r ?? 0, 0]} /></PopIn>)}
    </>
  );
}

export const ROOMS = [Cave, Village, Ancient, Medieval, Industrial, Modern, Future];
export function EraRoom({ era, pr, out = false }: { era: number; pr: Progress; /** seen from the street: the land stays, the room goes */ out?: boolean }) {
  const R = ROOMS[era] ?? Cave; const home = useStore((s) => s.homePreview ?? s.game?.home);
  return (
    <group>
      {out ? <>{era === 0 && <CaveShell />}<Outside era={era} /></> : era === 0 ? <Cave pr={pr} /> : <Wear.Provider value={WEAR_OF[era] ?? 1}><R pr={pr} /></Wear.Provider>}
      <Forest era={era} home={era === 0 ? undefined : home} />
      {!out && <EarnedDecor era={era} />}
    </group>
  );
}
