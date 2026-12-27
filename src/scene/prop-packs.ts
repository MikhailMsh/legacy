// Still models of the later ages live next to the game (public/pack/props<N>.js, made by vite from src/assets/era-props.json)
// and are read when they are needed. A file that cannot be read leaves its things out; the game goes on.
import ERA_PROPS from '../assets/era-props.json';

const MAP = ERA_PROPS as Record<string, number[]>;
type Pack = Record<string, string>;
type Key = number | 'tex' | 'people' | 'common';
const FILE: Record<string, string> = { tex: 'pictures', people: 'people', common: 'common' };
const packs = new Map<Key, Promise<Pack>>(), here = new Map<Key, Pack>();
export let playing = 0; // the age on the stage: a model shared by several ages is taken from its file
export const playEra = (era: number) => { playing = era; };

export const loadPropPack = (era: number): Promise<void> => (era < 0 || era > 6 ? Promise.resolve() : load(era));
/** All painted pictures but those of the cave. */
export const loadPictures = () => load('tex');
/** What the menu shows, and every age after it. */
export const loadPeople = () => load('people'), loadCommon = () => load('common');
function load(era: Key): Promise<void> {
  let p = packs.get(era);
  if (!p) {
    p = new Promise<Pack>((ok, no) => {
      const el = document.createElement('script'); el.src = `${import.meta.env.BASE_URL}pack/${FILE[era] ?? 'props' + era}.js`; el.async = true; if (typeof era === 'number' || era === 'tex') el.setAttribute('fetchpriority', 'low');
      el.onload = () => { const all = (window as unknown as { __legacyProps?: Record<Key, Pack> }).__legacyProps; const got = all?.[era]; el.remove(); if (got) { delete all![era]; here.set(era, got); ok(got); } else no(new Error('empty pack')); };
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
  for (const e of here.keys()) if (typeof e === 'number' && e !== era && e !== era + 1) { here.delete(e); packs.delete(e); }
}
/** A painted picture of walls, floors and ground: those of the cave travel with the first age, the others apart. */
const CAVE = ['rock', 'caveart', 'totem'];
export const TEX = 'tex:';
export async function texUrl(name: string): Promise<string> {
  const k: Key = CAVE.includes(name) ? 0 : 'tex'; await load(k); const d = here.get(k)?.[TEX + name]; if (!d) throw new Error('no picture ' + name); return d;
}
/** The bytes of a model from a file already read, or from the first of its ages. */
export async function propBytes(name: string): Promise<ArrayBuffer> {
  const eras = MAP[name]; const era: Key | undefined = !eras ? 'common' : eras.find((e) => here.has(e)) ?? (eras.includes(playing) ? playing : eras[0]);
  if (era === undefined) throw new Error('unused prop ' + name);
  return bytes(era, name);
}
/** A person, or the file with all their movements. */
export const personBytes = (name: string) => bytes('people', name);
async function bytes(k: Key, name: string): Promise<ArrayBuffer> {
  await load(k); const b64 = here.get(k)?.[name]; if (!b64) throw new Error('no model ' + name);
  return Uint8Array.from(atob(b64), (c) => c.charCodeAt(0)).buffer;
}
