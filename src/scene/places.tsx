// A journey on screen: a land of real KayKit tiles, five finds to walk up to, and the people you command.
import { Html } from '@react-three/drei';
import { useFrame, type ThreeEvent } from '@react-three/fiber';
import { useEffect, useMemo, useRef, useState, type ReactNode } from 'react';
import * as THREE from 'three';
import { known } from '../game/engine';
import { dress } from './gear';
import { useStore } from '../store';
import { FIND, LANDS, type Find } from '../game/data/places';
import type { Character } from '../game/types';
import { ageOf, beyond, spotOpen } from '../game/engine';
import { LIVE_TWIN } from '../game/data/places-live';
import { GltfProp } from './kit';
import { hasPack, isLive, LiveModel, LIVE_SIZE, liveHeight } from './live';
import { Copies, mulberry, reach, SIZE, type Copy } from './instanced';
import { clipsFor, instantiate, loadModel, lookFor } from './models';
import { mat, softShadow } from './textures';
import { softRoad } from './look';
import { Land, noise2, smooth } from './Terrain';

// The stage is laid out in screen terms: a = right, u = away from the viewer.
const R2 = Math.SQRT1_2;
export const toWorld = (a: number, u: number): [number, number] => [a * R2 - u * R2, -a * R2 - u * R2];
const TURN = Math.PI / 4;
const SLOTS: [number, number][] = [[-6.4, 0.9], [-3.9, 5.6], [0.1, 7.6], [4.1, 5.6], [6.5, 0.9]];
/** Where a river has to be crossed it runs through the middle: three finds before it, two behind. */
const FORD_SLOTS: [number, number][] = [[-6.4, 0.7], [-3.7, 10.0], [0.2, 2.6], [3.9, 10.0], [6.5, 0.7]]; const FORD_U = 6.3, FORD_A = -2.3;
export function slotOf(i: number, seed: number, ford = false): [number, number] {
  const r = mulberry(seed + i * 77); const S = ford ? FORD_SLOTS : SLOTS;
  return toWorld(S[i][0] + (r() - 0.5) * 0.7, S[i][1] + (r() - 0.5) * 0.7);
}
/** Where a person stands to deal with a find. */
export function standAt(i: number, seed: number, ford = false): [number, number] {
  const [x, z] = slotOf(i, seed, ford); if (ford && (i === 1 || i === 3)) { const [a, u] = [(x - z) * R2, -(x + z) * R2]; return toWorld(a + (a < 0 ? 1.7 : -1.7), u - 1.0); } const d = Math.hypot(x, z); const k = (d - 2.1) / d;
  return [x * k, z * k];
}

