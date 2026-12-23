// The place beyond the house: a small diorama of its own for each era, with three spots to look at.
import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html, Sparkles } from '@react-three/drei';
import * as THREE from 'three';
import { useStore } from '../store';
import { PLACES } from '../game/data/places';
import { Forest, GltfProp } from './kit';
import { useMemo } from 'react';

// ── Low-poly land: faceted ground, mountains with snow caps, puffy clouds ──
function hash(x: number, z: number) { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); }
function LowPolyLand({ era, ground }: { era: number; ground: string }) {
  const moon = era === 6;
  const land = useMemo(() => {
    // a wide faceted meadow: flat in the middle where the place stands, rolling hills further out
    const g = new THREE.PlaneGeometry(70, 70, 34, 34);
    g.rotateX(-Math.PI / 2);
    const pos = g.attributes.position as THREE.BufferAttribute;
    for (let i = 0; i < pos.count; i++) {
      const x = pos.getX(i), z = pos.getZ(i), r = Math.hypot(x, z);
      const jitter = r > 7 ? 1 : 0; // keep the stage flat, jitter the grid outside it so facets look hand-made
      if (jitter) { pos.setX(i, x + (hash(x, z) - 0.5) * 1.2); pos.setZ(i, z + (hash(z, x) - 0.5) * 1.2); }
      const k = THREE.MathUtils.smoothstep(r, 9, 30) * 0.7;
      pos.setY(i, 0.01 + k * (hash(x, z) * 1.6 + Math.sin(x * 0.3) * 0.8 + Math.cos(z * 0.25) * 0.8));
    }
    const ng = g.toNonIndexed(); ng.computeVertexNormals();
    // each facet a slightly different shade, like the reference
    const base = new THREE.Color(ground).multiplyScalar(moon ? 1.1 : 1.45), c = new THREE.Color();
    const col = new Float32Array(ng.attributes.position.count * 3);
    for (let f = 0; f < ng.attributes.position.count; f += 3) {
      const v = 0.86 + hash(f, 7) * 0.22;
      c.copy(base).multiplyScalar(v);
      for (let j = 0; j < 3; j++) col.set([c.r, c.g, c.b], (f + j) * 3);
    }
    ng.setAttribute('color', new THREE.BufferAttribute(col, 3));
    return ng;
  }, [ground, moon]);
  const peaks = useMemo(() => Array.from({ length: 7 }, (_, i) => {
    const a = -Math.PI * 0.95 + i * 0.34 + hash(i, 3) * 0.12; // a range behind the place
    const r = 12 + hash(i, 9) * 3.5;
    return { x: Math.cos(a) * r - 2, z: Math.sin(a) * r - 2, h: 5 + hash(i, 5) * 5, w: 3 + hash(i, 1) * 2.2, rot: hash(i, 2) * 3 };
  }), []);
  const clouds = useMemo(() => Array.from({ length: 5 }, (_, i) => ({ x: -12 + i * 6 + hash(i, 4) * 3, y: 9 + hash(i, 6) * 3, z: -10 + hash(i, 8) * 8, s: 0.8 + hash(i, 2) * 0.6 })), []);
  return (
    <group>
      {/* a clear sunny day, like a postcard */}
      <hemisphereLight args={[moon ? '#c8d4ff' : '#cfe9ff', moon ? '#40404a' : '#6f8f4a', moon ? 0.5 : 0.85]} />
      <directionalLight position={[8, 14, 6]} intensity={moon ? 0.7 : 1.2} color={moon ? '#e8f0ff' : '#fff1d6'} />
      <mesh geometry={land} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={1} />
      </mesh>
      {peaks.map((m, i) => (
        <group key={i} position={[m.x, -0.5, m.z]} rotation={[0, m.rot, 0]}>
          <mesh position={[0, m.h / 2, 0]} castShadow>
            <coneGeometry args={[m.w, m.h, 6, 3]} />
            <meshStandardMaterial color={moon ? '#8a8a92' : '#8a7462'} flatShading roughness={1} />
          </mesh>
          {!moon && <mesh position={[0, m.h * 0.86, 0]}>
            <coneGeometry args={[m.w * 0.29, m.h * 0.29, 6, 1]} />
            <meshStandardMaterial color="#f4f1e8" flatShading roughness={0.9} />
          </mesh>}
        </group>
      ))}
      {!moon && clouds.map((c, i) => <Cloud key={i} {...c} />)}
    </group>
  );
}
function Cloud({ x, y, z, s }: { x: number; y: number; z: number; s: number }) {
  const ref = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (ref.current) ref.current.position.x = x + Math.sin(clock.elapsedTime * 0.05 + z) * 2; });
  return (
    <group ref={ref} position={[x, y, z]} scale={s}>
      {[[0, 0, 0, 1.3], [1.4, -0.2, 0.2, 1], [-1.3, -0.25, -0.1, 0.95], [0.5, 0.6, 0, 0.9]].map(([a, b, c, r], i) => (
        <mesh key={i} position={[a, b, c]}><icosahedronGeometry args={[r, 0]} /><meshStandardMaterial color="#f2f0ea" flatShading roughness={1} /></mesh>
      ))}
    </group>
  );
}

