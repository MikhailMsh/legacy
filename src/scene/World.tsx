import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, Sparkles } from '@react-three/drei';
import { Bloom, EffectComposer, Vignette } from '@react-three/postprocessing';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useStore } from '../store';
import { ERAS, FOCUS_STAT, STAT_NAMES } from '../game/data/core';
import { ageOf, hasFire, livingBlood, lockHint, unlockedFocus } from '../game/engine';
import type { FocusKind } from '../game/types';
import { EraRoom, StationCtx, type StationApi } from './rooms';
import { PlaceScene } from './places';
import { LAYOUTS } from './layout';
import { CharacterModel, releaseSpots } from './Character';
import { Heirlooms, InventionShelf } from './Heirlooms';
import { relics } from '../game/engine';
import { mat } from './textures';

export const ERA_LIGHT = [
  { sky: '#8d9fd4', ground: '#4a3020', hemi: 1.0, sun: '#b8c4f0', sunI: 1.4, amb: 0.32, bg: ['#2a2a48', '#0d0b16'] },
  { sky: '#ffcf9a', ground: '#4a2e1e', hemi: 0.8, sun: '#ffb070', sunI: 1.7, amb: 0.25, bg: ['#5a3a48', '#150e14'] },
  { sky: '#cfe6ff', ground: '#6a5a40', hemi: 1.05, sun: '#fff0d8', sunI: 2.6, amb: 0.3, bg: ['#6a8ab0', '#1a2230'] },
  { sky: '#c8c4e8', ground: '#5a3a24', hemi: 1.0, sun: '#ffe2b8', sunI: 1.7, amb: 0.34, bg: ['#30284a', '#0e0a14'] },
  { sky: '#e0d8c8', ground: '#4a3c34', hemi: 1.0, sun: '#ffe4c4', sunI: 1.7, amb: 0.32, bg: ['#4a4650', '#141218'] },
  { sky: '#ffd8b8', ground: '#4a4040', hemi: 0.95, sun: '#ffd0a0', sunI: 1.9, amb: 0.3, bg: ['#4a5a80', '#14182a'] },
  { sky: '#a0d8ff', ground: '#203040', hemi: 0.85, sun: '#c0e8ff', sunI: 1.3, amb: 0.3, bg: ['#1a3a6a', '#05080f'] },
];

const AZ0 = Math.PI / 4;
const POLAR = 0.98;
const DIST = 30;

