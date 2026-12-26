// The cover of the game: seven generations of one family at one fire, and behind them the ages they walked through.
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Ready } from './Ready';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import { dress } from './gear';
import { Land as Ground, noise2, smooth } from './Terrain';
import type { Character } from '../game/types';
import { Flame } from './Flame';
import { GltfProp } from './kit';
import { useStore } from '../store';
import { QUALITY, sharpness } from './quality';
import { Copies, mulberry, type Copy } from './instanced';
import { clipsFor, instantiate, loadModel, loadProp, lookFor, preloadProps } from './models';

interface Person { x: number; z: number; era: number; age: number; sex: 'm' | 'f'; look: [number, number, number, number]; clip: string; hold?: string; left?: string }
// from the stone age at the left to the future at the right
const PEOPLE: Person[] = [
  { x: -4.7, z: 1.5, era: 0, age: 40, sex: 'm', look: [0, 0, 1, 0], clip: 'Idle_B', hold: 'axe_1handed', left: 'shield_round_barbarian' },
  { x: -3.15, z: 0.75, era: 1, age: 27, sex: 'f', look: [1, 1, 0, 1], clip: 'Sit_Floor_Idle' },
  { x: -1.75, z: -0.35, era: 2, age: 66, sex: 'm', look: [0, 0, 2, 0], clip: 'Idle_A', hold: 'staff' },
  { x: 1.6, z: -0.6, era: 3, age: 34, sex: 'm', look: [1, 0, 3, 1], clip: 'Idle_B', hold: 'sword_1handed', left: 'shield_round' },
  { x: 2.85, z: 0.15, era: 4, age: 30, sex: 'f', look: [2, 1, 1, 0], clip: 'Waving' },
  { x: 3.85, z: 1.0, era: 5, age: 9, sex: 'm', look: [1, 2, 0, 1], clip: 'Cheering' },
  { x: 5.0, z: 1.45, era: 6, age: 28, sex: 'm', look: [0, 1, 2, 1], clip: 'Idle_A' },
];
function Generation({ q, i }: { q: Person; i: number }) {
  const holder = useRef<THREE.Group>(null); const mixer = useRef<THREE.AnimationMixer | null>(null);
  useEffect(() => {
    let alive = true;
    const look = lookOfPerson(q, i);
    Promise.all([loadModel(look.model), loadModel(look.head), clipsFor(look.model), ...[q.hold, q.left].map((n) => (n ? loadProp(n).catch(() => null) : null))]).then(([g, hg, clips, right, left]) => {
      if (!alive || !holder.current) return;
      const inst = instantiate(g, look.model, look, q.era, hg); void dress(inst, { ...look.gear, hand: undefined }, q.era).catch(() => {});
      for (const [slot, prop] of [['handslotr', right], ['handslotl', left]] as const) {
        if (!prop) continue; let bone: THREE.Object3D | undefined; inst.traverse((o) => { if (o.name.replace('.', '') === slot) bone = o; }); bone?.add(prop.scene.clone(true));
      }
      holder.current.clear(); holder.current.add(inst);
      const m = new THREE.AnimationMixer(inst); const clip = clips.find((k) => k.name === q.clip) ?? clips[0];
      m.clipAction(clip).play(); m.update(i * 0.83); mixer.current = m;
    }).catch(() => {});
    return () => { alive = false; mixer.current?.stopAllAction(); };
  }, [q, i]);
  useFrame((_, dt) => mixer.current?.update(Math.min(dt, 0.05)));
  // half turned to the fire, half to the viewer
  const toFire = Math.atan2(-q.x, 0.9 - q.z);
  return <group ref={holder} position={[q.x, 0, q.z]} rotation={[0, toFire * 0.36, 0]} />;
}

