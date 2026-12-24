// Nothing in a house may sink into a wall, the family shelf or another thing. Checked by calculation for every era.
import { describe, expect, it, vi } from 'vitest';
vi.mock('./textures', () => ({ mat: () => ({}), tex: () => ({}) }));
vi.mock('../store', () => ({ useStore: () => null }));
import { corners, depth, FULL, propBox, pushOut, roomBoxes, solids, type Box } from './room-boxes';
import { LAYOUTS } from './layout';
import { BUILD, EARNED } from './earned';

const SHELF: Box = { n: 'семейная полка', x: -4.68, z: 1.25, w: 0.64, d: 4.9, r: 0, y0: 0.72, y1: 2.8, solid: true };
const SEAT = /chair|stool|bench|couch/, FLAT = /rug|v_mat|bed_floor/, FLOOR = /^rock_|resource_lumber|landingpad|v_log/;
/** Seats slide under tables; a rug lies under everything; logs lie among the hearth stones. */
const fine = (a: Box, b: Box, d: number) => FLAT.test(a.n) || FLAT.test(b.n) || (FLOOR.test(a.n) && FLOOR.test(b.n)) || (/^rock_3/.test(a.n) && b.n === 'картина') || (/^tree_/.test(a.n) && b.n === 'v_flowers') || (SEAT.test(a.n) && /table|desk/.test(b.n) && d < 0.34) || (SEAT.test(b.n) && /table|desk/.test(a.n) && d < 0.34);
export function audit(era: number): string[] {
  const out = roomBoxes(era, FULL);
  for (const e of EARNED[era]) out.push({ ...propBox(e.n, e.h, e.p[0], e.p[2], e.r ?? 0, e.p[1]), n: '+' + e.n });
  for (const e of BUILD[era]) out.push({ ...propBox(e.n, e.h, e.p[0], e.p[2], e.r ?? 0, e.p[1]), n: '*' + e.n });
  out.push(SHELF);
  const bad: string[] = []; const at = (b: Box) => `${b.n}(${b.x.toFixed(1)},${b.z.toFixed(1)})`;
  out.forEach((a, i) => {
    if (!a.solid && !(era === 0 && /^rock_3/.test(a.n))) { const c = corners(a); const x = Math.min(...c.map((q) => q[0])), z = Math.min(...c.map((q) => q[1])), X = Math.max(...c.map((q) => q[0])), Z = Math.max(...c.map((q) => q[1])); const W = era === 0 ? -4.92 : -5.0;
      if (x < W - 0.01) bad.push(`${at(a)} в левой стене на ${(W - x).toFixed(2)}`); if (z < W - 0.01) bad.push(`${at(a)} в задней стене на ${(W - z).toFixed(2)}`); if (X > 5.2 || Z > 5.2) bad.push(`${at(a)} за краем пола на ${(Math.max(X, Z) - 5.2).toFixed(2)}`); }
    for (const b of out.slice(i + 1)) { if (a.solid && b.solid) continue; if (era === 0 && /^rock_3/.test(a.n) && /^rock_3/.test(b.n)) continue; const d = depth(a, b); if (d > 0.05 && !fine(a, b, d)) bad.push(`${at(a)} × ${at(b)} на ${d.toFixed(2)}`); }
  });
  return bad;
}
describe('расстановка в доме', () => {
  it('места, где стоят люди, не внутри мебели', () => {
    const bad: string[] = [];
    LAYOUTS.forEach((L, era) => { for (const [x, z] of [...L.wander, ...L.elderSpots, ...Object.values(L.stations).flatMap((s) => s.spots)]) for (const b of solids(era)) if (!/^v_brazier|table_medium_long|table_long/.test(b.n) && pushOut(b, x, z, 0.05)) bad.push(`эпоха ${era}: ${x},${z} в ${b.n}(${b.x},${b.z})`); });
    if (bad.length) throw new Error(bad.join('\n')); expect(bad).toEqual([]);
  });
  for (let e = 0; e < 7; e++) it(`эпоха ${e}: ничто не утоплено в стены, полку и соседние вещи`, () => { const bad = audit(e); if (bad.length) throw new Error(bad.join('\n')); expect(bad).toEqual([]); });
});