/** A meadow that is level where people walk; the river bends behind the finds, and hills rise after it. */
const RIVER_U = 10.4;
export const placeLand = (river: boolean, seed: number, peaks = 1, ru = RIVER_U) => (x: number, z: number): number => {
  const a = (x - z) * R2, u = -(x + z) * R2, k = (seed % 97) + 3;
  const wild = Math.max(smooth(9, 13, Math.abs(a)), smooth(8.6, 11.5, u), smooth(5.5, 9, -u));
  let h = wild * (noise2(x * 0.24 + k, z * 0.24) - 0.4) * 0.6 + smooth(12.8, 20, u) * (0.6 + peaks * (noise2(a * 0.19 + k, u * 0.12) * 5.6 + noise2(a * 0.6 + k, u * 0.5) * 1.5));
  if (river) { const r = Math.abs(u - ru - Math.sin(a * 0.3 + k) * (ru === RIVER_U ? 0.45 : 0.3)); h = h * smooth(1.2, 2.6, r) - 0.95 * (1 - smooth(0.45, 1.75, r)); }
  return h - 0.012;
};
const roads = new Map<THREE.Material, THREE.Material>();
const roadSkin = (c: string, o: Parameters<typeof mat>[1]) => { const b = mat(c, o); if (!roads.has(b)) { b.userData.across = 'y'; roads.set(b, softRoad(b)); } return roads.get(b)!; };
/** Flat wide stones are measured by width, so none of them hides what stands behind. */
const slim = (n: string, h: number, w: number) => Math.min(h, (h * w) / (2 * reach(n, h)));
function Landscape({ era, land, seed, ford }: { era: number; land: number; seed: number; ford: boolean }) {
  const L = LANDS[era][land];
  const height = useMemo(() => placeLand(L.way === 'river', seed, L.far.some((n) => /^(mountain|hill)/.test(n)) ? 1 : 0.25, ford ? FORD_U : RIVER_U), [L, seed, ford]);
  const set = useMemo(() => {
    const rnd = mulberry(seed);
    const riverRow = 6, roadRow = -2;
    const asphalt: Copy[] = [];
    if (L.way === 'asphalt') for (let i = -11; i <= 11; i++) { const [x, z] = toWorld(i * 2, roadRow * 1.732); asphalt.push({ x, z, y: -0.045, rot: TURN + Math.PI / 2 }); }
    // mountains and towns on the skyline
    const far = new Map<string, Copy[]>(); const put = (m: Map<string, Copy[]>, n: string, c: Copy) => { const l = m.get(n) ?? []; l.push(c); m.set(n, l); };
    const built = L.far.filter((n) => !/^(mountain|hill)/.test(n)); // mountains are the land itself; only houses and masts are put on it
    if (built.length) for (const [u0, k] of [[12.6, 1], [15.2, 1.35]] as const) {
      let a = -15 - rnd();
      for (let i = 0; a < 15 && i < 24; i++) {
        const n = built[Math.floor(rnd() * built.length)]; const b = /building|watertower|windturbine|basemodule/.test(n);
        const h = (b ? (n.startsWith('windturbine') ? 5.5 : n.startsWith('basemodule') ? 2.4 : 3.4 + rnd() * 1.8) : /hill/.test(n) ? 1.9 + rnd() * 0.8 : 2.3 + rnd() * 1.3) * k;
        const w = n.startsWith('windturbine') ? 1.4 : reach(n, h); a += w * 0.95;
        const [x, z] = toWorld(a, u0 + rnd() * 1.2); put(far, n, { x, z, y: height(x, z) - 0.12, h, rot: b ? TURN : rnd() * 6.28 });
        a += w * 0.8 + (b ? 0.5 : 0) + (rnd() < 0.25 ? 1.6 : 0) + (built.length < L.far.length ? 2.4 + rnd() * 3 : 0);
      }
    }
    // woods at the sides and behind the finds, small things on the meadow; nothing on the stage or on the road
    const wood = new Map<string, Copy[]>(), small = new Map<string, Copy[]>(); const taken: { a: number; u: number; r: number }[] = [];
    const slots = (ford ? FORD_SLOTS : SLOTS).map(([sa, su]) => ({ a: sa, u: su, r: 2.5 }));
    const free = (pa: number, pu: number, r: number) => ![...slots, ...taken].some((q) => Math.hypot(q.a - pa, q.u - pu) < q.r + r) && !(L.way === 'river' && Math.abs(pu - (ford ? FORD_U : riverRow * 1.732)) < 2.0 + r * 0.6) && !((L.way === 'road' || L.way === 'asphalt') && Math.abs(pu - roadRow * 1.732) < 1.2 + r * 0.6);
    for (let i = 0, n = 0; i < 900 && n < 46; i++) {
      const pa = (rnd() - 0.5) * 36, pu = n > 24 ? 12.3 + rnd() * 5 : -8 + rnd() * 19.5; const nme = L.trees[Math.floor(rnd() * L.trees.length)];
      const h = /rock_[AB]$|structure/.test(nme) ? 1.4 + rnd() * 1.6 : 2.6 + rnd() * 1.6; const r = reach(nme, h);
      if (Math.abs(pa) < 9.2 && pu < 8.2) continue;       // the stage and the view of it
      if (pu < 0 && Math.abs(pa) < 13) continue;
      if (!free(pa, pu, r)) continue;
      taken.push({ a: pa, u: pu, r: r * 0.85 }); const [x, z] = toWorld(pa, pu); put(wood, nme, { x, z, y: height(x, z) - 0.04, h, rot: rnd() * 6.28 }); n++;
    }
    for (let i = 0, n = 0; i < 300 && n < 34; i++) {
      const pa = (rnd() - 0.5) * 28, pu = -7 + rnd() * 17; const nme = L.small[Math.floor(rnd() * L.small.length)];
      const h = /grass|v_flowers/.test(nme) ? 0.35 + rnd() * 0.2 : /waterplant/.test(nme) ? 0.5 : slim(nme, 0.3 + rnd() * 0.45, 1.3);
      if (Math.hypot(pa, pu * 0.8) < 3.4 || !free(pa, pu, 0.4)) continue;
      taken.push({ a: pa, u: pu, r: 0.5 }); const [x, z] = toWorld(pa, pu); put(small, nme, { x, z, y: height(x, z) - 0.03, h, rot: rnd() * 6.28 }); n++;
    }
    const clouds = Array.from({ length: 4 }, (_, i) => ({ a: -13 + i * 8.5 + rnd() * 3, u: 17 + rnd() * 2, y: 3.6 + rnd() * 1.8, h: 1 + rnd() * 0.8, n: rnd() < 0.5 ? 'cloud_big' : 'cloud_small' }));
    return { asphalt, far: [...far], wood: [...wood], small: [...small], clouds };
  }, [era, land, seed, height, ford]); // eslint-disable-line react-hooks/exhaustive-deps
  const cl = useRef<THREE.Group>(null);
  useFrame((_, dt) => { cl.current?.children.forEach((c, i) => { c.position.x += dt * (0.1 + i * 0.03) * R2; c.position.z -= dt * (0.1 + i * 0.03) * R2; }); });
  const g = L.ground;
  return (
    <group>
      <Land color={g} height={height} sky={L.sky[0]} size={64} seg={140} water={L.way === 'river'} dry={era === 2} snow={era === 0} />
      {L.way === 'road' && <mesh rotation={[-Math.PI / 2, 0, TURN * -1]} position={[toWorld(0, -3.46)[0], 0.012, toWorld(0, -3.46)[1]]} receiveShadow material={roadSkin(era === 2 ? '#fff0d4' : era === 4 ? '#c8c2b8' : '#e8c79a', { map: era === 2 || era === 4 ? 'flagstone' : 'dirt', rep: [18, 0.8] })}><planeGeometry args={[60, 2.6]} /></mesh>}
      <Copies name="road_straight" at={set.asphalt} receive />
      {set.far.map(([n, at]) => <Copies key={'f' + n} name={n} at={at} tint={g} />)}
      {set.wood.map(([n, at]) => <Copies key={'w' + n} name={n} at={at} shadow />)}
      {set.small.map(([n, at]) => <Copies key={'s' + n} name={n} at={at} />)}
      {!(era === 6 && land !== 2) && <group ref={cl}>{set.clouds.map((c, i) => { const [x, z] = toWorld(c.a, c.u); return <GltfProp key={i} name={c.n} p={[x, c.y, z]} h={c.h} r={[0, TURN, 0]} />; })}</group>}
    </group>
  );
}

