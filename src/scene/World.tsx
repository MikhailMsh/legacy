import { passingNow } from '../ui/Passing';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { mirrorsAllowed } from './Mirror';
import { QUALITY, sharpness, type Level } from './quality';
import { DeedScene } from './DeedScene';
import { Canvas, useFrame, useThree } from '@react-three/fiber';
import { Html, OrbitControls, PerformanceMonitor } from '@react-three/drei';
import { Ready } from './Ready';
import { Suspense, useEffect, useMemo, useRef, useState } from 'react';
import * as THREE from 'three';
import type { OrbitControls as OrbitImpl } from 'three-stdlib';
import { useStore } from '../store';
import { ERAS, FOCUS_STAT, STAT_NAMES } from '../game/data/core';
import { ageOf, hasFire, livingBlood, lockHint, unlockedFocus } from '../game/engine';
import type { FocusKind } from '../game/types';
import { EraRoom, StationCtx, type StationApi } from './rooms';
import { PlaceScene } from './places';
import { LANDS } from '../game/data/places';
import { LAYOUTS } from './layout';
import { CharacterModel, releaseSpots } from './Character';
import { FamilyShelf } from './Heirlooms';
import { relics } from '../game/engine';
import { mat } from './textures';
import { Release } from './release';

export const ERA_LIGHT = [ // a low warm sun against a cool sky, and little even light, so every form has a lit side and a shaded one; h — how high the sun stands
  { sky: '#a9b8f0', ground: '#5e4634', hemi: 0.68, sun: '#ffd09a', sunI: 2.6, amb: 0.12, h: 9.5, bg: ['#8fb0c4', '#5d7050'] },
  { sky: '#b4bcf0', ground: '#7a5636', hemi: 0.65, sun: '#ffd39a', sunI: 2.7, amb: 0.1, h: 10, bg: ['#c9d6b0', '#86964c'] },
  { sky: '#b0ccff', ground: '#8a6e48', hemi: 0.68, sun: '#ffe2b4', sunI: 3.1, amb: 0.1, h: 12, bg: ['#d8e6ee', '#b8a25e'] },
  { sky: '#a4b8ff', ground: '#6a4630', hemi: 0.68, sun: '#ffd2a0', sunI: 3.1, amb: 0.1, h: 10, bg: ['#b8d2dc', '#6f9046'] },
  { sky: '#b4b8dc', ground: '#6a4e3c', hemi: 0.68, sun: '#ffca92', sunI: 3.0, amb: 0.12, h: 9, bg: ['#c8c6c0', '#8a8474'] },
  { sky: '#b4ccff', ground: '#7a6650', hemi: 0.72, sun: '#ffdcae', sunI: 3.0, amb: 0.12, h: 11, bg: ['#bcd8e8', '#7d9e58'] },
  { sky: '#a8d0ff', ground: '#6e7c98', hemi: 0.72, sun: '#ffe6d0', sunI: 2.6, amb: 0.12, h: 10.5, bg: ['#cfe6f2', '#a4bccb'] },
];

const AZ0 = Math.PI / 4;
const POLAR = 0.98;
const PLACE_POLAR = 1.1; // journeys are seen from lower down, so there is a skyline
const DIST = 30;

