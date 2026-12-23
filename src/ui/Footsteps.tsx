// The loading screen: a line of prints walks from left to right, and the sole changes with the age.
import type { ReactNode } from 'react';

const n = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const SOLE = 'M0-49C11-49 17-39 17-26C17-13 11-6 11 6C11 14 13 22 13 32C13 43 8 49 0 49C-8 49-13 43-13 32C-13 20-15 12-17 0C-19-12-19-22-17-32C-14-43-9-49 0-49Z';
const FORE = 'M0-49C11-49 17-39 17-24C17-8 11 6 1 7C-10 8-17-6-18-20C-18-37-11-49 0-49Z';
const bits = (at: [number, number, number][]) => at.map(([x, y, a], i) => <path key={i} d="M-3 2.6L0-3L3 2.6Z" transform={`translate(${x} ${y}) rotate(${a})`} />);
/** Right foot, toes up, about 36 × 98, centred. */
const SOLES: ReactNode[] = [
  // a heavy boot: lugs round the rim, crumbs of tread inside
  <g key="boot">
    <ellipse cx="0" cy="-22" rx="14.5" ry="22.5" fill="none" stroke="currentColor" strokeWidth="9" strokeDasharray="5.6 2.7" />
    {bits([[0, -34, 0], [-4, -27, 40], [4, -25, 200], [0, -18, 90], [-4, -11, 10], [5, -13, 150]])}
    <path d="M-11.5 21C-12 34-8 44 0 44C8 44 12 34 11.5 21" fill="none" stroke="currentColor" strokeWidth="8.5" strokeDasharray="5 2.4" />
    {bits([[-3, 22, 180], [4, 24, 0], [0, 32, 90]])}
  </g>,
  // a smooth sole with a fine zigzag
  <g key="smooth"><path d={SOLE} /><g clipPath="url(#sole)" fill="none" stroke="var(--cut)" strokeWidth="1.1">{n(-46, 46, 4.6).map((y) => <path key={y} d={`M-20 ${y}${'l2.5-2.4l2.5 2.4'.repeat(8)}`} />)}</g></g>,
  // a shoe with a separate heel, woven tread
  <g key="woven"><path d={FORE} /><ellipse cx="0" cy="32" rx="12.5" ry="15" />
    <g clipPath="url(#shoe)" fill="none" stroke="var(--cut)" strokeWidth="1.3">{n(-90, 90, 9).map((k) => <path key={k} d={`M-20 ${k}l40 40M-20 ${k}l40-40`} />)}{n(-45, 45, 9).map((y) => n(-13.5, 13.5, 9).map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r="1.5" />))}</g></g>,
  // a sneaker: solid toe and heel, stripes between them
  <g key="stripes"><path d={SOLE} /><g clipPath="url(#sole)" stroke="var(--cut)" strokeWidth="2.7">{n(-36, 36, 6).map((y) => <path key={y} d={`M-20 ${y}H20`} />)}</g></g>,
];
/** Stone age and settlements, ancient world and middle ages, industry and our days, the future. */
export const soleOf = (era: number) => Math.min(3, Math.floor(era / 2));

const STEPS = Array.from({ length: 9 }, (_, i) => ({ x: 60 + i * 76, y: 75 + Math.sin(i * 0.75) * 8 + (i % 2 ? 23 : -23), a: 90 + Math.cos(i * 0.75) * 5 + (i % 2 ? 5 : -5), right: i % 2 === 1 }));
export function Footsteps({ era }: { era: number }) {
  return (
    <svg className="steps" viewBox="0 0 730 150" aria-hidden>
      <defs><clipPath id="sole"><path d={SOLE} /></clipPath><clipPath id="shoe"><path d={FORE} /><ellipse cx="0" cy="32" rx="12.5" ry="15" /></clipPath></defs>
      {STEPS.map((s, i) => <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.a}) scale(${s.right ? 0.92 : -0.92} .92)`}><g className="foot" style={{ animationDelay: `${i * 0.28}s` }}>{SOLES[soleOf(era)]}</g></g>)}
    </svg>
  );
}