/** Light up a model under the pointer, so it is clear it can be pressed. */
function useGlow(on: boolean) {
  const ref = useRef<THREE.Group>(null);
  useEffect(() => {
    if (!on || !ref.current) return;
    const undo: (() => void)[] = [];
    ref.current.traverse((o) => {
      const m = o as THREE.Mesh; if (!m.isMesh || !m.visible) return;
      const was = m.material as THREE.MeshStandardMaterial; if (!was.emissive) return;
      const lit = was.clone(); lit.emissive = new THREE.Color('#ffce7a'); lit.emissiveIntensity = 0.1; m.material = lit;
      undo.push(() => { m.material = was; lit.dispose(); });
    });
    return () => undo.forEach((f) => f());
  }, [on]);
  return ref;
}

const span = (n: string, h: number): [number, number] => { const s = isLive(n) ? LIVE_SIZE[n].size : SIZE[n] ?? [1, 1, 1]; const k = h / s[1]; return [s[0] * k, s[2] * k]; };
const half = (n: string, h: number) => Math.max(...span(n, h)) / 2;
const BEAST = /^v_(bear|wolf|deer|horse|sheep|cow|mammoth|camel|lion)$/;
/** A still animal breathes and shifts its weight, with its feet on the ground. */
function Breath({ seed, children }: { seed: number; children: ReactNode }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { const t = clock.elapsedTime + seed; if (!ref.current) return; const b = Math.sin(t * 1.7) * 0.011; ref.current.scale.set(1 - b * 0.5, 1 + b, 1 - b * 0.5); ref.current.rotation.y = Math.sin(t * 0.31) * 0.09 + Math.sin(t * 0.83) * 0.03; });
  return <group ref={ref}>{children}</group>;
}