function CameraRig({ interactive, place }: { interactive: boolean; place: boolean }) {
  const POLAR_NOW = place ? PLACE_POLAR : POLAR;
  const out = useStore((s) => s.outside); const zk = place ? 0.92 : out ? 0.69 : 1;
  const { camera, size } = useThree();
  const controls = useRef<OrbitImpl>(null);
  const base = useRef(0);
  useEffect(() => {
    const z = Math.min(size.width / 15, size.height / 12.2) * zk;
    const cam = camera as THREE.OrthographicCamera;
    const ratio = base.current > 0 ? cam.zoom / base.current : 1;
    base.current = z;
    cam.zoom = z * (isFinite(ratio) && ratio > 0 ? ratio : 1);
    cam.updateProjectionMatrix();
    if (controls.current) { controls.current.minZoom = z * 0.75; controls.current.maxZoom = z * 3; }
  }, [size, camera, zk]);
  useEffect(() => {
    const y = place ? 2.1 : out ? 1.5 : 1;
    camera.position.set(Math.sin(POLAR_NOW) * Math.sin(AZ0) * DIST, Math.cos(POLAR_NOW) * DIST + y, Math.sin(POLAR_NOW) * Math.cos(AZ0) * DIST);
    controls.current?.target.set(0, y, 0);
    camera.lookAt(0, y, 0);
  }, [camera, POLAR_NOW, place, out]);
  const keys = useRef(new Set<string>());
  useEffect(() => {
    const d = (e: KeyboardEvent) => { if ((e.target as HTMLElement)?.tagName !== 'INPUT') keys.current.add(e.code); };
    const u = (e: KeyboardEvent) => keys.current.delete(e.code);
    window.addEventListener('keydown', d); window.addEventListener('keyup', u);
    return () => { window.removeEventListener('keydown', d); window.removeEventListener('keyup', u); };
  }, []);
  const diveAt = useStore((s) => s.dive);
  const gl = useThree((s) => s.gl);
  if (import.meta.env.DEV) Object.assign(window, { __cam: camera, __gl: gl });
  const diving = useRef(-1);
  useEffect(() => { if (diveAt) diving.current = 0; }, [diveAt]);
  useFrame((_, dt) => {
    // FPV dive: the camera falls from high above, swings round and settles on the stage with a small overshoot
    if (diving.current >= 0) {
      diving.current += Math.min(dt, 0.05);
      const p = Math.min(1, diving.current / 1.7);
      const e = 1 - Math.pow(1 - p, 3);
      const pol = THREE.MathUtils.lerp(0.45, POLAR_NOW, e);
      const az = AZ0 + (1 - e) * 0.9;
      const tgt = controls.current?.target ?? new THREE.Vector3(0, 1, 0);
      if (p < 0.03 && controls.current) controls.current.target.set(0, place ? 2.1 : 1, 0);
      camera.position.set(tgt.x + Math.sin(pol) * Math.sin(az) * DIST, tgt.y + Math.cos(pol) * DIST, tgt.z + Math.sin(pol) * Math.cos(az) * DIST);
      camera.up.set(Math.sin((1 - e) * 0.5) * 0.6, 1, 0).normalize();
      camera.lookAt(tgt);
      const cam = camera as THREE.OrthographicCamera;
      const back = 1 + 2.2 * Math.pow(p - 1, 3) + 1.2 * Math.pow(p - 1, 2);
      cam.zoom = base.current * (0.62 + 0.38 * back);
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
      c.target.y = THREE.MathUtils.clamp(c.target.y, 0, 3);
    }
  });
  // One fixed stage view, like a theatre set: no rotation, a little panning and zooming only
  return (
    <OrbitControls ref={controls} makeDefault enableDamping dampingFactor={0.12} enabled={interactive}
      enableRotate={false} minPolarAngle={POLAR_NOW} maxPolarAngle={POLAR_NOW} minAzimuthAngle={AZ0} maxAzimuthAngle={AZ0}
      screenSpacePanning zoomSpeed={0.8}
      mouseButtons={{ LEFT: THREE.MOUSE.PAN, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.PAN }} touches={{ ONE: THREE.TOUCH.PAN, TWO: THREE.TOUCH.DOLLY_PAN }} />
  );
}

