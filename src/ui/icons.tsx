import type { Character, FocusKind, StatKey } from '../game/types';

import { useEffect, useState } from 'react';
import { cachedPortrait, portraitKey, renderPortrait, propIcon } from '../scene/models';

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

export function Icon({ name, size = 20 }: { name: 'tree' | 'scroll' | 'coin' | 'bulb' | 'menu' | 'close' | 'crown' | 'save' | 'sound' | 'next' | 'dice' | 'relic' | 'walk' | 'house' | 'book' | 'help'; size?: number }) {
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
        {name === 'bulb' && <><path d="M9 18h6M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2V16h5v-.1c0-.8.4-1.5 1-2A6 6 0 0 0 12 3z" /></>}
        {name === 'coin' && <><circle cx="12" cy="12" r="8" /><path d="M14.5 9.5c-.6-.9-1.5-1.3-2.5-1.3-1.5 0-2.6.8-2.6 1.9 0 2.6 5.3 1.4 5.3 4 0 1.1-1.1 1.9-2.7 1.9-1.1 0-2.1-.5-2.7-1.4M12 6.5v1.7M12 15.8v1.7" /></>}
        {name === 'walk' && <><circle cx="13" cy="4.5" r="1.8" /><path d="M12.5 8l-3 5 3.5 2.5L12 21M9.5 13L6.5 20M12.5 8l3 3.5 3 .5M12.5 8l-4 1.5-1 3" /><path d="M19 9v12" /></>}
        {name === 'house' && <><path d="M3 11l9-7 9 7" /><path d="M5.5 10v10h13V10M10 20v-6h4v6" /></>}
        {name === 'book' && <><path d="M12 6c-2-1.5-5-2-8-1.5V19c3-.5 6 0 8 1.5 2-1.5 5-2 8-1.5V4.5C17 4 14 4.500 12 6z" /><path d="M12 6v14" /></>}
        {name === 'help' && <><circle cx="12" cy="12" r="9" /><path d="M9.4 9.4a2.7 2.7 0 1 1 3.9 2.5c-.9.5-1.3 1-1.3 2" /><path d="M12 17v.2" /></>}
        {name === 'relic' && <><path d="M12 3l7 6-7 12L5 9z" /><path d="M5 9h14M12 3l-3 6 3 12 3-12z" /></>}
      </g>
    </svg>
  );
}


/** Portrait rendered from the character's own 3D model — the face in the UI is the face in the world. */
export function Portrait({ c, age, era, size = 44, dead = false }: { c: Character; age: number; era: number; size?: number; dead?: boolean }) {
  const key = portraitKey(c, age, era);
  const [src, setSrc] = useState<string | undefined>(() => cachedPortrait(key));
  useEffect(() => {
    let alive = true;
    const hit = cachedPortrait(key);
    if (hit) { setSrc(hit); return; }
    renderPortrait(c, age, era).then((u) => alive && setSrc(u)).catch(() => {});
    return () => { alive = false; };
  }, [key]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <svg width={size} height={size} viewBox="0 0 48 48" style={{ filter: dead ? 'grayscale(1) brightness(0.7)' : undefined }} aria-hidden>
      <defs>
        <clipPath id={'pc' + c.id}><circle cx="24" cy="24" r="22" /></clipPath>
        <radialGradient id={'pg' + c.id} cx="50%" cy="35%" r="70%"><stop offset="0" stopColor="#6a5036" /><stop offset="1" stopColor="#1d1510" /></radialGradient>
      </defs>
      <circle cx="24" cy="24" r="23" fill={`url(#pg${c.id})`} />
      {src && <image href={src} x="1" y="1" width="46" height="46" clipPath={`url(#pc${c.id})`} />}
      <circle cx="24" cy="24" r="22.5" fill="none" stroke={dead ? '#666' : '#c9a050'} strokeWidth="2" />
    </svg>
  );
}

/** A small picture of the real 3D model. */
export function PropIcon({ name, size = 48 }: { name: string; size?: number }) {
  const [src, setSrc] = useState('');
  useEffect(() => { let alive = true; propIcon(name).then((u) => alive && setSrc(u)).catch(() => {}); return () => { alive = false; }; }, [name]);
  return <span className={'prop-icon' + (src ? '' : ' waiting')} style={{ width: size, height: size }}>{src && <img src={src} width={size} height={size} alt="" />}</span>;
}