function FindModel({ f, i, seed, open, near, onPick, ford, far }: { ford: boolean; far: boolean; f: Find; i: number; seed: number; open: boolean; near: boolean; onPick: () => void }) {
  const [hover, setHover] = useState(false);
  const ref = useGlow(open && (hover || near));
  const [x, z] = slotOf(i, seed, ford);
  const busy = useStore((s) => !!s.acting && s.walk?.spot === f.id && performance.now() < s.acting.turn + 2500);
  const era = useStore((s) => s.game?.visit?.era ?? 0), land = useStore((s) => s.game?.visit?.land ?? 0);
  // the same find never stands quite the same way: its size, turn and neighbours change, and some come alive
  const { parts, turn } = useMemo(() => {
    const r = mulberry(seed * 7 + i * 131 + f.id.length); const k = 0.92 + r() * 0.2; let ps = f.parts; const twin = LIVE_TWIN[`${era}:${f.id}`];
    if (twin && hasPack(era) && r() < 0.7) ps = [twin, ...f.parts.slice(1)];
    const out = ps.map(([n, h, px, pz, pr]) => ({ n, h: isLive(n) ? liveHeight(n, h * k) : slim(n, h * k, 3.7), x: px ?? 0, z: pz ?? 0, r: pr ?? 0 }));
    const main = half(out[0].n, out[0].h); const small = LANDS[era][land].small.filter((n) => !/firehydrant|cactus/.test(n));
    for (let j = 0, m = 1 + Math.floor(r() * 2); j < m; j++) { const a = (j ? -1 : 1) * (0.5 + r() * 0.7), d = Math.max(1.25, main + 0.45); const n = small[Math.floor(r() * small.length)]; out.push({ n, h: slim(n, /grass|plant|flowers/.test(n) ? 0.4 : 0.3 + r() * 0.35, 0.9), x: Math.sin(a) * d, z: Math.cos(a) * d * 0.75, r: r() * 6 }); }
    return { parts: out, turn: (r() - 0.5) * 0.7 };
  }, [f, i, seed, era, land]);
  const long = isLive(parts[0].n) && LIVE_SIZE[parts[0].n].size[2] > LIVE_SIZE[parts[0].n].size[0] * 1.35; // long beasts and machines are shown from the side
  const face = Math.atan2(-x, -z) * 0.55 + TURN * 0.45 + turn + (long ? (i % 2 ? 1.05 : -1.05) : 0);
  const h = parts[0].h, w = Math.max(1.1, half(parts[0].n, h));
  return (
    <group position={[x, 0, z]}>
      <group ref={ref} rotation={[0, face, 0]}>
        {parts.map((q, k) => <group key={k} position={[q.x, 0, q.z]}>
          <mesh rotation={[-Math.PI / 2, 0, -q.r]} position={[0, 0.02, 0]} scale={[span(q.n, q.h)[0] * 1.35, span(q.n, q.h)[1] * 1.35, 1]} material={softShadow()} raycast={() => null}><planeGeometry /></mesh>
          {isLive(q.n) ? <LiveModel name={q.n} era={era} h={q.h} r={q.r} act={busy && !k} at={(seed + k * 3) % 5} />
            : BEAST.test(q.n) ? <Breath seed={seed + k}><GltfProp name={q.n} p={[0, 0, 0]} h={q.h} r={[0, q.r, 0]} /></Breath> : <GltfProp name={q.n} p={[0, 0, 0]} h={q.h} r={[0, q.r, 0]} />}
        </group>)}
      </group>
      <mesh visible={false} position={[0, h / 2, 0]}
        onPointerOver={(e) => { e.stopPropagation(); if (open) { setHover(true); document.body.style.cursor = 'pointer'; } }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
        onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); if (open) onPick(); }}>
        <cylinderGeometry args={[w * 1.05, w * 1.05, h, 8]} />
      </mesh>
      <Html position={[0, Math.min(h, i === 0 || i === 4 ? 2.3 : 3.4) + 0.45, 0]} center zIndexRange={[4, 0]}>
        <button className={'find-tag' + (open ? '' : ' done') + (hover ? ' on' : '')} disabled={!open} onClick={(e) => { e.stopPropagation(); onPick(); }}
          onPointerEnter={() => open && setHover(true)} onPointerLeave={() => setHover(false)}>{f.name}{far && <small>за рекой, добыча больше</small>}</button>
      </Html>
    </group>
  );
}

