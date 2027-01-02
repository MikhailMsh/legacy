// Which ages need each model. A model that neither the title, the interface or other common code needs
// leaves the main build for public/pack/props<N>.js, one copy for each age that uses it.
// usage: npx vite-node scripts/era-props.mjs     writes src/assets/era-props.json; run after adding models or moving them between ages
import fs from 'fs';
import path from 'path';
import { LANDS } from '../src/game/data/places';
import { OBJ_EARLY } from '../src/game/data/places-early';
import { OBJ_LATE } from '../src/game/data/places-late';
import { OBJ_LIVE, LIVE_TWIN } from '../src/game/data/places-live';
import { EARNED, BUILD } from '../src/scene/earned';
import { TOOL_OF_ERA, WEAR } from '../src/scene/gear';

const names = fs.readdirSync('src/assets/props').filter((f) => f.endsWith('.glb')).map((f) => f.slice(0, -4));
const used = new Map(names.map((n) => [n, new Set()]));
/** Every name met in a piece of data or code belongs to that age. */
const mark = (text, era) => { for (const [, n] of text.matchAll(/['"`]([A-Za-z0-9_]+)['"`]/g)) used.get(n)?.add(era); };
const data = (v, era) => mark(JSON.stringify(v ?? null), era);
for (let e = 0; e < 7; e++) { data(LANDS[e], e); data(OBJ_EARLY[e], e); data(OBJ_LATE[e - 4], e); data(OBJ_LIVE[e], e); data(EARNED[e], e); data(BUILD[e], e); data(WEAR[e], e); data(TOOL_OF_ERA(e), e); }
for (const [k, v] of Object.entries(LIVE_TWIN)) data(v, +k.split(':')[0]);

/** Cuts the block that starts with `head` and ends at the first closing line `tail`; marks it for `era`. */
function cut(src, head, tail, era) {
  const a = src.indexOf(head); if (a < 0) throw new Error('не найдено: ' + head);
  const b = src.indexOf(tail, a); if (b < 0) throw new Error('нет конца: ' + head);
  if (era !== null) mark(src.slice(a, b), era);
  return src.slice(0, a) + src.slice(b + tail.length);
}
const rest = [];
for (const f of fs.readdirSync('src', { recursive: true })) {
  if (!/\.tsx?$/.test(f) || /test/.test(f)) continue;
  const file = f.split(path.sep).join('/'); let src = fs.readFileSync(path.join('src', f), 'utf8');
  // the finds are marked by age above; the shelf, the heirlooms and the building scenes fetch a model when they show it
  if (/game\/data\/places-(early|late)\.ts$|scene\/(relic-props\.ts|DeedScene\.tsx|gear\.ts)$/.test(file)) continue;
  if (file === 'game/data/places.ts') src = cut(src, 'export const LANDS', '\n];', null);
  if (file === 'game/data/places-live.ts') { src = cut(src, 'export const OBJ_LIVE', '\n];', null); src = cut(src, 'export const LIVE_TWIN', '\n};', null); }
  if (file === 'scene/earned.ts') { src = cut(src, 'export const EARNED', '\n};', null); src = cut(src, 'export const BUILD', '\n};', null); }
  if (file === 'scene/rooms.tsx') ['Cave', 'Village', 'Ancient', 'Medieval', 'Industrial', 'Modern', 'Future'].forEach((n, e) => { src = cut(src, `function ${n}(`, '\n}\n', e); });
  if (file === 'scene/kit.tsx') {
    // one line of AROUND per age
    const a = src.indexOf('export const AROUND'), b = src.indexOf('\n];', a); const lines = src.slice(a, b).split('\n').slice(1).filter((l) => l.trim().startsWith('{'));
    if (lines.length !== 7) throw new Error('AROUND: ожидались 7 строк');
    lines.forEach(mark); for (const e of [0, 1]) for (const h of ['export const SOUTH', 'const CAMEL']) mark(src.slice(src.indexOf(h), src.indexOf(';\n', src.indexOf(h))), e);
    src = src.slice(0, a) + src.slice(b + 3); src = cut(src, 'export const SOUTH', '\n};', null); src = cut(src, 'const CAMEL', ';', null);
    { const i = src.indexOf('const SITE:'), j = src.indexOf('\n];', i); src.slice(i, j).split('\n').slice(1).forEach((l, e) => mark(l + (e ? " 'building_scaffolding'" : ''), e)); src = (src.slice(0, i) + src.slice(j + 3)).replaceAll('building_scaffolding', ''); }
  }
  if (file === 'scene/Outside.tsx') {
    const a = src.indexOf('export const YARDS'), b = src.indexOf('\n];', a); src.slice(a, b).split('\n').slice(1).forEach(mark); src = src.slice(0, a) + src.slice(b + 3);
    ['Village', 'Ancient', 'Medieval', 'Industrial', 'Modern', 'Future'].forEach((n, e) => { src = cut(src, `function ${n}(`, '\n}\n', e + 1); });
  }
  rest.push(src);
}
mark(rest.join('\n'), 'shared');
// the shelf and the building scenes may ask for a model no age keeps: such a one stays in the main build
for (const f of ['src/scene/relic-props.ts', 'src/scene/DeedScene.tsx']) for (const [, n] of fs.readFileSync(f, 'utf8').matchAll(/['"`]([A-Za-z0-9_]+)['"`]/g)) if (used.get(n)?.size === 0) used.get(n).add('shared');

const out = {};
// a model the game never mentions gets no age at all: it is neither built in nor packed
for (const [n, s] of used) if (!s.has('shared')) out[n] = [...s].sort();
fs.writeFileSync('src/assets/era-props.json', JSON.stringify(Object.fromEntries(Object.entries(out).sort())));
const kb = (l) => Math.round(l.reduce((s, n) => s + fs.statSync(`src/assets/props/${n}.glb`).size / 1024, 0));
for (let e = 0; e < 7; e++) { const l = Object.keys(out).filter((n) => out[n].includes(e)); console.log('эпоха', e, ':', l.length, 'моделей,', kb(l), 'КБ'); }
console.log('в главном:', names.length - Object.keys(out).length, 'из', names.length, ',', kb(names.filter((n) => !(n in out))), 'КБ');