// [model, height, x, z, turn]
const AGES: [string, number, number, number, number][] = [
  ['v_cave', 3.0, -12.6, -8.5, 0.5], ['v_mammoth', 2.5, -8.0, -6.6, 1.0], ['v_hut', 3.0, -9.6, -11.2, 0.3], ['v_mudhouse', 3.7, -5.7, -11.6, 0.4],
  ['building_windmill_red', 4.1, -3.0, -13.2, 0.3], ['building_castle_blue', 5.0, 0.3, -15.0, 0], ['building_church_blue', 3.6, 3.0, -12.8, -0.2],
  ['watertower', 3.5, 5.0, -14.0, 0], ['building_D_withoutBase', 3.8, 6.6, -16.5, -0.3], ['building_G_withoutBase', 5.6, 8.6, -18.5, -0.3], ['building_H_withoutBase', 4.8, 11.4, -18.0, -0.4],
  ['v_rocket', 6.6, 9.7, -9.6, 0], ['landingpad_large', 0.5, 9.7, -9.6, 0], ['basemodule_E', 2.0, 12.6, -10.5, -0.6],
];
const NEED = ['mountain_A', 'mountain_B', 'mountain_C', 'tree_4_a', 'tree_single_A', 'tree_4_b', 'grass_2_d', 'rock_1_a', 'rock_1_e', 'resource_lumber', 'v_log', ...AGES.map((a) => a[0]), ...PEOPLE.flatMap((q) => [q.hold, q.left]).filter((x): x is string => !!x)];

const lookOfPerson = (q: Person, i: number) => lookFor({ id: 'title' + i, sex: q.sex, generation: i, look: { skin: q.look[0], hair: q.look[1], cloth: q.look[2], style: q.look[3], build: 1, face: 0 } } as unknown as Character, q.age, q.era);
/** Only what the menu shows: seven people with their movements and the ages behind them. */
export const preloadTitle = () => Promise.all([preloadProps(NEED, 12000), ...PEOPLE.map((q, i) => { const l = lookOfPerson(q, i); return Promise.all([loadModel(l.model), loadModel(l.head), clipsFor(l.model)]).catch(() => null); })]).then(() => {});

