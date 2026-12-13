import { create } from 'zustand';
import type { FocusKind, GameState, HeirloomOwned } from './game/types';
import * as E from './game/engine';
import { clearSave, loadGame, loadSettings, saveGame, saveSettings, type Settings } from './game/save';
import { audio } from './audio/audio';
import { STAT_DESC, STAT_NAMES } from './game/data/core';
import type { StatKey } from './game/types';

function newStats(a: GameState, b: GameState): StatKey[] {
  const x = E.unlockedStats(a), y = E.unlockedStats(b);
  return (Object.keys(y) as StatKey[]).filter((k) => y[k] && !x[k]);
}
function statStory(keys: StatKey[]) {
  return keys.map((k) => `Новый показатель — «${STAT_NAMES[k]}». ${STAT_DESC[k]}`).join(' ');
}

export type Screen = 'menu' | 'newgame' | 'game';
export type Overlay = null | 'tree' | 'chronicle' | 'pause' | 'settings' | 'intro' | 'about';

interface Store {
  screen: Screen;
  game: GameState | null;
  draft: GameState | null; // new-game setup
  settings: Settings;
  overlay: Overlay;
  selectedId: string | null;
  relic: HeirloomOwned | null;
  shop: boolean;
  setShop: (v: boolean) => void;
  buy: (id: string) => void;
  relicAct: (id: HeirloomOwned['id'], act: 'sell' | 'gift' | 'honor') => void;
  focusPicker: FocusKind | null;
  toast: string | null;
  story: { title: string; text: string; ids: string[]; chips: { text: string; good: boolean }[] } | null;
  warp: { from: number; to: number; key: number } | null;
  loading: number;
  closeStory: () => void;
  hasSave: boolean;
  // actions
  setScreen: (s: Screen) => void;
  setOverlay: (o: Overlay) => void;
  startDraft: (name?: string) => void;
  rerollDraft: (name?: string) => void;
  confirmFounder: (id: string) => void;
  continueGame: () => void;
  apply: (fn: (g: GameState) => GameState, sound?: Parameters<typeof audio.sfx>[0]) => void;
  advance: (focus?: FocusKind) => void;
  setFocus: (f: FocusKind) => void;
  select: (id: string | null) => void;
  setRelic: (h: HeirloomOwned | null) => void;
  setFocusPicker: (f: FocusKind | null) => void;
  showToast: (t: string) => void;
  manualSave: () => void;
  toMenu: () => void;
  updateSettings: (p: Partial<Settings>) => void;
}