// ── the people on the road ──
const ACT_CLIP: Record<string, string> = { dig: 'Digging', take: 'PickUp', talk: 'Interact', fight: 'Melee_1H_Attack_Chop', chop: 'Chopping', look: 'Idle_B', work: 'Hammering', fish: 'Fishing_Idle', sneak: 'Sneaking', cheer: 'Cheering' };
function Traveller({ c, age, era, i, lead, onPick }: { c: Character; age: number; era: number; i: number; lead: boolean; onPick: () => void }) {
  const root = useRef<THREE.Group>(null), holder = useRef<THREE.Group>(null);
  const look = useMemo(() => lookFor(c, age, era), [c.id, age, era]); // eslint-disable-line react-hooks/exhaustive-deps
  const anim = useRef<{ mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; cur?: string } | null>(null);
  const [hover, setHover] = useState(false);
  const home = useMemo(() => toWorld((i - 1) * 1.3 + 0.4, -1.2 - (i % 2) * 0.7), [i]);
  const st = useRef({ face: TURN, told: 0 });
  useEffect(() => {
    let alive = true;
    Promise.all([loadModel(look.model), loadModel(look.head), clipsFor(look.model)]).then(([g, hg, clips]) => {
      if (!alive || !holder.current) return;
      const inst = instantiate(g, look.model, look, era, hg); void dress(inst, look.gear, era).catch(() => {});
      holder.current.clear(); holder.current.add(inst);
      const mixer = new THREE.AnimationMixer(inst); const actions = new Map(clips.map((k) => [k.name, mixer.clipAction(k)]));
      anim.current = { mixer, actions };
    }).catch(() => {});
    return () => { alive = false; anim.current?.mixer.stopAllAction(); anim.current = null; };
  }, [look, era]);
  const play = (n: string, once = false) => {
    const a = anim.current; if (!a || a.cur === n) return; const next = a.actions.get(n); if (!next) return;
    next.reset().setEffectiveWeight(1).fadeIn(0.18); next.setLoop(once ? THREE.LoopOnce : THREE.LoopRepeat, Infinity); next.clampWhenFinished = once; next.play();
    if (a.cur) a.actions.get(a.cur)?.fadeOut(0.18); a.cur = n;
  };
  useFrame((_, raw) => {
    const g = root.current; if (!g) return; const dt = Math.min(raw, 0.05);
    const S = useStore.getState(); const w = S.walk; const act = S.acting; const me = act?.id === c.id;
    // the chosen one goes to the target, the others keep a few steps behind
    let tx = home[0], tz = home[1]; const V = S.game?.visit;
    if (w) {
      if (lead) { tx = w.x; tz = w.z; }
      else { const side = i % 2 ? 1 : -1; const l = Math.hypot(w.x, w.z) || 1; const back = 1.5 + i * 0.35; tx = w.x - (w.x / l) * back + (-w.z / l) * side * 1.0; tz = w.z - (w.z / l) * back + (w.x / l) * side * 1.0; }
    }
    const goal = Math.hypot(tx - g.position.x, tz - g.position.z);
    // over the river only at the crossing, one after another
    if (V?.ford) {
      const a = (g.position.x - g.position.z) * R2, u = -(g.position.x + g.position.z) * R2, tu = -(tx + tz) * R2; const inRiver = Math.abs(u - FORD_U) < 2.0;
      if (!V.ford.done && tu > FORD_U - 2) [tx, tz] = toWorld(((tx - tz) * R2) * 0.5 + (i - 1) * 0.8, FORD_U - 2.1);
      else if ((u < FORD_U) !== (tu < FORD_U)) { if (!inRiver && Math.abs(a - FORD_A) > 0.3) [tx, tz] = toWorld(FORD_A, u < FORD_U ? FORD_U - 2.1 : FORD_U + 2.1); else [tx, tz] = toWorld(FORD_A, tu > FORD_U ? FORD_U + 2.2 : FORD_U - 2.2); }
      const deep = Math.max(0, 1 - Math.abs(u - FORD_U) / 1.75); const y = V.ford.way && V.ford.way !== 'wade' ? Math.min(1, deep * 4) * 0.16 : -Math.min(1, deep * 2) * 0.62; g.position.y = THREE.MathUtils.lerp(g.position.y, y, Math.min(1, dt * 10));
    }
    const dx = tx - g.position.x, dz = tz - g.position.z, d = Math.hypot(dx, dz);
    const moving = d > 0.12 && !act;
    if (moving) {
      const v = Math.min((lead ? 3.6 : 3.2) * dt, d); g.position.x += (dx / d) * v; g.position.z += (dz / d) * v; st.current.face = Math.atan2(dx, dz);
    } else if (lead && w && w.key !== st.current.told && goal < 0.5) {
      st.current.told = w.key; if (w.spot) { st.current.face = Math.atan2(w.fx! - g.position.x, w.fz! - g.position.z); S.setSpot(w.spot); }
    }
    let df = st.current.face - g.rotation.y; df = Math.atan2(Math.sin(df), Math.cos(df)); g.rotation.y += df * Math.min(1, dt * 10);
    if (me && act) { const late = performance.now() > act.turn; play(!late ? ACT_CLIP[act.act] ?? 'Interact' : act.died ? 'Death_A' : act.ok ? 'Cheering' : 'Hit_A', late && !act.ok); }
    else if (moving) play(d > 1.2 ? 'Running_A' : 'Walking_A');
    else if (act && !act.ok && performance.now() > act.turn) play('Idle_B');
    else play(i % 2 ? 'Idle_B' : 'Idle_A');
    anim.current?.mixer.update(dt);
  });
  const H = 1.75 * look.scale;
  return (
    <group ref={root} position={[...toWorld((i - 1) * 1.3, -6.5)].reduce((p, v, k) => { p[k * 2] = v; return p; }, [0, 0, 0] as [number, number, number])}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }} onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
      onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); onPick(); }}>
      <mesh visible={false} position={[0, H / 2, 0]}><cylinderGeometry args={[0.55, 0.55, H, 8]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.025, 0]} material={mat('#000000', { basic: true, opacity: 0.25 })}><circleGeometry args={[0.4, 18]} /></mesh>
      <group ref={holder} />
      <Html position={[0, H + 0.35, 0]} center zIndexRange={[6, 5]} style={{ pointerEvents: 'none' }}><div className={'walker-tag' + (lead ? ' lead' : '') + (hover ? ' on' : '')}>{known(c)}</div></Html>
    </group>
  );
}

