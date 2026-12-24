import './scene/look';
import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import '@fontsource/onest/cyrillic-400.css';
import '@fontsource/onest/cyrillic-500.css';
import '@fontsource/onest/cyrillic-700.css';
import '@fontsource/onest/latin-400.css';
import '@fontsource/onest/latin-700.css';
import '@fontsource/cormorant-garamond/cyrillic-600.css';
import '@fontsource/cormorant-garamond/cyrillic-700.css';
import '@fontsource/cormorant-garamond/latin-700.css';
import '@fontsource/forum/cyrillic-400.css';
import '@fontsource/forum/latin-400.css';
import '@fontsource/ruslan-display/cyrillic-400.css';
import '@fontsource/ruslan-display/latin-400.css';
import './ui/era-fonts.css';
import './ui/styles.css';
import App from './App';
import { useStore } from './store';
import { preloadModels, preloadProps, PROP_NAMES } from './scene/models';
import { preloadPainted } from './scene/textures';
import { preloadCave } from './scene/CaveRock';
import { DefaultLoadingManager } from 'three';
// one progress bar for everything: hero models, props and painted textures
let modelsReady = false; let assets = { loaded: 0, total: 0 };
const boot = (v: number) => (window as unknown as { __boot?: (v: number) => void }).__boot?.(0.6 + 0.4 * v);
boot(0.01);
const report = () => {
  const p = assets.total ? assets.loaded / assets.total : 0;
  const v = modelsReady && assets.loaded >= assets.total ? 1 : Math.min(0.98, p);
  boot(v);
  if (v > useStore.getState().loading || v === 1) useStore.setState({ loading: v });
};
DefaultLoadingManager.onProgress = (_u, loaded, total) => { assets = { loaded, total }; report(); };
DefaultLoadingManager.onError = () => { assets.loaded++; report(); };
Promise.all([preloadModels(), preloadPainted(), preloadCave().catch(() => null)]).then(() => { modelsReady = true; setTimeout(report, 300); });
setTimeout(() => useStore.setState({ loading: 1 }), 15000); // never block the menu forever

createRoot(document.getElementById('root')!).render(<StrictMode><App /></StrictMode>);

// test hook for automated browser checks
(window as unknown as { __legacy: typeof useStore }).__legacy = useStore;
if (import.meta.env.DEV) import('./game/engine').then((E) => { (window as unknown as { __E: typeof E }).__E = E; });
if (import.meta.env.DEV) import('./scene/models').then((M) => { (window as unknown as { __M: typeof M }).__M = M; });
if (import.meta.env.DEV) import('./game/data/inventions').then((I) => { (window as unknown as { __INV: unknown }).__INV = I.INVENTIONS; });
void preloadProps; void PROP_NAMES;
if (import.meta.env.DEV) import('./scene/live').then((L) => { (window as unknown as { __pack: typeof L.loadPack }).__pack = L.loadPack; });
