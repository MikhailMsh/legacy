// The order of loading: first only what the menu shows, then, while the player looks at the fire, everything the game itself needs.
import { useSceneReady } from './scene/Ready';
import { ALL_MODELS, loadModel, preloadProps } from './scene/models';
import { preloadPainted } from './scene/textures';
import { preloadCave } from './scene/CaveRock';
import { loadPropPack } from './scene/prop-packs';
import { loadPack } from './scene/live';
import { loadGame } from './game/save';
import { preloadTitle } from './scene/Title';

export const menuReady = () => preloadTitle();
const calm = () => new Promise<void>((r) => ('requestIdleCallback' in window ? requestIdleCallback(() => r(), { timeout: 250 }) : setTimeout(r, 30)));
let rest: Promise<void> | null = null, hurry = false;
/** All the rest, piece by piece in idle moments, so the menu never stumbles. */
function loadRest() {
  return (rest ??= (async () => {
    const era = loadGame()?.era ?? 0;
    const quiet = async (p: Promise<unknown>) => { await p.catch(() => null); if (!hurry) await calm(); };
    await quiet(loadPropPack(era)); await quiet(preloadPainted());
    for (const m of ALL_MODELS) await quiet(loadModel(m));
    if (era === 0) await quiet(preloadCave());
    await quiet(loadPack(era));
    void preloadProps;
  })());
}
/** The player is about to enter the house: finish quickly, but never keep him for ever. */
export const gameReady = () => { hurry = true; return Promise.race([loadRest(), new Promise<void>((r) => setTimeout(r, 12000))]); };
const off = useSceneReady.subscribe((s) => { if (s.seen > 0) { off(); setTimeout(() => void loadRest(), 900); } });
