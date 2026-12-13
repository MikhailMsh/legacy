import { useRef, useState } from 'react';
import { useFrame } from '@react-three/fiber';
import { Html } from '@react-three/drei';
import * as THREE from 'three';
import type { HeirloomId, HeirloomOwned } from '../game/types';
import { HEIRLOOMS } from '../game/data/core';
import { RELIC_SPOTS } from './layout';
import { B, Cyl, GltfProp, Sph, latheGeo, P } from './kit';
import { mat } from './textures';

const gold = () => mat('#d6a44a', { metal: 0.8, rough: 0.3, emissive: '#3a2400', ei: 0.3 });

function Model({ id }: { id: HeirloomId }) {
  const spin = useRef<THREE.Group>(null);
  useFrame(({ clock }) => { if (spin.current) spin.current.rotation.y = clock.elapsedTime * 0.8; });
  switch (id) {
    case 'spear': return (
      <group rotation={[0.18, 0, 0.14]}>
        <Cyl p={[0, 1.0, 0]} r={0.03} h={2.0} c="#6b4a30" />
        <mesh position={[0, 2.12, 0]} castShadow material={mat('#4a4a52', { flat: true, rough: 0.4 })}><coneGeometry args={[0.07, 0.3, 4]} /></mesh>
        <Cyl p={[0, 1.92, 0]} r={0.045} h={0.12} c="#8a6a3a" />
      </group>
    );
    case 'fang': return (
      <group>
        <mesh position={[0, 0.14, 0]} rotation={[0, 0, 0.3]} castShadow material={mat('#efe6cf', { rough: 0.5 })}><coneGeometry args={[0.05, 0.26, 8]} /></mesh>
        <mesh position={[0, 0.06, 0]} rotation={[Math.PI / 2, 0, 0]} material={mat('#6b4a30')}><torusGeometry args={[0.12, 0.012, 6, 16]} /></mesh>
      </group>
    );
    case 'painting': return (
      <group>
        <B p={[0, 0, 0]} s={[1.3, 1.0, 0.12]} m={mat('#ffffff', { map: 'caveart' })} />
        <B p={[0, 0, -0.04]} s={[1.42, 1.12, 0.06]} c="#4a3a30" />
      </group>
    );
    case 'idol': return (
      <group>
        <mesh position={[0, 0.17, 0]} castShadow geometry={latheGeo('idol', [[0, 0], [0.09, 0.02], [0.12, 0.1], [0.08, 0.18], [0.1, 0.24], [0.05, 0.3], [0.06, 0.36], [0, 0.4]], 14)} material={mat('#b0703c', { rough: 0.8 })} />
      </group>
    );
    case 'sword': return (
      <group rotation={[0, 0, Math.PI / 2]}>
        <B p={[0, 0.35, 0]} s={[0.08, 0.9, 0.02]} m={mat('#5f8a6e', { metal: 0.7, rough: 0.35 })} />
        <B p={[0, -0.13, 0]} s={[0.28, 0.05, 0.05]} m={gold()} />
        <Cyl p={[0, -0.27, 0]} r={0.025} h={0.22} c="#4a2c18" />
        <Sph p={[0, -0.4, 0]} r={0.04} m={gold()} />
      </group>
    );
    case 'scroll': return (
      <group position={[0, 0.06, 0]}>
        <Cyl p={[0, 0, 0]} r={0.06} h={0.42} c="#e8d8b0" rot={[Math.PI / 2, 0, 0]} />
        {[-0.22, 0.22].map((z) => <Cyl key={z} p={[0, 0, z]} r={0.025} h={0.06} c="#6b4226" rot={[Math.PI / 2, 0, 0]} />)}
        <Cyl p={[0, 0, 0]} r={0.062} h={0.04} c="#9b2224" rot={[Math.PI / 2, 0, 0]} />
      </group>
    );
    case 'banner': return (
      <group>
        <Cyl p={[0, 0.75, 0.05]} r={0.03} h={1.1} c="#5e3b22" rot={[0, 0, Math.PI / 2]} />
        <mesh position={[0, 0, 0.06]} castShadow material={mat('#9b2224', { map: 'fabric', side: THREE.DoubleSide })}><planeGeometry args={[0.9, 1.4]} /></mesh>
        <mesh position={[0, 0.1, 0.07]} material={gold()}><circleGeometry args={[0.22, 6]} /></mesh>
        <mesh position={[0, -0.72, 0.06]} rotation={[0, 0, Math.PI / 4]} material={mat('#9b2224', { side: THREE.DoubleSide })}><planeGeometry args={[0.45, 0.45]} /></mesh>
      </group>
    );
    case 'chalice': return (
      <mesh position={[0, 0, 0]} castShadow geometry={latheGeo('chal', [[0, 0], [0.1, 0], [0.1, 0.02], [0.02, 0.05], [0.02, 0.15], [0.1, 0.2], [0.11, 0.32], [0.1, 0.32], [0, 0.22]], 18)} material={mat('#d8dde2', { metal: 0.9, rough: 0.2 })} />
    );
    case 'watch': return (
      <group position={[0, 0.13, 0]} rotation={[0, Math.PI / 2, 0]}>
        <Cyl p={[0, 0, 0]} r={0.12} h={0.04} m={gold()} rot={[Math.PI / 2, 0, 0]} />
        <mesh position={[0, 0, 0.022]} material={mat('#f6efdc')}><circleGeometry args={[0.1, 20]} /></mesh>
        <mesh position={[0, 0.16, 0]} rotation={[0, 0, 0]} material={gold()}><torusGeometry args={[0.035, 0.012, 6, 12]} /></mesh>
        <B p={[0, 0.03, 0.024]} s={[0.01, 0.07, 0.004]} c="#111" />
      </group>
    );
    case 'photo': return (
      <group rotation={[0, Math.PI / 2, 0]} position={[0, 0.2, 0]}>
        <B p={[0, 0, 0]} s={[0.36, 0.42, 0.03]} c="#3e2416" />
        <B p={[0, 0, 0.017]} s={[0.28, 0.34, 0.005]} m={mat('#b8a07a')} cast={false} />
        {[-0.07, 0, 0.07].map((x, i) => <Sph key={x} p={[x, i === 1 ? 0.06 : 0.03, 0.022]} r={0.025} c="#5a4a3a" />)}
        <B p={[0, -0.21, -0.08]} s={[0.04, 0.04, 0.16]} c="#3e2416" r={[0.4, 0, 0]} />
      </group>
    );
    case 'guitar': return (
      <group rotation={[0.05, Math.PI / 2, 0.22]}>
        <mesh position={[0, 0.32, 0]} scale={[1, 1.25, 0.35]} castShadow material={mat('#b8642a', { rough: 0.4 })}><sphereGeometry args={[0.26, 20, 14]} /></mesh>
        <mesh position={[0, 0.66, 0]} scale={[0.85, 1, 0.35]} castShadow material={mat('#b8642a', { rough: 0.4 })}><sphereGeometry args={[0.2, 20, 14]} /></mesh>
        <mesh position={[0, 0.45, 0.09]} material={mat('#1a1a1a')}><circleGeometry args={[0.07, 16]} /></mesh>
        <B p={[0, 1.1, 0]} s={[0.07, 0.7, 0.04]} c="#4a2c18" />
        <B p={[0, 1.5, 0]} s={[0.1, 0.16, 0.04]} c="#3a2010" />
      </group>
    );
    case 'crystal': return (
      <group ref={spin} position={[0, 0.25, 0]}>
        <mesh material={mat('#9fefff', { emissive: '#4fd6e8', ei: 1.4, opacity: 0.85, rough: 0.1 })} castShadow><octahedronGeometry args={[0.16, 0]} /></mesh>
        <pointLight color="#5fe0ff" intensity={0.8} distance={2.5} />
      </group>
    );
  }
}

