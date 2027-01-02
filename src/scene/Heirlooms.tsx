// The family shelf on the wall: every relic and invention is a real model in a place of its own, so nothing overlaps.
import { useState } from 'react';
import { Html } from '@react-three/drei';
import { GltfProp } from './kit';
import { SIZE } from './instanced';
import { RELIC_PROP } from './relic-props';

export interface ShelfItem { key: string; id: string; kind: 'heirloom' | 'invention'; name: string; year: number }
const COLS = 6, Z0 = -0.75, STEP = 0.8, ROWS = [2.15, 1.1];
/** Fits a model into its place: no wider than the step, no taller than the gap to the next board. */
const fit = (n: string) => { const s = SIZE[n] ?? [1, 1, 1]; const w = Math.max(s[0], s[2]); return Math.min(0.62, (0.52 / w) * s[1]); };
export const SHELF_PLACES = COLS * ROWS.length;

export function FamilyShelf({ items, onPick }: { items: ShelfItem[]; onPick: (i: ShelfItem) => void }) {
  const [hover, setHover] = useState<string | null>(null);
  // heirlooms always have a place; of the inventions the latest are on show, the rest are in the shelf panel
  const heir = items.filter((i) => i.kind === 'heirloom').slice(-5);
  const inv = items.filter((i) => i.kind === 'invention').slice(-(SHELF_PLACES - heir.length));
  const show = [...heir, ...inv];
  if (!show.length) return null;
  const rows = show.length > COLS ? ROWS : [ROWS[1]];
  return (
    <group>
      {/* the shelf is as long as what stands on it: an empty board on the wall only puzzles */}
      {rows.map((y, row) => [0, 1, 2].filter((k) => k * 2 < (rows.length > 1 && row === 0 ? COLS : show.length - (rows.length > 1 ? COLS : 0))).map((k) => <GltfProp key={y + '-' + k} name="shelf_A_big" p={[-4.76, y - 0.32, Z0 + STEP * (k * 2 + 0.5)]} h={0.32} r={[0, Math.PI / 2, 0]} />))}
      {show.map((it, i) => {
        const row = rows.length > 1 ? Math.floor(i / COLS) : 0; const col = i % COLS;
        const n = RELIC_PROP[it.id] ?? 'chest';
        return (
          <group key={it.key} position={[-4.72, rows[row], Z0 + col * STEP]}
            onPointerOver={(e) => { e.stopPropagation(); setHover(it.key); document.body.style.cursor = 'pointer'; }}
            onPointerOut={() => { setHover(null); document.body.style.cursor = ''; }}
            onClick={(e) => { if (e.delta > 6) return; e.stopPropagation(); onPick(it); }}>
            <GltfProp name={n} p={[0, 0, 0]} h={fit(n)} r={[0, Math.PI / 2 - 0.35, 0]} />
            <mesh visible={false} position={[0, 0.3, 0]}><boxGeometry args={[0.6, 0.7, 0.72]} /></mesh>
            {hover === it.key && <Html position={[0, 0.85, 0]} center zIndexRange={[20, 0]} style={{ pointerEvents: 'none' }}><div className="world-label relic">{it.name}</div></Html>}
          </group>
        );
      })}
    </group>
  );
}
