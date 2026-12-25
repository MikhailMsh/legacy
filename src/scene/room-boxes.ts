// The furniture of every house as plain boxes, read from the same data the rooms are built from:
// people walk round it, and a test checks that nothing sinks into anything else.
import { Children, createElement, isValidElement, type ReactNode } from 'react';
import SIZES from '../assets/prop-sizes.json';
import { Later, ROOMS, Set3, Totem, TOTEM_AT, type Item, type Progress } from './rooms';
import { B, Window } from './kit';

export interface Box { n: string; x: number; z: number; w: number; d: number; r: number; y0: number; y1: number; solid?: boolean }
const size = SIZES as Record<string, number[]>;
export const propBox = (n: string, h: number, x: number, z: number, r: number, y: number): Box => { const s = size[n], k = h / s[1]; const round = /^rock_3/.test(n) ? 0.8 : 1; return { n, x, z, w: s[0] * k * round, d: s[2] * k * round, r, y0: y, y1: y + h }; };
function walk(node: ReactNode, at: [number, number, number], out: Box[]) {
  Children.forEach(node, (e) => {
    if (!isValidElement(e)) return; const p = e.props as Record<string, any>;
    // the pole and the stones at its foot are one thing to walk round
    if (e.type === Totem) { out.push({ n: 'тотем', x: TOTEM_AT[0], z: TOTEM_AT[1], w: 1.1, d: 1.1, r: 0, y0: 0.06, y1: 2.9 }); return; }
    if (e.type === Set3) { for (const [n, h, x, z, r, y] of p.of as Item[]) out.push(propBox(n, h, at[0] + x, at[2] + z, r ?? 0, at[1] + (y ?? 0))); return; }
    if (e.type === B)  { const [w, h, d] = p.s; if (Math.min(w, d) > 0.09 && Math.max(w, h, d) < 6 && !p.r) out.push({ n: 'кладка', x: at[0] + p.p[0], z: at[2] + p.p[2], w, d, r: 0, y0: at[1] + p.p[1] - h / 2 - 0.06, y1: at[1] + p.p[1] + h / 2 - 0.06, solid: true }); return; }
    if (e.type === Later) { for (const g of (p.of as Item[][]).slice(0, p.pr.grown)) walk(createElement(Set3, { of: g }), at, out); return; }
    if (e.type === Window) { out.push({ n: 'окно', x: p.p[0], z: p.p[2], w: p.w ?? 0.8, d: 0.1, r: p.r ?? 0, y0: p.p[1] - (p.h ?? 1) / 2, y1: p.p[1] + (p.h ?? 1) / 2, solid: true }); return; }
    if (e.type === 'mesh') { const a = (Children.toArray(p.children)[0] as any); const g = a?.props?.args; if (g && p.position) out.push({ n: 'картина', x: p.position[0], z: p.position[2], w: g[0], d: g[2] ?? 0.05, r: 0, y0: p.position[1] - g[1] / 2, y1: p.position[1] + g[1] / 2, solid: true }); return; }
    const q = (p.position ?? [0, 0, 0]) as number[]; walk(p.children, [at[0] + q[0], at[1] + q[1], at[2] + q[2]], out);
  });
}
export const corners = (b: Box) => { const c = Math.cos(b.r), s = Math.sin(b.r); return [[1, 1], [1, -1], [-1, -1], [-1, 1]].map(([i, j]) => { const x = (i * b.w) / 2, z = (j * b.d) / 2; return [b.x + x * c + z * s, b.z - x * s + z * c]; }); };
/** How deep two boxes sit in each other (0 = apart). */
export function depth(a: Box, b: Box): number {
  const h = Math.min(a.y1, b.y1) - Math.max(a.y0, b.y0); if (h < 0.05) return 0;
  const A = corners(a), Q = corners(b); let min = Infinity;
  for (const r of [a.r, a.r + Math.PI / 2, b.r, b.r + Math.PI / 2]) { const ax = [Math.cos(r), -Math.sin(r)]; const f = (P: number[][]) => P.map((c) => c[0] * ax[0] + c[1] * ax[1]); const u = f(A), v = f(Q); const o = Math.min(Math.max(...u), Math.max(...v)) - Math.max(Math.min(...u), Math.min(...v)); if (o <= 0) return 0; min = Math.min(min, o); }
  return Math.min(min, h);
}
export function roomBoxes(era: number, pr: Progress): Box[] { const out: Box[] = []; walk((ROOMS[era] as unknown as (p: { pr: Progress }) => ReactNode)({ pr }), [0, 0, 0], out); return out; }
export const FULL: Progress = { grown: 99, fire: true, turn: 9, married: true, kids: true, did: { craft: true, lore: true, community: true, hearth: true } };
const PASS = /chair|stool|bench|couch|rug|v_mat|bed_floor|^rock_|resource_lumber|^v_nest|v_stump|v_log|landingpad|candle|v_flowers/;
/** The open fires and the garden in the middle of the room: [z, size]. */
const HEART: Record<number, [number, number]> = { 0: [0.4, 1.5], 1: [0.3, 1.5], 2: [0.2, 1.1], 6: [0.4, 1.9] };
const cache = new Map<number, Box[]>();
/** What a person has to walk round. */
export function solids(era: number): Box[] { if (!cache.has(era)) cache.set(era, [...(HEART[era] ? [{ n: 'очаг', x: 0, z: HEART[era][0], w: HEART[era][1], d: HEART[era][1], r: 0, y0: 0, y1: 1 }] : []), ...roomBoxes(era, FULL).filter((b) => !PASS.test(b.n) && b.n !== 'окно' && b.n !== 'картина' && b.y0 < 0.6 && b.y1 > 0.35 && Math.max(b.w, b.d) > 0.35)]); return cache.get(era)!; }
/** How far a point must move to leave a box grown by m; null when it is outside. */
export function pushOut(b: Box, x: number, z: number, m: number): [number, number] | null {
  const c = Math.cos(b.r), s = Math.sin(b.r), dx = x - b.x, dz = z - b.z; const lx = dx * c - dz * s, lz = dx * s + dz * c; const hx = b.w / 2 + m, hz = b.d / 2 + m;
  const ox = hx - Math.abs(lx), oz = hz - Math.abs(lz); if (ox <= 0 || oz <= 0) return null;
  // out through the nearest side, and a little along it, so nobody gets stuck against a table
  const px = ox < oz ? Math.sign(lx || 1) * ox : Math.sign(lx || 1) * 0.3 * oz, pz = ox < oz ? Math.sign(lz || 1) * 0.3 * ox : Math.sign(lz || 1) * oz;
  return [px * c + pz * s, -px * s + pz * c];
}