export function Heirlooms({ owned, onPick }: { owned: HeirloomOwned[]; onPick: (h: HeirloomOwned) => void }) {
  const [hover, setHover] = useState<HeirloomId | null>(null);
  return (
    <group>
      {owned.map((h, i) => {
        const spot = RELIC_SPOTS[h.id];
        return (
          <group key={h.id} position={spot.p} rotation={spot.r}
            onPointerOver={(e) => { e.stopPropagation(); setHover(h.id); document.body.style.cursor = 'pointer'; }}
            onPointerOut={() => { setHover(null); document.body.style.cursor = ''; }}
            onClick={(e) => { e.stopPropagation(); onPick(h); }}>
            <P d={i * 2 + 10}><Model id={h.id} /></P>
            {hover === h.id && (
              <Html position={[0, h.id === 'spear' ? 2.4 : 0.7, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
                <div className="world-label relic">{HEIRLOOMS[h.id].name}</div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}


// ───────── Invention relics on the wall shelf: one framed token per invention, never hidden ─────────
const tokCache = new Map<string, THREE.CanvasTexture>();
function tokenTexture(icon: string) {
  let t = tokCache.get(icon);
  if (t) return t;
  const c = document.createElement('canvas'); c.width = c.height = 128;
  const g = c.getContext('2d')!;
  const grd = g.createRadialGradient(64, 56, 10, 64, 64, 64);
  grd.addColorStop(0, '#f6e7c4'); grd.addColorStop(1, '#c9a464');
  g.fillStyle = grd; g.beginPath(); g.roundRect(4, 4, 120, 120, 18); g.fill();
  g.lineWidth = 6; g.strokeStyle = '#7a5226'; g.stroke();
  g.font = '76px "Apple Color Emoji","Segoe UI Emoji","Noto Color Emoji",sans-serif';
  g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(icon, 64, 70);
  t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  tokCache.set(icon, t);
  return t;
}

const INV_MODEL: Record<string, string> = { knife: 'knife', compass: 'compass_base', glasses: 'magnifying_glass', chronicle: 'journal_closed', writing: 'map_rolled', bronze: 'anvil', lever: 'mallet', steam: 'wrench_A', telegraph: 'handdrill', irrigation: 'bucket_metal', farming: 'shovel' };

export function InventionShelf({ items, onPick }: { items: { id: string; icon: string; name: string }[]; onPick: (id: string) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  // two shelf boards hold every invention in the game (16 each); heirloom models stand in front of them
  const z0 = -0.45, z1 = 3.4, perRow = 16;
  const step = (z1 - z0) / (perRow - 1);
  const ys = [0.95, 1.85];
  return (
    <group>
      {items.map((it, i) => {
        const row = Math.min(Math.floor(i / perRow), 1);
        const col = row === 1 ? i - perRow : i;
        const z = z0 + Math.min(col, perRow - 1) * step;
        const y = ys[row] + 0.15 + (col >= perRow ? 0.26 : 0);
        return (
          <group key={it.id} position={[-4.66, y, z]} rotation={[0, Math.PI / 2, 0]} scale={1.25}
            onPointerOver={(e) => { e.stopPropagation(); setHover(it.id); document.body.style.cursor = 'pointer'; }}
            onPointerOut={() => { setHover(null); document.body.style.cursor = ''; }}
            onClick={(e) => { e.stopPropagation(); onPick(it.id); }}>
            <group>
              {INV_MODEL[it.id] ? <GltfProp name={INV_MODEL[it.id]} p={[0, -0.14, 0]} h={0.26} r={[0, 0.4, 0]} /> : <>
              <mesh castShadow><boxGeometry args={[0.23, 0.23, 0.03]} /><meshStandardMaterial color="#6b4423" /></mesh>
              <mesh position={[0, 0, 0.017]}><planeGeometry args={[0.21, 0.21]} /><meshStandardMaterial map={tokenTexture(it.icon)} roughness={0.6} /></mesh>
              <B p={[0, -0.13, -0.05]} s={[0.1, 0.03, 0.08]} c="#4a2c18" />
              </>}
            </group>
            {hover === it.id && (
              <Html position={[0, 0.4, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}>
                <div className="world-label relic">{it.name}</div>
              </Html>
            )}
          </group>
        );
      })}
    </group>
  );
}
