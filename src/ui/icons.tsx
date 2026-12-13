import type { Character, FocusKind, StatKey } from '../game/types';
import { HAIR, SKIN, faceFor } from '../scene/Character';
import { PAINTED } from '../scene/textures';

const sw = { fill: 'none', stroke: 'currentColor', strokeWidth: 1.8, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

export function StatIcon({ k, size = 22 }: { k: StatKey; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {k === 'wealth' && <g {...sw}><path d="M8 5h8l-1.5 3c3 1.5 5 4.5 5 7.5 0 3-2.5 4.5-7.5 4.5S4.5 18.5 4.5 15.5c0-3 2-6 5-7.5z" /><path d="M12 11v6M10 12.5c0-1 4-1 4 0s-4 1-4 2.5 4 1.5 4 0" /></g>}
      {k === 'knowledge' && <g {...sw}><path d="M4 5.5c3-1 6-1 8 1 2-2 5-2 8-1v13c-3-1-6-1-8 1-2-2-5-2-8-1z" /><path d="M12 6.5v13" /></g>}
      {k === 'honor' && <g {...sw}><path d="M12 3l2.6 5.3 5.9.9-4.3 4.1 1 5.8L12 16.4l-5.2 2.7 1-5.8L3.5 9.2l5.9-.9z" /></g>}
      {k === 'unity' && <g {...sw}><path d="M12 20s-7-4.4-7-10a4 4 0 0 1 7-2.6A4 4 0 0 1 19 10c0 5.6-7 10-7 10z" /></g>}
    </svg>
  );
}

export function FocusIcon({ k, size = 22 }: { k: FocusKind; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      {k === 'hearth' && <g {...sw}><path d="M12 3c2 3 5 5 5 9a5 5 0 0 1-10 0c0-2 1-3.5 2-5 .5 1.5 1.5 2.5 2.5 2.5C11 7.5 11 5 12 3z" /><path d="M5 21h14" /></g>}
      {k === 'craft' && <g {...sw}><path d="M14 4l6 6-3 3-6-6z" /><path d="M11 7L4 14l6 6 7-7" /><path d="M7 17l-3 3" /></g>}
      {k === 'lore' && <g {...sw}><path d="M6 3h10l3 3v15H6z" /><path d="M9 9h7M9 13h7M9 17h4" /></g>}
      {k === 'community' && <g {...sw}><circle cx="8" cy="8" r="3" /><circle cx="16" cy="8" r="3" /><path d="M3 20c0-3 2.5-5 5-5s5 2 5 5M11 20c0-3 2.5-5 5-5s5 2 5 5" /></g>}
    </svg>
  );
}

export function Icon({ name, size = 20 }: { name: 'tree' | 'scroll' | 'menu' | 'close' | 'crown' | 'save' | 'sound' | 'next' | 'dice' | 'relic'; size?: number }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" aria-hidden>
      <g {...sw}>
        {name === 'tree' && <><circle cx="12" cy="5" r="2.2" /><circle cx="6" cy="18" r="2.2" /><circle cx="18" cy="18" r="2.2" /><path d="M12 7.5v4M6 15.5v-4h12v4" /></>}
        {name === 'scroll' && <><path d="M7 4h11a2 2 0 0 1 0 4H7" /><path d="M7 4a2 2 0 0 0 0 4v10a2 2 0 0 0 2 2h9V8" /><path d="M10 12h5M10 15h5" /></>}
        {name === 'menu' && <><path d="M4 7h16M4 12h16M4 17h16" /></>}
        {name === 'close' && <><path d="M6 6l12 12M18 6L6 18" /></>}
        {name === 'crown' && <><path d="M4 17l-1-9 5 4 4-6 4 6 5-4-1 9z" /><path d="M4 20h16" /></>}
        {name === 'save' && <><path d="M5 4h11l3 3v13H5z" /><path d="M8 4v5h7V4M8 20v-6h8v6" /></>}
        {name === 'sound' && <><path d="M4 9v6h4l5 4V5L8 9z" /><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" /></>}
        {name === 'next' && <><path d="M5 5l7 7-7 7M12 5l7 7-7 7" /></>}
        {name === 'dice' && <><rect x="4" y="4" width="16" height="16" rx="3" /><circle cx="9" cy="9" r="1" /><circle cx="15" cy="15" r="1" /><circle cx="15" cy="9" r="1" /><circle cx="9" cy="15" r="1" /></>}
        {name === 'relic' && <><path d="M12 3l7 6-7 12L5 9z" /><path d="M5 9h14M12 3l-3 6 3 12 3-12z" /></>}
      </g>
    </svg>
  );
}

const ERA_CLOTH = ['#8a6440', '#c9b08a', '#efe8da', '#5a3c26', '#2f2f3a', '#4a8ad8', '#e8eef2'];

/** Tiny painted portrait generated from the character's look. */
export function Portrait({ c, age, era, size = 44, dead = false }: { c: Character; age: number; era: number; size?: number; dead?: boolean }) {
  const skin = SKIN[c.look.skin % SKIN.length];
  const hair = age >= 68 ? '#e8e6e0' : age >= 55 ? '#b8b2a8' : HAIR[c.look.hair % HAIR.length];
  const child = age < 14;
  const long = c.sex === 'f';
  const cloth = ERA_CLOTH[era] ?? '#5a3c26';
  const hr = child ? 15 : 13;
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ filter: dead ? 'grayscale(1) brightness(0.7)' : undefined }} aria-hidden>
      <defs>
        <radialGradient id={'pg' + c.id} cx="50%" cy="35%" r="70%"><stop offset="0" stopColor="#5a4636" /><stop offset="1" stopColor="#1d1510" /></radialGradient>
      </defs>
      <circle cx="24" cy="24" r="23" fill={`url(#pg${c.id})`} />
      {long && <path d={`M${24 - hr - 2} 22 Q24 ${child ? 2 : 4} ${24 + hr + 2} 22 L${24 + hr} 38 L${24 - hr} 38 Z`} fill={hair} />}
      <path d="M8 48 Q8 34 24 33 Q40 34 40 48 Z" fill={cloth} />
      <clipPath id={'fc' + c.id}><ellipse cx="24" cy={child ? 23 : 21} rx={hr} ry={hr * 1.1} /></clipPath>
      <rect x={24 - hr} y={(child ? 23 : 21) - hr * 1.1} width={hr * 2} height={hr * 2.2} fill={skin} />
      <image href={PAINTED[faceFor(c, age)]} x={24 - hr * 1.18} y={(child ? 23 : 21) - hr * 1.25} width={hr * 2.36} height={hr * 2.5} preserveAspectRatio="xMidYMid slice" clipPath={`url(#fc${c.id})`} />
      <path d={`M${24 - hr - 1.5} ${child ? 19 : 17} Q24 ${child ? 1 : 0} ${24 + hr + 1.5} ${child ? 19 : 17} Q24 ${child ? 9 : 8} ${24 - hr - 1.5} ${child ? 19 : 17}Z`} fill={hair} />
      {c.look.beard && age >= 20 && <path d={`M${24 - hr + 1} 25 Q24 ${age >= 55 ? 42 : 38} ${24 + hr - 1} 25 Q24 32 ${24 - hr + 1} 25Z`} fill={hair} />}
      <circle cx="24" cy="24" r="23" fill="none" stroke={dead ? '#666' : '#c9a050'} strokeWidth="1.5" />
    </svg>
  );
}