function PlaceLights({ era, land, weather, level }: { era: number; land: number; weather: string; level: Level }) {
  const L = LANDS[era][land]; const dim = weather === 'storm' ? 0.62 : weather === 'fog' ? 0.8 : 1;
  const scene = useThree((s) => s.scene);
  useEffect(() => {
    // haze lies between the stage and the skyline; the camera stands DIST away
    scene.fog = weather === 'fog' ? new THREE.Fog(L.sky[1], DIST - 2, DIST + 21) : new THREE.Fog(L.sky[1], DIST + 1, DIST + 22);
    return () => { scene.fog = null; };
  }, [scene, weather, L]);
  return (
    <>
      <hemisphereLight args={['#ffffff', L.ground, 1.5 * dim]} />
      <ambientLight intensity={0.35 * dim} />
      <directionalLight position={[-3, 14, 12]} intensity={2.3 * dim} color={L.sun} key={level.shadowSize} castShadow={level.shadows} shadow-mapSize-width={level.shadowSize} shadow-mapSize-height={level.shadowSize} shadow-bias={-0.0006} shadow-normalBias={0.04}
        shadow-camera-left={-14} shadow-camera-right={14} shadow-camera-top={14} shadow-camera-bottom={-14} shadow-camera-near={1} shadow-camera-far={45} />
    </>
  );
}
/** The colour of the distance in every age; the page behind the picture has it too. */
const MIST = ['#aab39d', '#bcc39a', '#d6c9a2', '#aebfae', '#aaa69f', '#b4c6cf', '#9fb4c9'];
function Lights({ era, level, dark }: { era: number; level: Level; dark: boolean }) {
  const south = useStore((s) => era < 2 && !!s.game?.flags.south), L0 = south ? { ...ERA_LIGHT[era], sun: '#ffd08a', sunI: 3.1, ground: '#8a6a40', h: 12 } : ERA_LIGHT[era];
  const L1 = dark ? { ...L0, hemi: 0.6, amb: 0.18, sunI: 0.8 } : L0;
  // without bloom and shadows the scene reads darker: lift the fill light so walls and floors keep their colour
  const sun = useRef<THREE.DirectionalLight>(null);
  // while the years go by the sun walks once round the house, slowly and without a single flash
  useFrame(() => {
    const l = sun.current; if (!l) return; const x = passingNow.x; const a = Math.sin(x * Math.PI * 2) * 0.95; const c = Math.cos(a), s = Math.sin(a);
    l.position.set(-6 * c + 9 * s, L0.h - 2.5 * Math.sin(x * Math.PI) ** 2, 6 * s + 9 * c);
  });
  // mist stands in a ring at the edges of the land, so the world has no visible end
  const scene = useThree((s) => s.scene);
  useEffect(() => { const c = new THREE.Color(south ? '#d9c796' : MIST[era]); if (dark) c.multiplyScalar(0.55); const f = new THREE.Fog(c, -14, 25); scene.fog = f; return () => { if (scene.fog === f) scene.fog = null; }; }, [scene, era, dark, south]);
  const L = level.shadows ? L1 : { ...L1, hemi: L1.hemi * 1.25, amb: L1.amb + (dark ? 0.06 : 0.3), sunI: L1.sunI * 0.85 };
  // a soft studio stands round the world unseen: metal, glass and polish have something to reflect
  const gl = useThree((s) => s.gl), shine = level.shadows;
  useEffect(() => { if (!shine) return; const gen = new THREE.PMREMGenerator(gl), room = new RoomEnvironment(), rt = gen.fromScene(room, 0.04); scene.environment = rt.texture; scene.environmentIntensity = dark ? 0.08 : 0.22; gen.dispose(); room.dispose(); return () => { scene.environment = null; rt.dispose(); }; }, [gl, scene, shine, dark]);
  return (
    <>
      <hemisphereLight args={[L.sky, L.ground, L.hemi]} />
      <ambientLight intensity={L.amb} />
      <directionalLight key={level.shadowSize} ref={sun} position={[-12, L0.h * 2, 18]} intensity={L.sunI} color={L.sun} castShadow={level.shadows}
        shadow-mapSize-width={level.shadowSize} shadow-mapSize-height={level.shadowSize} shadow-bias={-0.0005} shadow-normalBias={0.03}
        shadow-camera-left={-level.shadowReach} shadow-camera-right={level.shadowReach} shadow-camera-top={level.shadowReach} shadow-camera-bottom={-level.shadowReach} shadow-camera-near={1} shadow-camera-far={80} />
      <directionalLight position={[10, 6, 12]} intensity={0.35} color={era === 6 ? '#7fdfff' : '#ffd8b0'} />
    </>
  );
}

