// The loading screen: a line of prints walks from left to right, and the sole changes with the age.
import type { ReactNode } from 'react';

const n = (from: number, to: number, step: number) => Array.from({ length: Math.floor((to - from) / step) + 1 }, (_, i) => from + i * step);
const SOLE = 'M0-49C11-49 17-39 17-26C17-13 11-6 11 6C11 14 13 22 13 32C13 43 8 49 0 49C-8 49-13 43-13 32C-13 20-15 12-17 0C-19-12-19-22-17-32C-14-43-9-49 0-49Z';
const FORE = 'M0-49C11-49 17-39 17-24C17-8 11 6 1 7C-10 8-17-6-18-20C-18-37-11-49 0-49Z';
const BARE = 'M-1-26C8-28 15-20 15-10C15 0 9 6 9 16C9 24 12 28 11 37C10 46 4 49-1 49C-8 49-12 44-12 36C-12 26-10 20-12 8C-14-4-16-23-1-26Z';
const MOCCASIN = 'M1-48C12-46 16-34 15-20C14-6 10 4 11 16C12 28 12 48-1 48C-13 48-13 32-12 20C-11 6-16-4-16-20C-16-36-9-50 1-48Z';
const POULAINE = 'M5-58C9-46 15-36 15-22C15-8 9 2 9 14C9 26 12 47 0 47C-12 47-12 28-11 14C-10 0-16-10-15-24C-14-38-3-46 5-58Z';
const nails = (at: [number, number][]) => at.map(([x, y]) => <circle key={`${x},${y}`} cx={x} cy={y} r="2.5" fill="var(--cut)" stroke="none" />);
/** Right foot, toes up, about 36 × 98, centred. One for every age. */
const SOLES: ReactNode[] = [
  // bare foot: heel, arch and five toes
  <g key="bare"><path d={BARE} /><ellipse cx="-10" cy="-37" rx="6.4" ry="8" /><ellipse cx="1" cy="-39" rx="4.2" ry="5.6" /><ellipse cx="8.4" cy="-35.5" rx="3.6" ry="4.8" /><ellipse cx="14" cy="-30" rx="3.2" ry="4.2" /><ellipse cx="17.6" cy="-22.5" rx="2.7" ry="3.6" /></g>,
  // soft hide shoe, stitched along the edge
  <g key="hide"><path d={MOCCASIN} /><path d={MOCCASIN} transform="scale(.74 .84)" fill="none" stroke="var(--cut)" strokeWidth="2" strokeDasharray="3.4 4.6" strokeLinecap="round" /></g>,
  // a sandal studded with nails
  <g key="sandal"><path d={SOLE} />{nails([[-8, -36], [0, -40], [8, -36], [-11, -24], [0, -26], [11, -24], [-8, -12], [7, -12], [-3, 0], [4, 8], [-6, 22], [6, 22], [-6, 34], [6, 34], [0, 41]])}</g>,
  // a pointed shoe of the middle ages, sewn along the middle
  <g key="pointed"><path d={POULAINE} /><path d="M2-44C2-20-2 0-1 40" fill="none" stroke="var(--cut)" strokeWidth="1.8" strokeDasharray="4 4" /><path d="M-10 24H9" stroke="var(--cut)" strokeWidth="1.6" /></g>,
  // a leather shoe with a separate heel, woven tread
  <g key="woven"><path d={FORE} /><ellipse cx="0" cy="32" rx="12.5" ry="15" />
    <g clipPath="url(#shoe)" fill="none" stroke="var(--cut)" strokeWidth="1.3">{n(-90, 90, 9).map((k) => <path key={k} d={`M-20 ${k}l40 40M-20 ${k}l40-40`} />)}{n(-45, 45, 9).map((y) => n(-13.5, 13.5, 9).map((x) => <circle key={`${x},${y}`} cx={x} cy={y} r="1.5" />))}</g></g>,
  // a sneaker: a circle under the toes, zigzag, stripes on the heel
  <g key="sneaker"><path d={SOLE} /><g clipPath="url(#sole)" fill="none" stroke="var(--cut)" strokeWidth="2.2"><circle cx="0" cy="-28" r="4" /><circle cx="0" cy="-28" r="9" />{n(-12, 18, 6).map((y) => <path key={y} d={`M-20 ${y}${'l5-4l5 4'.repeat(4)}`} />)}{n(26, 46, 5).map((y) => <path key={y} d={`M-20 ${y}H20`} />)}</g></g>,
  // a space boot: broad plates across a wide sole
  <g key="moon">{n(-46, 42, 11).map((y, i) => { const w = [11, 17, 18, 17, 15, 15, 16, 15, 11][i] ?? 12; return <rect key={y} x={-w} y={y} width={w * 2} height="7.6" rx="3" />; })}</g>,
];
/** A sole for every age. */
export const soleOf = (era: number) => Math.max(0, Math.min(6, era));

const STEPS = Array.from({ length: 9 }, (_, i) => ({ x: 60 + i * 76, y: 75 + Math.sin(i * 0.75) * 8 + (i % 2 ? 23 : -23), a: 90 + Math.cos(i * 0.75) * 5 + (i % 2 ? 5 : -5), right: i % 2 === 1 }));
export function Footsteps({ era }: { era: number }) {
  return (
    <svg className="steps" viewBox="0 0 730 150" aria-hidden>
      <defs><clipPath id="sole"><path d={SOLE} /></clipPath><clipPath id="shoe"><path d={FORE} /><ellipse cx="0" cy="32" rx="12.5" ry="15" /></clipPath></defs>
      {STEPS.map((s, i) => <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.a}) scale(${s.right ? 0.92 : -0.92} .92)`}><g className="foot" style={{ animationDelay: `${i * 0.28}s` }}>{SOLES[soleOf(era)]}</g></g>)}
    </svg>
  );
}