function CameraRig({ interactive }: { interactive: boolean }) {
  const { camera, size } = useThree();
  const controls = useRef<OrbitImpl>(null);
  const base = useRef(0);
  useEffect(() => {
    const z = Math.min(size.width / 15, size.height / 12.2);
    const cam = camera as THREE.OrthographicCamera;
    const ratio = base.current > 0 ? cam.zoom / base.current : 1;
    base.current = z;
    cam.zoom = z * (isFinite(ratio) && ratio > 0 ? ratio : 1);
    cam.updateProjectionMatrix();
    if (controls.current) { controls.current.minZoom = z * 0.75; controls.current.maxZoom = z * 3; }
  }, [size, camera]);
  useEffect(() => {
    camera.position.set(Math.sin(POLAR) * Math.sin(AZ0) * DIST, Math.cos(POLAR) * DIST + 1, Math.sin(POLAR) * Math.cos(AZ0) * DIST);
    camera.lookAt(0, 1, 0);
  }, [camera]);
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const d = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.tagName !== 'INPUT') keys.current.add(e.code); };
    const u = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', d); window.addEventListener('keyup', u);
    return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, []);
  const diveAt = useStore((s) => s.dive);
  if (import.meta.env.DEV) (window as unknown as { __cam: THREE.Camera }).__cam = camera;
  const diving = useRef(-1);
  useEffect(() => { if (diveAt) diving.current = 0; }, [diveAt]);
  useFrame((_, dt) => {
    // FPV dive: the camera falls from high above, swings round and settles on the stage with a small overshoot
    if (diving.current >= 0) {
      diving.current += Math.min(dt, 0.05);
      const p = Math.min(1, diving.current / 1.7);
      const e = 1 - Math.pow(1 - p, 3);
      const pol = THREE.MathUtils.lerp(0.12, POLAR, e);
      const az = AZ0 + (1 - e) * 1.4;
      const tgt = controls.current?.target ?? new THREE.Vector3(0, 1, 0);
      if (p < 0.02 && controls.current) controls.current.target.set(0, 1, 0);
      camera.position.set(tgt.x + Math.sin(pol) * Math.sin(az) * DIST, tgt.y + Math.cos(pol) * DIST, tgt.z + Math.sin(pol) * Math.cos(az) * DIST);
      camera.up.set(Math.sin((1 - e) * 0.5) * 0.6, 1, 0).normalize();
      camera.lookAt(tgt);
      const cam = camera as THREE.OrthographicCamera;
      const back = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
      cam.zoom = base.current * (0.3 + 0.7 * back);
      cam.updateProjectionMatrix();
      if (p >= 1) { diving.current = -1; camera.up.set(0, 1, 0); camera.lookAt(tgt); cam.zoom = base.current; cam.updateProjectionMatrix(); controls.current?.update(); }
      return;
    }
    if (interactive) {
      const c = controls.current; if (!c) return;
      const k = keys.current; const sp = dt * 6;
      let dx = 0, dz = 0;
      if (k.has('KeyW') || k.has('ArrowUp')) { dx -= sp; dz -= sp; }
      if (k.has('KeyS') || k.has('ArrowDown')) { dx += sp; dz += sp; }
      if (k.has('KeyA') || k.has('ArrowLeft')) { dx -= sp; dz += sp; }
      if (k.has('KeyD') || k.has('ArrowRight')) { dx += sp; dz -= sp; }
      if (dx || dz) { c.target.x += dx * 0.7; c.target.z += dz * 0.7; camera.position.x += dx * 0.7; camera.position.z += dz * 0.7; }
      c.target.x = THREE.MathUtils.clamp(c.target.x, -5, 5);
      c.target.z = THREE.MathUtils.clamp(c.target.z, -5, 5);
      c.target.y = THREE.MathUtils.clamp(c.target.y, 0, 2);
    }
  });
  // One fixed stage view, like a theatre set: no rotation, a little panning and zooming only
  return (
    <OrbitControls ref={controls} makeDefault target={[0, 1, 0]} enableDamping dampingFactor={0.12} enabled={interactive}
      enableRotate={false} minPolarAngle={POLAR} maxPolarAngle={POLAR} minAzimuthAngle={AZ0} maxAzimuthAngle={AZ0}
      screenSpacePanning zoomSpeed={0.8}
      mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }} touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }} />
  );
}

function Lights({ era, high, dark }: { era: number; high: boolean; dark: boolean }) {
  const L0 = ERA_LIGHT[era];
  const L1 = dark ? { ...L0, hemi: 0.6, amb: 0.18, sunI: 0.8 } : L0;
  // without bloom and shadows the scene reads darker: lift the fill light so walls and floors keep their colour
  const L = high ? L1 : { ...L1, hemi: L1.hemi * 1.2, amb: L1.amb + (dark ? 0.06 : 0.16) };
  return (
    <>
      <hemisphereLight args={[L.sky, L.ground, L.hemi]} />
      <ambientLight intensity={L.amb} />
      <directionalLight position={[-6, 14, 9]} intensity={L.sunI} color={L.sun} castShadow={high}
        shadow-mapSize-width={2048} shadow-mapSize-height={2048} shadow-bias={-0.0005} shadow-normalBias={0.03}
        shadow-camera-left={-10} shadow-camera-right={10} shadow-camera-top={10} shadow-camera-bottom={-10} shadow-camera-near={1} shadow-camera-far={40} />
      <directionalLight position={[10, 6, 12]} intensity={0.35} color={era === 6 ? '#7fdfff' : '#ffd8b0'} />
    </>
  );
}

