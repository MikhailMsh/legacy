import { useEffect, useMemo, useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { passingNow } from '../ui/Passing';
import { useStore } from '../store';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { Character, FocusKind } from '../game/types';
import { mat } from './textures';
import { GltfProp } from './kit';
import { pushOut, solids } from './room-boxes';
import { LAYOUTS, type XZ } from './layout';
import { deedNow } from './DeedScene';
import { clipsFor, instantiate, loadModel, lookFor } from './models';
import { known, openWish, wishView } from '../game/engine';
import { Icon } from '../ui/icons';
import { dress, gearKey, holdFor } from './gear';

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
export function releaseSpots(id: string) { for (const [k, v] of reserved) if (v === id) reserved.delete(k); positions.delete(id); }

// ── everyone's position, so people step around each other instead of walking through ──
const positions = new Map<string, { x: number; z: number }>();
if (import.meta.env.DEV) (window as unknown as { __pos: typeof positions }).__pos = positions;
const PERSON_R = 0.42, BODY = 0.78;
/** Push a point out of the station objects (fire, tables, shelves) and away from other people. */
function steer(id: string, x: number, z: number, era: number, dt: number, moving: boolean): [number, number] {
  let px = 0, pz = 0;
  for (const [oid, o] of positions) {
    if (oid === id) continue;
    const dx = x - o.x, dz = z - o.z, d = Math.hypot(dx, dz);
    if (d < PERSON_R * 2 && d > 1e-4) { const k = (PERSON_R * 2 - d) / (PERSON_R * 2); px += (dx / d) * k; pz += (dz / d) * k; }
    else if (d <= 1e-4) { px += Math.random() - 0.5; pz += Math.random() - 0.5; }
  }
  const L = LAYOUTS[era];
  for (const k of Object.keys(L.stations) as FocusKind[]) {
    const c = L.stations[k].pos, r = k === 'hearth' ? 0.95 : 0.7;
    const dx = x - c[0], dz = z - c[1], d = Math.hypot(dx, dz);
    if (d < r && d > 1e-4) { const f = (r - d) / r; px += (dx / d) * (f * 6 + 0.5); pz += (dz / d) * (f * 6 + 0.5); }
  }
  const gain = (moving ? 2.2 : 1.2) * dt;
  let nx = x + px * gain, nz = z + pz * gain;
  // bodies never share a place: whatever overlap is left is taken out at once, half by each of the two
  for (const [oid, o] of positions) {
    if (oid === id) continue;
    const dx = nx - o.x, dz = nz - o.z, d = Math.hypot(dx, dz) || 0.01; const over = BODY - d;
    if (over > 0) { const k = (over / d) * 0.5 * Math.min(1, dt * 14); nx += dx * k; nz += dz * k; }
  }
  for (const b of solids(era)) { const o = pushOut(b, nx, nz, 0.24); if (o) { const k = Math.min(1, dt * 9); nx += o[0] * k; nz += o[1] * k; } }
  return [nx, nz];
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

type Anim = string;
// What people do at each place of the house, era by era (KayKit Character Animations)
const WORK: Record<FocusKind, Anim[][]> = {
  hearth: Array(7).fill(['Sit_Floor_Idle', 'Sit_Floor_Idle', 'Interact']),
  craft: [['Chopping', 'Working_A'], ['Working_A', 'Digging'], ['Hammering', 'Working_B'], ['Hammering', 'Sawing'], ['Working_A', 'Hammering', 'Working_B'], ['Working_B', 'Interact'], ['Working_B', 'Working_A']],
  lore: [['Working_B', 'Interact'], ['Working_B', 'Idle_B'], ['Working_B', 'Interact'], ['Working_B', 'Idle_B'], ['Working_B', 'Idle_B'], ['Working_B', 'Idle_B'], ['Ranged_Magic_Spellcasting_Long', 'Interact']],
  community: Array(7).fill(['Waving', 'Interact', 'Cheering']),
};
const REST: Anim[] = ['Idle_A', 'Idle_B', 'Idle_A'], PLAY: Anim[] = ['Jump_Full_Short', 'Cheering', 'Idle_B', 'Push_Ups', 'Waving'];

const tmp = new THREE.Vector3();
const DOOR: XZ = [6.4, 1.4]; // past the open front edge of the house

export function CharacterModel({ c, age, era, focus, isHead, selected, onPick }: Props) {
  const root = useRef<THREE.Group>(null);
  const holder = useRef<THREE.Group>(null);
  const crown = useRef<THREE.Group>(null);
  const chat = useStore((s) => (s.chat?.id === c.id ? s.chat : null));
  const [hover, setHover] = useState(false);
  // an idea of their own: a bulb above the head, while nothing else asks for attention
  const wish = useStore((s) => { const g = s.game; return s.screen === 'game' && g && g.phase === 'play' && !g.queue.length && g.wish?.who === c.id && !s.overlay && !s.story && !s.losses.length && !s.trip && !s.passing ? wishView(g)?.title : undefined; });
  const elder = age >= 58;
  const child = age < 14;
  const look = useMemo(() => lookFor(c, age, era), [c, age, era]);
  const held = useRef<{ own: THREE.Object3D | null; tools: Map<string, THREE.Object3D | null>; inst: THREE.Object3D } | null>(null);
  const anim = useRef<{ mixer: THREE.AnimationMixer; actions: Map<string, THREE.AnimationAction>; current?: THREE.AnimationAction } | null>(null);
  const height = 1.75 * look.scale;
  const head = useRef<THREE.Object3D | null>(null); const glance = useRef({ yaw: 0, t: 0, to: 0, base: new THREE.Quaternion(), out: new THREE.Quaternion(9, 9, 9, 9) });

  const st = useRef({ trip: 'none' as 'none' | 'leaving' | 'gone' | 'returning', visited: false, target: null as XZ | null, spot: '', wait: Math.random() * 2, phase: Math.random() * 10, face: 0, atStation: null as FocusKind | null, layoutEra: -1, focus, pick: Math.floor(Math.random() * 30), go: 0 as number | undefined, turn: 0 as number | undefined, role: false });

  useEffect(() => () => { positions.delete(c.id); }, [c.id]);
  // load & attach the rigged model
  useEffect(() => {
    let alive = true;
    Promise.all([loadModel(look.model), loadModel(look.head), clipsFor(look.model)]).then(([gltf, headGltf, clips]) => {
      if (!alive || !holder.current) return;
      const inst = instantiate(gltf, look.model, look, era, headGltf);
      held.current = { own: null, tools: new Map(), inst }; const mine = held.current;
      dress(inst, look.gear, era).then((h) => { mine.own = h; }).catch(() => {});
      holder.current.clear();
      holder.current.add(inst);
      const mixer = new THREE.AnimationMixer(inst);
      const actions = new Map<string, THREE.AnimationAction>();
      for (const clip of clips) actions.set(clip.name, mixer.clipAction(clip));
      const idle = actions.get('Idle_A'); idle?.play();
      mixer.update(Math.random() * 2);
      head.current = null; inst.traverse((o) => { if (!head.current && (o as THREE.Bone).isBone && o.name === 'head') head.current = o; });
      anim.current = { mixer, actions, current: idle };
    }).catch(() => {});
    return () => { alive = false; anim.current?.mixer.stopAllAction(); anim.current = null; };
  }, [look.model, look.head, look.scale, look.tintVariant, look.hide.source, gearKey(look.gear), look.hair, era]); // eslint-disable-line react-hooks/exhaustive-deps

  const play = (name: Anim, speed = 1) => {
    const a = anim.current; if (!a) return;
    const next = a.actions.get(name);
    if (!next) return;
    if (held.current) holdFor(held.current, name);
    if (next === a.current) { next.timeScale = speed; return; }
    next.reset().setEffectiveTimeScale(speed).setEffectiveWeight(1).fadeIn(0.38).play();
    a.current?.fadeOut(0.38);
    a.current = next;
  };

  const start = useMemo<XZ>(() => {
    const L = LAYOUTS[era];
    // everyone begins in the emptiest corner, not on somebody's head
    let best: XZ = L.wander[0], room = -1;
    for (const w of [...L.wander, ...L.elderSpots].sort(() => Math.random() - 0.5)) { let d = 9; for (const o of positions.values()) d = Math.min(d, Math.hypot(w[0] - o.x, w[1] - o.z)); if (d > room) { room = d; best = w; } }
    positions.set(c.id, { x: best[0], z: best[1] });
    return best;
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  useFrame(({ clock }, dtRaw) => {
    const g = root.current; if (!g) return;
    const dt = Math.min(dtRaw, 0.05) * (passingNow.x > 0 ? 2.2 : 1); // people hurry while the years go by
    const s = st.current;
    const L = LAYOUTS[era];
    const t = clock.elapsedTime + s.phase;
    // a journey: walk out past the edge of the house, vanish, come back later
    const tr = useStore.getState().trip;
    const onTrip = !!tr && tr.ids.includes(c.id);
    if (onTrip && tr!.phase === 'out' && s.trip === 'none') { s.trip = 'leaving'; s.target = DOOR; s.atStation = null; s.wait = 0; }
    if (onTrip && tr!.phase === 'away' && s.trip !== 'gone') { s.trip = 'gone'; g.visible = false; g.position.set(DOOR[0], 0, DOOR[1]); }
    if (onTrip && tr!.phase === 'place' && s.trip !== 'none') { s.trip = 'none'; s.visited = true; g.visible = true; g.position.set(L.wander[0][0], 0, L.wander[0][1] + Math.random()); s.target = null; }
    if (onTrip && tr!.phase === 'back' && s.trip !== 'returning' && (s.trip !== 'none' || s.visited)) {
      s.visited = false;
      s.trip = 'returning'; g.visible = true; g.position.set(DOOR[0], 0, DOOR[1]);
      s.target = L.wander[Math.floor(Math.random() * L.wander.length)]; s.atStation = null; s.wait = 0;
    }
    if (s.trip === 'gone') { anim.current?.mixer.update(dt); return; }
    if (s.trip === 'leaving' && Math.hypot(DOOR[0] - g.position.x, DOOR[1] - g.position.z) < 0.35) { s.trip = 'gone'; g.visible = false; }
    if (!onTrip && s.trip !== 'none' && s.trip !== 'returning') { s.trip = 'none'; g.visible = true; }
    if ((s.layoutEra !== era || s.focus !== focus) && s.trip === 'none') { s.layoutEra = era; s.focus = focus; s.wait = Math.random() * 0.8; s.target = null; }
    if (selected) { s.target = null; s.wait = 1.5; }
    // called to the building site or to a lesson: go there quickly and stay until the years have passed
    const role = s.trip === 'none' ? deedNow.roles.get(c.id) : undefined;
    if (role && !s.role) { s.role = true; s.target = role.at; s.atStation = null; s.wait = 0; } else if (!role && s.role) { s.role = false; s.target = null; s.wait = 0.4 + Math.random(); }
    if (!s.target && !role) {
      s.wait -= dt;
      if (s.wait <= 0 && !selected) {
        let opts: XZ[]; let station: FocusKind | null = null;
        if (elder && Math.random() < 0.6) { opts = L.elderSpots; station = 'hearth'; }
        else if (!child && age >= 14 && Math.random() < 0.75) { opts = L.stations[focus].spots; station = focus; }
        else if (child && Math.random() < 0.3) { opts = L.stations.hearth.spots; station = 'hearth'; }
        else opts = L.wander;
        s.pick = Math.floor(Math.random() * 30);
        const p = reserve(c.id, opts, s.spot);
        s.spot = keyOf(p); s.target = p; s.atStation = station;
      }
    }
    let moving = false; let pace = 0;
    if (s.target) {
      const dx = s.target[0] - g.position.x, dz = s.target[1] - g.position.z;
      const d = Math.hypot(dx, dz);
      s.go = Math.min(1, (s.go ?? 0) + dt * 2.6); // nobody starts at full speed
      const speed = s.go * Math.min(1, 0.45 + d * 0.9) * (elder ? 0.55 : child ? 1.0 : 0.95) * dt * (role ? 2.4 : s.trip === 'leaving' ? 2.6 : s.trip === 'returning' ? 1.6 : 1.2);
      if (s.trip === 'leaving') { /* keep walking to the edge */ }
      if (s.trip !== 'leaving' && (d < 0.12 || (d < 0.6 && s.wait < -4))) {
        if (s.trip === 'returning') s.trip = 'none';
        s.target = null;
        s.wait = s.atStation ? 6 + Math.random() * 8 : 3 + Math.random() * 5;
        if (role) s.face = Math.atan2(role.look[0] - g.position.x, role.look[1] - g.position.z);
        else if (s.atStation) { const sp = L.stations[s.atStation].pos; s.face = Math.atan2(sp[0] - g.position.x, sp[1] - g.position.z); }
        else s.face = Math.PI / 4 + (Math.random() - 0.5) * 1.6;
      } else {
        moving = true; pace = speed / Math.max(dt, 1e-4);
        s.wait -= dt;
        g.position.x += (dx / d) * Math.min(speed, d);
        g.position.z += (dz / d) * Math.min(speed, d);
        s.face = Math.atan2(dx, dz);
      }
    }
    if (!moving) s.go = 0;
    // keep a little personal space and stay out of the fire and furniture
    if (s.trip === 'none') {
      const [nx, nz] = steer(c.id, g.position.x, g.position.z, era, dt, moving);
      g.position.x = Math.max(-4.5, Math.min(4.6, nx)); g.position.z = Math.max(-4.5, Math.min(4.6, nz));
    }
    positions.set(c.id, { x: g.position.x, z: g.position.z });
    const targetRot = selected ? Math.PI / 4 : s.face;
    let diff = targetRot - g.rotation.y;
    diff = Math.atan2(Math.sin(diff), Math.cos(diff));
    const turn = THREE.MathUtils.clamp(diff * 5, -4.5, 4.5); s.turn = THREE.MathUtils.lerp(s.turn ?? 0, turn, Math.min(1, dt * 9)); g.rotation.y += s.turn * dt; // a turn gathers speed and slows down
    if (holder.current) holder.current.rotation.z = THREE.MathUtils.lerp(holder.current.rotation.z, moving ? -s.turn * 0.035 : 0, Math.min(1, dt * 5)); // leaning into the turn

    // animation state machine
    const fx = useStore.getState().fx;
    const mood = useStore.getState().mood;
    if (selected || (mood?.good && performance.now() < mood.until && !moving) || (fx && fx.ids.includes(c.id) && performance.now() < fx.until && !moving)) play('Cheering');
    else if (moving) play(elder ? 'Walking_C' : 'Walking_A', THREE.MathUtils.clamp(pace / (0.95 * look.scale), 0.55, 1.7)); // steps follow the real speed: feet do not slide
    else if (role) play(role.clip);
    else if (s.atStation) play((elder || child) && s.atStation === 'hearth' ? 'Sit_Floor_Idle' : WORK[s.atStation][era][s.pick % WORK[s.atStation][era].length]);
    else play(child ? PLAY[s.pick % PLAY.length] : REST[s.pick % REST.length]);
    anim.current?.mixer.update(dt);
    // the head lives its own life: looks at the one who is near, at the fire, or just around
    const hb = head.current, gl = glance.current;
    if (hb) {
      gl.t -= dt;
      if (gl.t <= 0) {
        gl.t = 1.6 + Math.random() * 3.2; let to = (Math.random() - 0.5) * 0.9; let best = 2.6;
        for (const [oid, o] of positions) { if (oid === c.id) continue; const dx = o.x - g.position.x, dz = o.z - g.position.z, d = Math.hypot(dx, dz); if (d < best) { let y = Math.atan2(dx, dz) - g.rotation.y; y = Math.atan2(Math.sin(y), Math.cos(y)); if (Math.abs(y) < 1.3) { best = d; to = THREE.MathUtils.clamp(y, -0.75, 0.75); } } }
        gl.to = moving || Math.random() < 0.25 ? 0 : to;
      }
      gl.yaw = THREE.MathUtils.lerp(gl.yaw, gl.to, Math.min(1, dt * 3.2));
      // the clip does not always write the head anew: the glance is laid over the clip's own pose, never over yesterday's glance
      if (!hb.quaternion.equals(gl.out)) gl.base.copy(hb.quaternion); hb.quaternion.copy(gl.base); hb.rotateY(gl.yaw); hb.rotateX(Math.sin(t * 0.9) * 0.025);
      gl.out.copy(hb.quaternion);
      if (crown.current) { g.updateWorldMatrix(true, false); hb.updateWorldMatrix(true, false); const w = hb.getWorldPosition(tmp); g.worldToLocal(w); crown.current.position.set(w.x, w.y + (look.gear.hat ? 1.2 : 0.78) * look.scale + Math.sin(t * 2) * 0.015, w.z); }
    }
    if (crown.current) crown.current.rotation.y += dt * 0.7;
  });

  return (
    <group ref={root} position={[start[0], 0, start[1]]}
      onPointerOver={(e) => { e.stopPropagation(); setHover(true); document.body.style.cursor = 'pointer'; }}
      onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
      onClick={(e) => { e.stopPropagation(); onPick(c.id); }}>
      <mesh position={[0, height / 2, 0]} visible={false}><cylinderGeometry args={[0.4, 0.4, height, 8]} /></mesh>
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.075, 0]} material={mat('#000000', { basic: true, opacity: 0.28 })}><circleGeometry args={[0.36 * look.scale, 18]} /></mesh>
      <group ref={holder} position={[0, 0.06, 0]} />
      {isHead && <group ref={crown} position={[0, height + (look.gear.hat ? 0.5 : 0.12), 0]}><GltfProp name="v_crown" p={[0, 0, 0]} h={0.17} /></group>}
      {(hover || selected) && (
        <Html position={[0, height + 0.55, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className={'world-label' + (wish ? ' raised' : '')}>{known(c)}<span>{age} {ageWord(age)}</span></div>
        </Html>
      )}
      {chat && !hover && !selected && (
        <Html key={chat.key} position={[0, height + (wish ? 1.15 : 0.5), 0]} center zIndexRange={[2, 0]} style={{ pointerEvents: 'none' }}><div className="say">{chat.text}</div></Html>
      )}
      {wish && (
        <Html position={[0, height + 0.55, 0]} center zIndexRange={[1, 0]} style={{ pointerEvents: 'none' }}>
          <button className="wish-bubble" aria-label={`Затея: ${wish}`} title={`Затея: ${wish}`}
            onPointerDown={(e) => e.stopPropagation()} onPointerUp={(e) => e.stopPropagation()}
            onClick={(e) => { e.stopPropagation(); useStore.getState().apply(openWish, 'click'); }}><Icon name="bulb" size={22} /></button>
        </Html>
      )}
    </group>
  );
}

export function ageWord(n: number) {
  const a = n % 100, b = n % 10;
  if (a > 10 && a < 20) return 'лет';
  if (b === 1) return 'год';
  if (b >= 2 && b <= 4) return 'года';
  return 'лет';
}
