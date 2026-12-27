// The order of loading: first only what the menu shows, then, while the player looks at the fire, what the house needs, and the rest behind the game itself.
import { useSceneReady } from './scene/Ready';
import { ALL_MODELS, loadModel } from './scene/models';
import { loadImage, PAINTED, preloadPainted } from './scene/textures';
import { preloadCave, preloadStone } from './scene/CaveRock';
import { loadCommon, loadPeople, loadPictures, loadPropPack } from './scene/prop-packs';
import { loadPack } from './scene/live';
import { loadGame } from './game/save';
import { audio } from './audio/audio';
import { preloadTitle } from './scene/Title';

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
/** A thing that did not come is asked for again: one lost file must not leave the house bare. */
async function sure(job: () => Promise<unknown>) { for (const pause of [500, 1500, 4000, 0]) { try { await job(); return; } catch { if (pause) await wait(pause); } } }

interface Job { w: number; from: number; done: boolean }
const jobs: Job[] = [];
/** Big files travel side by side with the menu; what is made of them is made as soon as they are here. The weight of a job is roughly its size. */
const saved = loadGame()?.era ?? 0;
function run(w: number, job: () => Promise<unknown>) { const j: Job = { w, from: performance.now(), done: false }; jobs.push(j); return sure(job).then(() => { j.done = true; }); }
const files = new Map<number, Promise<unknown>>(), house = new Map<number, Promise<unknown>>();
const filesOf = (era: number) => { if (!files.has(era)) files.set(era, Promise.all([run(40, () => loadPropPack(era)), ...(era ? [run(25, loadPictures)] : [])])); return files.get(era)!; };
const all = Promise.all([run(45, loadPeople), run(20, loadCommon)]); // the menu's own people and houses come first
void filesOf(saved); void Promise.race([Promise.all([all, files.get(saved)]), wait(40000)]).then(() => audio.letMusic());
/** The menu stands over a painted picture of its own scene, so it does not wait for the scene itself. */
export const menuReady = () => { void preloadTitle(); return Promise.race([document.fonts?.ready ?? Promise.resolve(), wait(2500)]); };
let people: Promise<unknown> | null = null;
function loadHouse(era: number) {
  people ??= Promise.all(ALL_MODELS.map((m) => run(1, () => loadModel(m))));
  if (!house.has(era)) house.set(era, Promise.all([all, filesOf(era), people,
    ...(era ? Object.keys(PAINTED).filter((n) => n !== 'caveart').map((n) => run(0.5, () => loadImage(n))) : [...['dirt', 'totem', 'caveart'].map((n) => run(1, () => loadImage(n))), run(4, preloadCave), run(3, preloadStone)]),
  ]));
  return house.get(era)!;
}
/** 0…1. While a file is on its way its share creeps towards the end but never reaches it. */
export const loadShare = () => { const now = performance.now(), all = jobs.reduce((s, j) => s + j.w, 0) || 1; return jobs.reduce((s, j) => s + j.w * (j.done ? 1 : 0.9 * (1 - Math.exp((j.from - now) / 9000))), 0) / all; };
/** The player is about to enter: everything the house shows must be here first. The long limit is only for a dead connection. */
export const gameReady = (era: number) => Promise.race([loadHouse(era), wait(120000)]);
const off = useSceneReady.subscribe((s) => { if (s.seen > 0) { off(); if (saved) void filesOf(0); // a new family may begin in the cave
  setTimeout(() => void loadHouse(saved), 200); } });
// behind the game: the pictures of later ages and the animals of the journeys
const later = useSceneReady.subscribe((s) => { if (s.seen > 1) { later(); setTimeout(() => { void preloadPainted(); void loadPack(saved).catch(() => {}); }, 4000); } });