function StationRings({ era, focus, hovered, interactive }: { era: number; focus: FocusKind; hovered: FocusKind | null; interactive: boolean }) {
  const L = LAYOUTS[era];
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => {
    ref.current?.children.forEach((c) => {
      const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined;
      if (m && 'opacity' in m && c.userData.focus) m.opacity = 0.55 + Math.sin(clock.elapsedTime * 2.5) * 0.25;
    });
  });
  const focusMat = useMemo(() => new THREE.MeshBasicMaterial({ color: '#ffcf5a', transparent: true, opacity: 0.7, toneMapped: false, depthWrite: false }), []);
  if (!interactive) return null;
  return (
    <group ref={ref}>
      {(Object.keys(L.stations) as FocusKind[]).map((k) => {
        const s = L.stations[k];
        const on = k === focus; const hv = k === hovered;
        if (!on && !hv) return null;
        return (
          <mesh key={k} userData={{ focus: on && !hv }} position={[s.pos[0], 0.09, s.pos[1]]} rotation={[-Math.PI / 2, 0, 0]}
            material={on && !hv ? focusMat : mat('#ffffff', { basic: true, opacity: 0.6 })}>
            <ringGeometry args={[0.95, 1.08, 48]} />
          </mesh>
        );
      })}
      {hovered && (
        <Html position={[L.stations[hovered].pos[0], L.stations[hovered].labelY, L.stations[hovered].pos[1]]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
          <div className="world-label station">
            {ERAS[era].focusNames[hovered]}
            <span>{hovered === focus ? 'Текущее занятие рода' : `Нажмите: заняться — ${STAT_NAMES[FOCUS_STAT[hovered]].toLowerCase()}`}</span>
          </div>
        </Html>
      )}
    </group>
  );
}

function Diorama({ interactive }: { interactive: boolean }) {
  const game = useStore((s) => s.game);
  const selectedId = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  const setRelic = useStore((s) => s.setRelic);
  const setFocus = useStore((s) => s.setFocus);
  const showToast = useStore((s) => s.showToast);
  const inPlace = useStore((s) => s.trip?.phase === 'place' && !!s.game?.visit);
  const era = (game?.era ?? 0) + (inPlace ? 100 : 0); // 100+ = the place beyond the house
  const [shown, setShown] = useState(era);
  const place = shown >= 100;
  const roomEra = shown % 100;
  const [leaving, setLeaving] = useState(false);
  const [hovered, setHovered] = useState<FocusKind | null>(null);
  const roomRef = useRef<THREE.Group>(null);
  const t = useRef(0);
  const firstEra = useRef(era);
  const lt = useRef(0);
  const ringRef = useRef<THREE.Mesh>(null);
  const ringT = useRef(9);

  useEffect(() => {
    if (era === shown) return;
    if ((era >= 100) !== (shown >= 100) && era % 100 === shown % 100) { setShown(era); t.current = 99; return; } // house <-> place: swapped under the veil
    setLeaving(true); lt.current = 0; ringT.current = 0;
    const id = setTimeout(() => { setShown(era); setLeaving(false); t.current = 0; ringT.current = 0; }, 1400);
    return () => clearTimeout(id);
  }, [era, shown]);

  useFrame((_, dtRaw) => {
    const dt = Math.min(dtRaw, 0.05);
    const g = roomRef.current; if (!g) return;
    // the diorama spins away into a golden ring, and the next era's home spirals up out of it
    if (leaving) {
      lt.current += dt;
      g.rotation.y += dt * (2 + lt.current * 6);
      const k = THREE.MathUtils.lerp(g.scale.x, 0.2, dt * 2.4);
      g.scale.set(k, k, k);
      g.position.y = THREE.MathUtils.lerp(g.position.y, -5, dt * 1.8);
    } else {
      t.current += dt;
      if (t.current < dt * 1.5 && shown !== firstEra.current) { g.rotation.y = -Math.PI * 1.5; g.scale.setScalar(0.25); g.position.y = -4; }
      const p = Math.min(1, t.current / 1.4);
      if (shown !== firstEra.current && p < 1) {
        const back = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2); // ease-out-back: a little overshoot, then settle
        const out = 1 - Math.pow(1 - p, 3);
        g.rotation.y = -Math.PI * 1.5 * (1 - out);
        g.scale.setScalar(0.25 + 0.75 * back);
        g.position.y = -4 * (1 - out);
      } else { g.rotation.y = 0; g.scale.setScalar(1); g.position.y = 0; }
    }
    const r = ringRef.current;
    if (r) {
      ringT.current += dt;
      const q = ringT.current / 1.3;
      r.visible = q < 1;
      r.scale.setScalar(0.5 + q * 14);
      (r.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.9 * (1 - q));
    }
  });

  const api: StationApi = useMemo(() => ({
    hovered,
    setHovered: (k) => interactive && setHovered(k),
    pick: (k) => {
      if (!interactive || !game || game.phase !== 'play') return;
      if (!unlockedFocus(game)[k]) { showToast(lockHint(k)); return; }
      if (game.focus !== k) { setFocus(k); showToast(`Занятие рода: ${ERAS[game.era].focusNames[k]} — ${STAT_NAMES[FOCUS_STAT[k]]}`); }
      else showToast(`Род уже занят: ${ERAS[game.era].focusNames[k]}`);
    },
  }), [hovered, interactive, game, setFocus, showToast]);

  const chars = game ? Object.values(game.characters).filter((c) => c.status === 'alive') : [];
  useEffect(() => () => { for (const c of chars) releaseSpots(c.id); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <StationCtx.Provider value={api}>
      <group ref={roomRef}>
        {place && <PlaceScene key={shown} era={roomEra} />}
        {!place && <EraRoom key={shown} era={shown} pr={{
          fire: game ? hasFire(game) : true,
          turn: game?.turn ?? 9,
          married: game ? Object.values(game.characters).some((c) => c.spouseId) : true,
          kids: game ? livingBlood(game).length > 1 : true,
          did: game && game.era === 0 && game.phase !== 'setup' ? { craft: !!game.flags.did_craft, lore: !!game.flags.lore, community: !!game.flags.community } : { craft: true, lore: true, community: true },
        }} />}
        {game && !place && <Heirlooms key={'h' + shown} owned={game.heirlooms} onPick={(h) => interactive && setRelic(h)} />}
        {game && !leaving && !place && <InventionShelf key={'i' + shown} items={relics(game).filter((r) => r.kind === 'invention')} onPick={(id) => interactive && setRelic({ kind: 'invention', id })} />}
      </group>
      {leaving && <Sparkles count={260} scale={[12, 8, 12]} position={[0, 3, 0]} size={8} speed={3.5} color="#ffe2a8" />}
      <mesh ref={ringRef} rotation={[-Math.PI / 2, 0, 0]} position={[0, 0.3, 0]} visible={false}>
        <torusGeometry args={[1, 0.06, 8, 96]} />
        <meshBasicMaterial color="#ffd77a" transparent opacity={0} toneMapped={false} depthWrite={false} blending={THREE.AdditiveBlending} />
      </mesh>

      {game && !leaving && (place ? chars.filter((c) => game.visit?.party.includes(c.id)) : chars.slice(0, 18)).map((c) => (
        <CharacterModel key={c.id} c={c} age={ageOf(game, c)} era={roomEra} focus={game.focus} isHead={c.id === game.headId}
          selected={c.id === selectedId} onPick={(id) => interactive && select(id)} />
      ))}
      {game && !place && <StationRings era={shown} focus={game.focus} hovered={hovered} interactive={interactive && !leaving} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.7, 0]} onClick={() => interactive && select(null)} visible={false}><planeGeometry args={[80, 80]} /></mesh>
    </StationCtx.Provider>
  );
}

