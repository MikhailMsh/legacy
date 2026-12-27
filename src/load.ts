// The order of loading: first only what the menu shows, then, while the player looks at the fire, everything the game itself needs.
import { useSceneReady } from './scene/Ready';
import { ALL_MODELS, loadModel } from './scene/models';
import { loadImage, PAINTED } from './scene/textures';
import { preloadCave, preloadStone } from './scene/CaveRock';
import { loadPropPack } from './scene/prop-packs';
import { loadPack } from './scene/live';
import { loadGame } from './game/save';
import { preloadTitle } from './scene/Title';

export const menuReady = () => preloadTitle();
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
const calm = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 250 }) : setTimeout(r, 30)));
/** A thing that did not come is asked for again: one lost file must not leave the house bare. */
async function sure(job: () => Promise<unknown>) { for (const pause of [500, 1500, 4000, 0]) { try { await job(); return; } catch { if (pause) await wait(pause); } } }

const six = <T,>(l: readonly T[]) => Array.from({ length: Math.ceil(l.length / 6) }, (_, i) => l.slice(i * 6, i * 6 + 6));
let rest: Promise<void> | null = null, hurry = false, sum = 1, done = 0, now = 0, since = 0;
/** All the rest, piece by piece in idle moments, so the menu never stumbles. The weight of a job is roughly its size. */
function loadRest() {
  return (rest ??= (async () => {
    const era = loadGame()?.era ?? 0;
    const jobs: [number, () => Promise<unknown>][] = [
      [40, () => loadPropPack(era)], ...(era ? [[25, () => loadPropPack(0)] as [number, () => Promise<unknown>]] : []), // every painted picture travels with the first file
      ...six(Object.keys(PAINTED)).map((l): [number, () => Promise<unknown>] => [0.6 * l.length, () => Promise.all(l.map(loadImage))]),
      ...six(ALL_MODELS).map((l): [number, () => Promise<unknown>] => [0.3 * l.length, () => Promise.all(l.map((m) => loadModel(m)))]),
      ...(era === 0 ? [[3, preloadCave], [2, preloadStone]] as [number, () => Promise<unknown>][] : []),
      [18, () => loadPack(era)],
    ];
    sum = jobs.reduce((s, j) => s + j[0], 0);
    // a real pause after each piece: pictures report that they are ready only between tasks
    for (const [w, job] of jobs) { now = w; since = performance.now(); await sure(job); done += w; now = 0; await (hurry ? wait(0) : calm()); }
    done = sum;
  })());
}
/** 0…1. While one big file is on its way the share creeps towards its end but never reaches it. */
export const loadShare = () => Math.min(1, (done + now * 0.9 * (1 - Math.exp((since - performance.now()) / 9000))) / sum);
/** The player is about to enter the house: everything must be here first. The long limit is only for a dead connection. */
export const gameReady = () => { hurry = true; return Promise.race([loadRest(), wait(120000)]); };
const off = useSceneReady.subscribe((s) => { if (s.seen > 0) { off(); setTimeout(() => void loadRest(), 900); } });