/** Level where the family stands, uneven and rising towards the mountains. */
const meadow = (x: number, z: number) => smooth(9, 16, Math.hypot(x, z - 1)) * (noise2(x * 0.2 + 5, z * 0.2) - 0.35) * 0.9 + smooth(-11, -22, z) * (0.6 + noise2(x * 0.15, 3) * 2.2);
function Land() {
  const set = useMemo(() => {
    const r = mulberry(7); const far: Copy[][] = [[], [], []], pines: Copy[] = [], firs: Copy[] = [], tall: Copy[] = [], tufts: Copy[] = [];
    for (let i = 0; i < 13; i++) far[i % 3].push({ x: -24 + i * 4 + r() * 1.5, z: -21 - r() * 3, y: -0.6, h: 4.2 + r() * 3.4, rot: r() * 6 });
    const clear = (x: number, z: number) => AGES.every(([, h, ax, az]) => Math.hypot(ax - x, az - z) > 1.2 + h * 0.3);
    for (let i = 0; i < 260; i++) {
      const x = (r() - 0.5) * 36, z = -3.6 - r() * 13; if (!clear(x, z) || (Math.abs(x) < 6.2 && z > -6.5)) continue;
      (i % 3 === 0 ? firs : i % 3 === 1 ? pines : tall).push({ x, z, h: 1.5 + r() * 1.6, rot: r() * 6 });
      if (firs.length + pines.length + tall.length > 62) break;
    }
    for (const sx of [-1, 1]) for (let i = 0; i < 4; i++) pines.push({ x: sx * (7.0 + i * 0.9 + r() * 0.5), z: 1.6 - i * 1.7, h: 3.4 + r() * 1.2, rot: r() * 6 });
    for (let i = 0; i < 46; i++) { const x = (r() - 0.5) * 17, z = 4.6 - r() * 8; if (Math.hypot(x, z - 0.9) < 2) continue; tufts.push({ x, z, h: 0.22 + r() * 0.16, rot: r() * 6 }); }
    const ring = Array.from({ length: 11 }, (_, i) => ({ x: Math.cos(i * 0.571) * 0.82, z: 0.9 + Math.sin(i * 0.571) * 0.82, h: 0.27, rot: i * 1.7 }));
    return { far, pines, firs, tall, tufts, ring };
  }, []);
  const G = '#6f8f58';
  return (
    <group>
      <Ground color={G} height={meadow} sky="#6f6fb0" size={78} seg={130} water={false} />
      {['mountain_A', 'mountain_B', 'mountain_C'].map((n, i) => <Copies key={n} name={n} at={set.far[i]} />)}
      <Copies name="tree_4_a" at={set.pines} /><Copies name="tree_single_A" at={set.firs} /><Copies name="tree_4_b" at={set.tall} />
      <Copies name="grass_2_d" at={set.tufts} /><Copies name="rock_1_e" at={set.ring} />
      {AGES.map(([n, h, x, z, r], i) => <GltfProp key={n + i} name={n} p={[x, 0, z]} h={h} r={[0, r, 0]} />)}
      <GltfProp name="resource_lumber" p={[0, 0, 0.9]} h={0.28} r={[0, 0.5, 0]} />
      <GltfProp name="resource_lumber" p={[0, 0.16, 0.9]} h={0.22} r={[0, -0.9, 0]} />
    </group>
  );
}
function Rig() {
  const { camera, size, scene } = useThree(); const m = useRef({ x: 0, y: 0, sx: 0, sy: 0 });
  useEffect(() => { const f = (e: PointerEvent) => { m.current.x = e.clientX / innerWidth - 0.5; m.current.y = e.clientY / innerHeight - 0.5; }; window.addEventListener('pointermove', f); return () => window.removeEventListener('pointermove', f); }, []);
  useFrame(({ clock }, dt) => {
    const c = camera as THREE.PerspectiveCamera; const q = m.current; const k = Math.min(1, dt * 2); q.sx += (q.x - q.sx) * k; q.sy += (q.y - q.sy) * k;
    const asp = size.width / size.height; const dist = Math.max(15.6, 11.6 / (2 * Math.tan((c.fov * Math.PI) / 360) * asp)); // on a phone the whole family still fits
    const fog = scene.fog as THREE.Fog | null; if (fog) { fog.near = dist + 3.4; fog.far = dist + 31; }
    c.far = dist + 60; c.updateProjectionMatrix();
    c.position.set(q.sx * 2.2 + Math.sin(clock.elapsedTime * 0.12) * 0.35, 2.5 - q.sy * 0.7, dist);
    c.lookAt(q.sx * 0.5, asp < 1 ? 1.4 : 2.05, 0);
  });
  return null;
}
const STARS = (() => { const r = mulberry(21); return Array.from({ length: 130 }, () => `${(r() * 100).toFixed(1)}vw ${(Math.pow(r(), 1.5) * 46).toFixed(1)}vh 0 ${(r() * 0.9).toFixed(2)}px rgba(255,${235 + Math.round(r() * 20)},${215 + Math.round(r() * 40)},${(0.35 + r() * 0.65).toFixed(2)})`).join(','); })();
export function TitleScene({ dim }: { dim: boolean }) {
  const [ready, setReady] = useState(false);
  const quality = useStore((s) => s.settings.quality);
  useEffect(() => { let on = true; preloadTitle().then(() => { if (on) setReady(true); }); return () => { on = false; }; }, []);
  return (
    <div className={'title-scene' + (ready ? ' ready' : '') + (dim ? ' dim' : '')}>
      <div className="title-stars"><i style={{ boxShadow: STARS }} /></div>
      <Canvas shadows={QUALITY[quality].shadows ? 'soft' : false} flat dpr={Math.min(1.75, sharpness(quality, window.devicePixelRatio))} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }} camera={{ fov: 30, position: [0, 2.7, 17], near: 0.5, far: 80 }}
        onCreated={({ scene, gl }) => { scene.fog = new THREE.Fog('#c9705c', 19, 47); if (import.meta.env.DEV) Object.assign(window, { __tgl: gl }); }}>
        <Suspense fallback={null}>
          <Rig />
          <hemisphereLight args={['#a9a0e6', '#5a4650', 1.5]} />
          <directionalLight position={[-7, 5, -14]} color="#ff9d6a" intensity={2.4} />
          <directionalLight position={[6, 9, 12]} color="#ffd9c0" intensity={1.25} castShadow={QUALITY[quality].shadows} shadow-mapSize-width={1024} shadow-mapSize-height={1024} shadow-camera-left={-9} shadow-camera-right={9} shadow-camera-top={9} shadow-camera-bottom={-9} shadow-bias={-0.0008} />
          <pointLight position={[0, 1.4, 2.6]} color="#ff9a45" intensity={34} distance={15} decay={1.45} />
          {([[-9, 1.6, -7.5], [-3.6, 1.8, -10], [4, 2, -9.5], [9.8, 2.2, -10.5]] as const).map((q, i) => <pointLight key={i} position={[...q]} color={i === 3 ? '#9fd8ff' : '#ffb765'} intensity={13} distance={8} decay={1.5} />)}
          <Land />
          {PEOPLE.map((q, i) => <Generation key={i} q={q} i={i} />)}
          <Flame p={[0, 0.16, 0.9]} s={1.55} light={false} sparks={60} rise={5.2} />
          {ready && <Ready />}
        </Suspense>
      </Canvas>
    </div>
  );
}