function Spot({ id, name, icon, p, open, onPick }: { id: string; name: string; icon: string; p: [number, number]; open: boolean; onPick: (id: string) => void }) {
  const ring = useRef<THREE.Mesh>(null);
  const [hover, setHover] = useState(false);
  useFrame(({ clock }) => {
    if (!ring.current) return;
    const k = 1 + Math.sin(clock.elapsedTime * 3 + p[0]) * 0.08;
    ring.current.scale.setScalar(open ? k * (hover ? 1.15 : 1) : 0.85);
  });
  return (
    <group position={[p[0], 0.04, p[1]]}>
      <mesh ref={ring} rotation={[-Math.PI / 2, 0, 0]}
        onPointerOver={(e) => { e.stopPropagation(); if (open) { setHover(true); document.body.style.cursor = 'pointer'; } }}
        onPointerOut={() => { setHover(false); document.body.style.cursor = ''; }}
        onClick={(e) => { e.stopPropagation(); if (open) onPick(id); }}>
        <ringGeometry args={[0.55, 0.72, 40]} />
        <meshBasicMaterial color={open ? '#ffd77a' : '#8a8a8a'} transparent opacity={open ? 0.95 : 0.35} toneMapped={false} />
      </mesh>
      {open && <Sparkles count={10} scale={[1, 1.4, 1]} position={[0, 0.7, 0]} size={4} speed={0.6} color="#ffe2a0" />}
      <Html position={[0, 1.3, 0]} center zIndexRange={[4, 0]}>
        <button className={'spot-tag' + (open ? '' : ' done')} onClick={() => open && onPick(id)} onPointerEnter={() => setHover(true)} onPointerLeave={() => setHover(false)}>
          <i>{open ? icon : '✓'}</i>{name}
        </button>
      </Html>
    </group>
  );
}

export function PlaceScene({ era }: { era: number }) {
  const place = PLACES[era];
  const visit = useStore((s) => s.game?.visit);
  const seen = useStore((s) => s.game?.placesSeen?.[era]);
  const setSpot = useStore((s) => s.setSpot);
  if (!place) return null;
  return (
    <group>
      <LowPolyLand era={era} ground={place.ground} />
      {place.water && (
        <mesh rotation={[-Math.PI / 2, 0, 0]} position={[place.water[0], 0.01, place.water[1]]}>
          <planeGeometry args={[place.water[2], place.water[3]]} />
          <meshStandardMaterial color="#3aa0c8" roughness={0.3} flatShading transparent opacity={0.9} />
        </mesh>
      )}
      {place.props.map((x, i) => <GltfProp key={x.n + i} name={x.n} p={x.p} h={x.h} r={[0, x.r ?? 0, 0]} />)}
      {place.spots.map((sp) => (
        <Spot key={sp.id} {...sp} open={!!visit && visit.picks > 0 && !(seen ?? []).includes(sp.id)} onPick={setSpot} />
      ))}
      {era < 6 && <Forest era={era} />}
      {era === 6 && <Sparkles count={160} scale={[30, 14, 30]} position={[0, 8, 0]} size={2} speed={0.05} color="#ffffff" />}
    </group>
  );
}