/** The name of the place under the pointer; the chosen work itself is shown in the action bar. */
function StationLabel({ era, focus, hovered }: { era: number; focus: FocusKind; hovered: FocusKind | null }) {
  if (!hovered) return null;
  const s = LAYOUTS[era].stations[hovered];
  return (
    <Html position={[s.pos[0], s.labelY, s.pos[1]]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
      <div className="world-label station">{ERAS[era].focusNames[hovered]}<span>{hovered === focus ? 'Род занят этим' : `Нажмите: ${STAT_NAMES[FOCUS_STAT[hovered]].toLowerCase()}`}</span></div>
    </Html>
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
  const hadGame = useRef(!!game);
  const lt = useRef(0);

  useEffect(() => {
    if (era === shown) { hadGame.current = !!game; return; }
    if (!hadGame.current && game) { hadGame.current = true; firstEra.current = era; setShown(era); return; } // a loaded save opens at once in its own era
    if ((era >= 100) !== (shown >= 100) && era % 100 === shown % 100) { setShown(era); t.current = 99; return; } // house <-> place: swapped under the veil
    setLeaving(true); lt.current = 0;
    const id = setTimeout(() => { setShown(era); setLeaving(false); t.current = 0; }, 1400);
    return () => clearTimeout(id);
  }, [era, shown, game]);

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

  const out = useStore((s) => s.outside);
  const shelfItems = useMemo(() => (game ? relics(game) : []), [game]);
  const chars = game ? Object.values(game.characters).filter((c) => c.status === 'alive') : [];
  useEffect(() => () => { for (const c of chars) releaseSpots(c.id); }, [shown]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <StationCtx.Provider value={api}>
      <group ref={roomRef}>
        {place && <PlaceScene key={shown} />}
        {!place && <EraRoom key={shown} era={shown} out={out} pr={{
          fire: game ? hasFire(game) : true,
          grown: game ? (game.inventions ?? []).filter((x) => x.era === game.era).length + (game.house?.[game.era] ?? 0) + Math.floor(game.turnsInEra / 4) : 99,
          turn: game?.turn ?? 9,
          married: game ? Object.values(game.characters).some((c) => c.spouseId) : true,
          kids: game ? livingBlood(game).length > 1 : true,
          did: game && game.era === 0 && game.phase !== 'setup' ? { craft: !!game.flags.did_craft, lore: !!game.flags.lore, community: !!game.flags.community } : { craft: true, lore: true, community: true },
        }} />}
        {game && !place && !out && <FamilyShelf key={'h' + shown} items={shelfItems} onPick={(it) => interactive && setRelic({ kind: it.kind, id: it.id })} />}
      </group>
      {game && !leaving && !place && !out && chars.slice(0, 18).map((c) => (
        <CharacterModel key={c.id} c={c} age={ageOf(game, c)} era={roomEra} focus={game.focus} isHead={c.id === game.headId}
          selected={c.id === selectedId} onPick={(id) => interactive && select(id)} />
      ))}
      {game && !place && !leaving && !out && <DeedScene />}
      {game && !place && interactive && !leaving && !out && <StationLabel era={shown} focus={game.focus} hovered={hovered} />}
      <mesh rotation={[-Math.PI / 2, 0, 0]} position={[0, -2.7, 0]} onClick={() => interactive && select(null)} visible={false}><planeGeometry args={[80, 80]} /></mesh>
    </StationCtx.Provider>
  );
}

/** Shadows are redrawn on every third frame: the eye does not see the difference, the graphics card does. */
function CalmShadows() {
  const n = useRef(0);
  useFrame(({ gl }) => { gl.shadowMap.autoUpdate = false; if (n.current++ % 3 === 0) gl.shadowMap.needsUpdate = true; });
  return null;
}

export function World({ interactive }: { interactive: boolean }) {
  const quality = useStore((s) => s.settings.quality);
  const era = useStore((s) => s.game?.era ?? 0);
  const game = useStore((s) => s.game);
  const level = QUALITY[quality];
  const [bgEra, setBgEra] = useState(era);
  useEffect(() => { const id = setTimeout(() => setBgEra(era), 900); return () => clearTimeout(id); }, [era]);
  const visit = useStore((s) => (s.trip?.phase === 'place' ? s.game?.visit : undefined));
  // as sharp as the level and the screen allow; a slow machine first loses the refresh rate of shadows, and only then a little sharpness, never below 1.25
  const native = sharpness(quality, window.devicePixelRatio);
  // what the monitor has taken away is kept apart from the level, so changing the level starts clean
  const [lost, setLost] = useState(0);
  useEffect(() => setLost(0), [quality]);
  const floor = Math.min(native, 1.25), dpr = Math.max(floor, native - lost);
  const land = visit ? LANDS[visit.era][visit.land] : undefined;
  const sky = land ? `linear-gradient(${land.sky[0]} 0%, ${land.sky[1]} 34%, ${land.ground} 60%)` : MIST[bgEra];
  return (
    <div className={'world' + (visit ? ' outdoors weather-' + visit.weather : '')} style={{ background: sky }}>
      <Canvas orthographic shadows={level.shadows ? 'soft' : false} dpr={dpr} flat onCreated={({ gl }) => { gl.toneMapping = THREE.NeutralToneMapping; }} gl={{ antialias: true, alpha: true, powerPreference: 'high-performance' }}
        camera={{ position: [18, 15, 18], zoom: 50, near: 0.1, far: 400 }}
        onPointerMissed={() => interactive && useStore.getState().closeAll()}>
        <PerformanceMonitor onDecline={() => setLost((l) => { if (native - l <= floor) mirrorsAllowed.yes = false; return Math.min(native - floor, l + 0.25); })} onIncline={() => setLost((l) => Math.max(0, l - 0.25))}
          flipflops={3} onFallback={() => setLost(Math.max(0, native - 1.5))} />
        <CalmShadows />
        <Release />
        <Suspense fallback={null}>
          <CameraRig interactive={interactive} place={!!visit} />
          {visit ? <PlaceLights era={visit.era} land={visit.land} weather={visit.weather} level={level} /> : <Lights era={bgEra} level={level} dark={!!game && game.phase === 'play' && !hasFire(game)} />}
          <Diorama interactive={interactive} />
          <Ready />
        </Suspense>
      </Canvas>
      <div className="weather" />
      <div className="vignette" />
      {level.grain && <div className="grain" />}
    </div>
  );
}