export function World({ interactive }: { interactive: boolean }) {
  const quality = useStore((s) => s.settings.quality);
  const era = useStore((s) => s.game?.era ?? 0);
  const game = useStore((s) => s.game);
  const high = quality === 'high';
  const [bgEra, setBgEra] = useState(era);
  useEffect(() => { const id = setTimeout(() => setBgEra(era), 900); return () => clearTimeout(id); }, [era]);
  const bg = ERA_LIGHT[bgEra].bg;
  return (
    <div className="world" style={{ background: `radial-gradient(ellipse at 50% 40%, ${bg[0]} 0%, ${bg[1]} 75%)` }}>
      <Canvas orthographic shadows={high ? 'soft' : false} dpr={high ? [1, 2] : 1} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance', preserveDrawingBuffer: true }}
        camera={{ position: [18, 15, 18], zoom: 50, near: 0.1, far: 400 }}
        onPointerMissed={() => interactive && useStore.getState().select(null)}>
        <Suspense fallback={null}>
          <CameraRig interactive={interactive} />
          <Lights era={bgEra} high={high} dark={!!game && game.phase === 'play' && !hasFire(game)} />
          <Diorama interactive={interactive} />
          {high && (
            <EffectComposer multisampling={4}>
              <Bloom intensity={0.6} luminanceThreshold={0.82} luminanceSmoothing={0.2} mipmapBlur />
              <Vignette offset={0.25} darkness={0.55} />
            </EffectComposer>
          )}
        </Suspense>
      </Canvas>
    </div>
  );
}
