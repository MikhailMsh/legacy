// The place beyond the house: a small diorama of its own for each era, with three spots to look at.
import { Html } from '@react-three/drei';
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
  // a ring of real KayKit crags behind the place (CC0 Forest Nature pack), no generated shapes
  const crags = useMemo(() => {
    const names = ['rock_3_q', 'rock_3_r', 'rock_3_m', 'rock_3_p', 'rock_3_k', 'rock_3_g', 'rock_3_j'];
    return Array.from({ length: 11 }, (_, i) => {
      const a = -Math.PI * 1.02 + i * 0.205 + (hash(i, 3) - 0.5) * 0.08;
      const r = 10.5 + hash(i, 9) * 3;
      return { n: names[i % names.length], x: Math.cos(a) * r - 1.5, z: Math.sin(a) * r - 1.5, h: 3.2 + hash(i, 5) * 4.2, rot: hash(i, 2) * 6.28 };
    });
  }, []);
  return (
    <group>
      {/* a clear sunny day, like a postcard */}
      <hemisphereLight args={[moon ? '#c8d4ff' : '#cfe9ff', moon ? '#40404a' : '#6f8f4a', moon ? 0.5 : 0.85]} />
      <directionalLight position={[8, 14, 6]} intensity={moon ? 0.7 : 1.2} color={moon ? '#e8f0ff' : '#fff1d6'} />
      <mesh geometry={land} receiveShadow>
        <meshStandardMaterial vertexColors flatShading roughness={1} />
      </mesh>
      {crags.map((c, i) => <GltfProp key={i} name={c.n} p={[c.x, 0, c.z]} h={c.h} r={[0, c.rot, 0]} />)}
    </group>
  );
}

function Spot({ id, name, p, open, onPick }: { id: string; name: string; p: [number, number]; open: boolean; onPick: (id: string) => void }) {
  return (
    <group position={[p[0], 0, p[1]]}>
      <Html position={[0, 1.4, 0]} center zIndexRange={[4, 0]}>
        <button className={'spot-tag' + (open ? '' : ' done')} onClick={() => open && onPick(id)}>{name}</button>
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
      {place.props.map((x, i) => <GltfProp key={x.n + i} name={x.n} p={x.p} h={x.h} r={[0, x.r ?? 0, 0]} />)}
      {place.spots.map((sp) => (
        <Spot key={sp.id} {...sp} open={!!visit && visit.picks > 0 && !(seen ?? []).includes(sp.id)} onPick={setSpot} />
      ))}
      {era < 6 && <Forest era={era} />}
    </group>
  );
}
