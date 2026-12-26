// Still models of the later ages live next to the game (public/pack/props<N>.js, made by vite from src/assets/era-props.json)
// and are read when they are needed. A file that cannot be read leaves its things out; the game goes on.
import ERA_PROPS from '../assets/era-props.json';

const MAP = ERA_PROPS as Record<string, number[]>;
type Pack = Record<string, string>;
const packs = new Map<number, Promise<Pack>>(), here = new Map<number, Pack>();
export const isPacked = (name: string) => name in MAP;
export let playing = 0; // the age on the stage: a model shared by several ages is taken from its file
export const playEra = (era: number) => { playing = era; };

export function loadPropPack(era: number): Promise<void> {
  if (era < 0 || era > 6) return Promise.resolve();
  let p = packs.get(era);
  if (!p) {
    p = new Promise<Pack>((ok, no) => {
      const el = document.createElement('script'); el.src = `${import.meta.env.BASE_URL}pack/props${era}.js`; el.async = true;
      el.onload = () => { const all = (window as unknown as { __legacyProps?: Record<number, Pack> }).__legacyProps; const got = all?.[era]; el.remove(); if (got) { delete all![era]; here.set(era, got); ok(got); } else no(new Error('empty pack')); };
      el.onerror = () => { el.remove(); no(new Error('no pack')); };
      document.head.appendChild(el);
    });
    packs.set(era, p);
    p.catch(() => packs.delete(era)); // the next time it is needed, it is asked for again
  }
  return p.then(() => {});
}
/** Drop the text of past ages' files; loadPropPack reads them again when asked. The next age stays. */
export function releasePropPacks(era: number) {
  for (const e of here.keys()) if (e !== era && e !== era + 1) { here.delete(e); packs.delete(e); }
}
/** A painted picture of walls, floors and ground: all of them travel with the first file. */
export const TEX = 'tex:';
export async function texUrl(name: string): Promise<string> {
  await loadPropPack(0); const d = here.get(0)?.[TEX + name]; if (!d) throw new Error('no picture ' + name); return d;
}
/** The bytes of a model from a file already read, or from the first of its ages. */
export async function propBytes(name: string): Promise<ArrayBuffer> {
  const eras = MAP[name]; const era = eras.find((e) => here.has(e)) ?? (eras.includes(playing) ? playing : eras[0]);
  if (era === undefined) throw new Error('unused prop ' + name);
  await loadPropPack(era);
  const b64 = here.get(era)?.[name]; if (!b64) throw new Error('no prop ' + name);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
}