export function PlaceScene() {
  const g = useStore((s) => s.game);
  const v = g?.visit;
  const spot = useStore((s) => s.spot);
  const gone = useStore((s) => s.acting?.died ? s.acting.id : null);
  const party = useRef<string[]>(v?.party ?? []);
  useEffect(() => { useStore.setState({ walk: null, acting: null, spot: null }); }, []);
  if (!g || !v) return null;
  if (v.party.length > party.current.length) party.current = v.party;
  const people = [...new Set([...party.current])].filter((id) => v.party.includes(id) || id === gone).map((id) => g.characters[id]).filter(Boolean);
  const ford = !!v.ford, wait = ford && !v.ford!.done && v.picks > 0;
  const bank = () => { const [x, z] = toWorld(FORD_A, FORD_U - 2.1), [fx, fz] = toWorld(FORD_A, FORD_U); useStore.getState().march({ x, z, fx, fz, spot: '~river' }); };
  const go = (id: string, i: number) => { const [x, z] = standAt(i, v.seed, ford), [fx, fz] = slotOf(i, v.seed, ford), to = { x, z, fx, fz, spot: id }; if (beyond(v, id)) { bank(); useStore.setState({ aim: to }); return; } useStore.setState({ aim: null }); useStore.getState().march(to); };
  const ground = (e: ThreeEvent<MouseEvent>) => {
    if (e.delta > 6) return; e.stopPropagation();
    const d = Math.hypot(e.point.x, e.point.z), k = d > 5.4 ? 5.4 / d : 1;
    useStore.getState().march({ x: e.point.x * k, z: e.point.z * k });
  };
  return (
    <group>
      <Landscape era={v.era} land={v.land} seed={v.seed} ford={ford} />
      {ford && v.ford!.done && v.ford!.way !== 'wade' && (v.ford!.way === 'raft' ? [-0.75, 0, 0.75] : [-0.36, 0.36]).map((a) => { const [x, z] = toWorld(a + FORD_A, FORD_U); return <GltfProp key={a} name="v_log" p={[x, -0.44, z]} h={0.68} r={[0, TURN, 0]} />; })}
      {wait && <Html position={[toWorld(FORD_A, FORD_U)[0], 0.5, toWorld(FORD_A, FORD_U)[1]]} center zIndexRange={[5, 0]}><button className="find-tag river" onClick={(e) => { e.stopPropagation(); useStore.setState({ aim: null }); bank(); }}>Перейти реку</button></Html>}
      <mesh visible={false} rotation={[-Math.PI / 2, 0, 0]} onClick={ground}><planeGeometry args={[60, 60]} /></mesh>
      {v.finds.map((id, i) => { const f = FIND.get(`${v.era}:${id}`); return f ? <FindModel key={id} f={f} i={i} seed={v.seed} ford={ford} far={!!v.ford?.far.includes(id)} open={spotOpen(g, id) || (beyond(v, id) && v.picks > 0)} near={spot === id} onPick={() => go(id, i)} /> : null; })}
      {people.map((c, i) => <Traveller key={c.id} c={c} i={i} age={ageOf(g, c)} era={v.era} lead={c.id === (gone ?? v.lead)} onPick={() => useStore.getState().leadBy(c.id)} />)}
    </group>
  );
}