let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<Store>((set, get) => ({
  screen: 'menu',
  game: null,
  draft: null,
  settings: loadSettings(),
  overlay: null,
  selectedId: null,
  relic: null,
  shop: false,
  setShop: (v) => { audio.sfx('click'); set({ shop: v, relic: null, selectedId: null }); },
  buy: (id) => { get().apply((g) => E.buy(g, id), 'chime'); const r = get().game?.lastResult; if (r) get().showToast(r.text); },
  relicAct: (id, act) => { get().apply((g) => E.relicAction(g, id, act), act === 'honor' ? 'chime' : 'choice'); const r = get().game?.lastResult; if (r) get().showToast(r.text); if (act !== 'honor') set({ relic: null }); },
  focusPicker: null,
  toast: null,
  story: null,
  warp: null,
  loading: 0,
  closeStory: () => { audio.sfx('click'); set({ story: null }); },
  hasSave: !!loadGame(),

  setScreen: (screen) => set({ screen }),
  setOverlay: (overlay) => { audio.sfx('click'); set({ overlay }); },
  startDraft: (name) => set({ draft: { ...E.createGame((Math.random() * 1e9) | 0, name), difficulty: get().settings.difficulty ?? 'normal' }, screen: 'newgame' }),
  rerollDraft: (name) => set({ draft: { ...E.createGame((Math.random() * 1e9) | 0, name), difficulty: get().settings.difficulty ?? 'normal' } }),
  confirmFounder: (id) => {
    const d = get().draft; if (!d) return;
    const g = E.chooseFounder(d, id);
    saveGame(g);
    audio.sfx('chime');
    set({ game: g, draft: null, screen: 'game', overlay: get().settings.introSeen ? null : 'intro', selectedId: null, hasSave: true });
  },
  continueGame: () => {
    const g = loadGame(); if (!g) return;
    audio.sfx('chime');
    set({ game: g, screen: 'game', overlay: null, selectedId: null });
  },
  apply: (fn, sound) => {
    const g = get().game; if (!g) return;
    const next = fn(g);
    if (next === g) return;
    if (sound) audio.sfx(sound);
    if (next.phase === 'ending' && g.phase !== 'ending') audio.sfx(next.ending?.kind === 'extinct' ? 'death' : 'era');
    saveGame(next);
    if (next.era !== g.era) {
      const key = Date.now();
      set({ warp: { from: g.era, to: next.era, key } });
      setTimeout(() => { if (get().warp?.key === key) set({ warp: null }); }, 15000); // safety net; normally cleared on animationend
    }
    if (next.lastResult && next.lastResult !== g.lastResult && next.phase === 'play' && g.queue.length > 0) {
      const top = g.queue[0];
      const ids: string[] = [];
      if (top && 'actorId' in top && top.actorId) ids.push(top.actorId);
      if (top?.kind === 'marriage') { const sp = next.characters[top.actorId]?.spouseId; if (sp) ids.push(sp); }
      if (top?.kind === 'succession') ids.push(next.headId);
      const ns = newStats(g, next);
      set({ story: { ...next.lastResult, text: next.lastResult.text + (ns.length ? ' ' + statStory(ns) : ''), ids, chips: E.diffChips(g, next) } });
    }
    const sel = get().selectedId;
    set({ game: next, selectedId: sel && next.characters[sel]?.status === 'alive' ? sel : null, hasSave: true });
  },
  advance: (focus) => {
    const g = get().game; if (!g || !E.canAdvance(g)) return;
    const next = E.advanceTurn(g, focus);
    const died = Object.values(next.characters).some((c) => c.status === 'dead' && g.characters[c.id]?.status === 'alive');
    const born = Object.keys(next.characters).length > Object.keys(g.characters).length;
    audio.sfx(died ? 'death' : born ? 'birth' : 'turn');
    saveGame(next);
    const ns = newStats(g, next);
    if (ns.length && next.phase === 'play') set({ story: { title: 'Род учится', text: statStory(ns), ids: [], chips: [] } });
    set({ game: next, focusPicker: null, selectedId: get().selectedId && next.characters[get().selectedId!]?.status === 'alive' ? get().selectedId : null });
  },
  setFocus: (f) => { audio.sfx('click'); get().apply((g) => E.setFocus(g, f)); },
  select: (id) => { if (id) audio.sfx('click'); set({ selectedId: id, relic: null, shop: false }); },
  setRelic: (relic) => { if (relic) audio.sfx('click'); set({ relic, selectedId: null, shop: false }); },
  setFocusPicker: (focusPicker) => { if (focusPicker) audio.sfx('click'); set({ focusPicker }); },
  showToast: (t) => {
    if (toastTimer) clearTimeout(toastTimer);
    set({ toast: t });
    toastTimer = setTimeout(() => set({ toast: null }), 2600);
  },
  manualSave: () => {
    const g = get().game; if (!g) return;
    const ok = saveGame(g);
    get().showToast(ok ? 'Игра сохранена' : 'Не удалось сохранить игру');
  },
  toMenu: () => { set({ screen: 'menu', overlay: null, selectedId: null, relic: null, hasSave: !!loadGame() }); },
  updateSettings: (p) => {
    const s = { ...get().settings, ...p };
    saveSettings(s);
    audio.setVolumes(s.music, s.sfx);
    audio.setMuted(s.muted);
    set({ settings: s });
    const g = get().game;
    if (p.difficulty && g && g.difficulty !== p.difficulty) set({ game: { ...g, difficulty: p.difficulty } });
  },
}));

export function newGameFromScratch() { clearSave(); }
