import { ERAS } from './game/data/core';
import { newlyEarned } from './scene/earned';
import { create } from 'zustand';
import type { FocusKind, GameState } from './game/types';
export interface Loss { id: string; kind: 'dead' | 'left'; why: string }
/** Everyone who died or left between two states, except the head whose death opens the succession card. */
function lossesBetween(g: GameState, next: GameState, skip: string[]): Loss[] {
  const out: Loss[] = [];
  for (const c of Object.values(next.characters)) {
    const was = g.characters[c.id];
    if (!was || was.status !== 'alive' || c.status === 'alive' || skip.includes(c.id)) continue;
    if (c.status === 'left' && !c.blood) continue; // a married-in spouse leaving with their partner is mentioned with the partner
    if (c.status === 'dead' && next.queue.some((q) => q.kind === 'succession' && q.deceasedId === c.id)) continue;
    const why = c.status === 'dead' ? (c.deathCause ?? 'умер' + (c.sex === 'f' ? 'ла' : '')) : (c.notes[c.notes.length - 1]?.text ?? 'Покинул' + (c.sex === 'f' ? 'а' : '') + ' дом.');
    let w = why;
    if (c.status === 'left') {
      const sp = c.spouseId ? next.characters[c.spouseId] : undefined;
      const kids = Object.values(next.characters).filter((k) => (k.fatherId === c.id || k.motherId === c.id) && k.status === 'left' && g.characters[k.id]?.status === 'alive');
      const withWho = [sp && sp.status === 'left' && g.characters[sp.id]?.status === 'alive' ? sp.name : '', ...kids.map((k) => k.name)].filter(Boolean);
      if (/^(Родил|Вошл|Вошёл|Принят)/.test(w)) w = 'Покинул' + (c.sex === 'f' ? 'а' : '') + ' дом.';
      if (withWho.length) w += ` Вместе с ${withWho.join(', ')}.`;
    }
    out.push({ id: c.id, kind: c.status === 'dead' ? 'dead' : 'left', why: w });
  }
  return out;
}
let addLosses: (g: GameState, next: GameState, skip: string[]) => void = () => {};
export interface RelicRef { kind?: 'heirloom' | 'invention'; id: string }
import * as E from './game/engine';
import { clearSave, loadGame, loadSettings, saveGame, saveSettings, type Settings } from './game/save';
import { audio } from './audio/audio';
import { preloadProps } from './scene/models';
import { hasPack, isLive, loadLive, loadPack } from './scene/live';
import { LIVE_TWIN } from './game/data/places-live';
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
export type Overlay = null | 'tree' | 'chronicle' | 'pause' | 'settings' | 'intro' | 'about' | 'runs' | 'credits' | 'outfit' | 'depart';

interface Store {
  screen: Screen;
  game: GameState | null;
  draft: GameState | null; // new-game setup
  settings: Settings;
  overlay: Overlay;
  selectedId: string | null;
  relic: RelicRef | null;
  inv: boolean;
  shelf: boolean;
  setShelf: (v: boolean) => void;
  /** One gesture out of everything: whatever is open on the side closes at once. */
  closeAll: () => void;
  losses: Loss[];
  closeLosses: () => void;
  setInv: (v: boolean) => void;
  act: (fn: (g: GameState) => GameState, sfx?: Parameters<typeof audio.sfx>[0]) => void;
  shop: boolean;
  setShop: (v: boolean) => void;
  buy: (id: string) => void;
  relicAct: (id: string, act: 'sell' | 'gift' | 'honor') => void;
  focusPicker: FocusKind | null;
  toast: string | null;
  story: { title: string; text: string; ids: string[]; chips: { text: string; good: boolean }[] } | null;
  warp: { from: number; to: number; key: number } | null;
  trip: { phase: 'out' | 'away' | 'place' | 'back'; ids: string[]; name: string; text?: string; ok?: boolean; era: number } | null;
  fx: { ids: string[]; kind: 'teach' | 'build'; until: number } | null;
  endTrip: () => void;
  spot: string | null;
  /** Where the chosen traveller is heading; `spot` = a find to deal with on arrival. */
  walk: { x: number; z: number; fx?: number; fz?: number; spot?: string; key: number } | null;
  /** A traveller busy with a find: the deed first, then how it turned out. */
  acting: { id: string; act: string; ok: boolean; died: boolean; turn: number } | null;
  outcome: number; // index in the visit log whose result is on screen, -1 = none
  march: (w: { x: number; z: number; fx?: number; fz?: number; spot?: string }) => void;
  leadBy: (id: string) => void;
  decide: (find: string, i: number) => void;
  closeOutcome: () => void;
  dare: () => void;
  depart: () => void;
  /** Children born just now, waiting for a name. */
  newborn: string[];
  nameChild: (id: string, name: string) => void;
  veil: boolean;
  dive: number;
  goHome: () => void;
  setSpot: (id: string | null) => void;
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
  advance: (focus?: FocusKind, sure?: boolean) => void;
  advanceNow: (focus?: FocusKind) => void;
  setFocus: (f: FocusKind) => void;
  select: (id: string | null) => void;
  setRelic: (h: RelicRef | null) => void;
  setFocusPicker: (f: FocusKind | null) => void;
  showToast: (t: string) => void;
  manualSave: () => void;
  toMenu: () => void;
  updateSettings: (p: Partial<Settings>) => void;
}

const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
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
  inv: false,
  shelf: false,
  setShelf: (v) => { audio.sfx('click'); set({ shelf: v, inv: false, shop: false, relic: null, selectedId: null }); },
  closeAll: () => { const s = get(); if (s.inv || s.shop || s.shelf || s.relic || s.selectedId) audio.sfx('click'); set({ inv: false, shop: false, shelf: false, relic: null, selectedId: null, focusPicker: null }); },
  losses: [],
  closeLosses: () => set({ losses: [] }),
  setInv: (v) => { audio.sfx('click'); set({ inv: v, shop: false, shelf: false, relic: null, selectedId: null }); },
  act: (fn, sfx = 'chime') => { const before = get().game; get().apply(fn, sfx); const g = get().game; if (g && g !== before && g.lastResult && g.lastResult !== before?.lastResult) get().showToast(g.lastResult.text); },
  setShop: (v) => { audio.sfx('click'); set({ shop: v, inv: false, shelf: false, relic: null, selectedId: null }); },
  buy: (id) => { get().apply((g) => E.buy(g, id), 'chime'); const r = get().game?.lastResult; if (r) get().showToast(r.text); },
  relicAct: (id, act) => { get().apply((g) => E.relicAction(g, id, act), act === 'honor' ? 'chime' : 'choice'); const r = get().game?.lastResult; if (r) get().showToast(r.text); if (act !== 'honor') set({ relic: null }); },
  focusPicker: null,
  toast: null,
  story: null,
  warp: null,
  trip: null,
  fx: null,
  spot: null,
  walk: null,
  acting: null,
  outcome: -1,
  march: (w) => { if (get().acting || get().outcome >= 0) return; audio.sfx('click'); set({ walk: { ...w, key: performance.now() }, spot: null }); },
  leadBy: (id) => { if (get().acting || get().outcome >= 0) return; get().apply((g) => E.setLead(g, id), 'click'); const w = get().walk; set({ walk: w ? { ...w, key: performance.now() } : null }); },
  decide: (find, i) => {
    const g = get().game; if (!g?.visit || get().acting) return;
    const next = E.visitSpot(g, find, i); if (next === g) return;
    const n = next.visit!.log.length - 1; const l = next.visit!.log[n];
    // show the deed itself first, then the outcome: the numbers change when the story is told
    set({ acting: { id: l.who, act: l.act ?? 'look', ok: l.ok, died: !!l.died, turn: performance.now() + 1500 }, spot: null });
    audio.sfx('choice');
    setTimeout(() => { audio.sfx(l.died ? 'mourn' : l.ok ? 'chime' : 'death'); }, 1500);
    setTimeout(() => {
      saveGame(next);
      set({ game: next, outcome: n });
    }, 2500);
  },
  closeOutcome: () => { audio.sfx('click'); set({ outcome: -1, acting: null, walk: null }); },
  dare: () => { const g = get().game; if (!g?.visit?.bet) return; const next = E.dare(g); const l = next.visit!.log[next.visit!.log.length - 1]; audio.sfx(l.ok ? 'chime' : 'death'); saveGame(next); set({ game: next }); },
  depart: () => { set({ overlay: null }); get().advance(undefined, true); },
  newborn: [],
  nameChild: (id, name) => { get().apply((g) => E.rename(g, id, name), 'birth'); set({ newborn: get().newborn.filter((x) => x !== id) }); },
  veil: false,
  dive: 0,
  goHome: () => {
    // blurred road with footsteps, then the house comes back with a dive of the camera
    set({ veil: true, spot: null, outcome: -1, acting: null, walk: null });
    setTimeout(() => get().endTrip(), 500);
    setTimeout(() => set({ veil: false, dive: performance.now() }), 1700);
  },
  setSpot: (id) => set({ spot: id }),
  loading: 0,
  closeStory: () => { audio.sfx('click'); set({ story: null }); },
  hasSave: !!loadGame(),

  setScreen: (screen) => set({ screen }),
  setOverlay: (overlay) => { audio.sfx('click'); set({ overlay }); },
  startDraft: (name) => set({ draft: { ...E.createGame((Math.random() * 1e9) | 0, name), difficulty: get().settings.difficulty ?? 'normal' }, screen: 'newgame', losses: [] }),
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
    set({ game: g, screen: 'game', overlay: null, selectedId: null, losses: [] });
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
    const shown = get().story?.ids ?? [];
    addLosses(g, next, shown);
    const decor = newlyEarned(g, next);
    if (decor.length) setTimeout(() => get().showToast(`В доме появилось: ${decor.map((d) => `${d.name} (${d.why})`).join(', ')}`), 900);
    const sel = get().selectedId;
    set({ game: next, selectedId: sel && next.characters[sel]?.status === 'alive' ? sel : null, hasSave: true });
  },
  advance: (focus, sure) => {
    const g = get().game; if (!g || !E.canAdvance(g) || get().trip) return;
    set({ inv: false, shop: false, shelf: false, relic: null, selectedId: null });
    // nobody leaves by accident: the parting is asked for first
    if (!sure && g.deed === 'explore' && E.deedStatus(g, 'explore').ok) { get().setOverlay('depart'); return; }
    // a journey: the party walks out of the house first, then the decade passes while they are on the road
    if (g.deed === 'explore' && E.deedStatus(g, 'explore').ok) {
      set({ trip: { phase: 'out', ids: E.explorersFor(g).map((c) => c.id), name: E.deedStatus(g, 'explore').name, era: g.era } });
      audio.sfx('click');
      // the era's moving models arrive while the party walks to the door; without them the journey does without them
      Promise.race([Promise.all([wait(2200), loadPack(g.era).catch(() => null)]), wait(8000)]).then(() => {
        const now = get().game; if (!now) return;
        if (!!now.flags.nolive === hasPack(g.era)) set({ game: { ...now, flags: { ...now.flags, nolive: !hasPack(g.era) } } });
        get().advanceNow(focus);
        const n = get().game; const d = n?.lastDeed;
        const t = get().trip;
        if (t && n?.visit) {
          set({ veil: true });
          const vis = n.visit;
          const land = E.LANDS[vis.era][vis.land];
          const need = ['hex_grass', 'hex_river_A', 'hex_road_A', 'road_straight', 'cloud_big', 'cloud_small', ...land.far, ...land.trees, ...land.small, ...vis.finds.flatMap((id) => [...(E.findOf(vis, id)?.parts ?? []), ...(LIVE_TWIN[`${vis.era}:${id}`] ? [LIVE_TWIN[`${vis.era}:${id}`]] : [])].map((p) => p[0]))];
          const began = performance.now();
          Promise.race([Promise.all([preloadProps(need.filter((x) => !isLive(x))), ...need.filter(isLive).map((x) => loadLive(x, vis.era).catch(() => null))]), wait(9000)]).then(() => {
            setTimeout(() => {
              set({ trip: { ...t, phase: 'place', text: d?.text, ok: d?.ok } });
              setTimeout(() => set({ veil: false, dive: performance.now() }), 700);
            }, Math.max(0, 900 - (performance.now() - began)));
          });
        } else if (t) set({ trip: { ...t, phase: 'away', text: d?.text, ok: d?.ok } });
      });
      return;
    }
    get().advanceNow(focus);
  },
  advanceNow: (focus) => {
    const g = get().game; if (!g || !E.canAdvance(g)) return;
    const next = E.advanceTurn(g, focus);
    if (next.lastDeed && next.lastDeed.kind !== 'explore') { set({ fx: { ids: next.lastDeed.ids, kind: next.lastDeed.kind, until: performance.now() + 4500 } }); setTimeout(() => set({ fx: null }), 4600); }
    const died = Object.values(next.characters).some((c) => c.status === 'dead' && g.characters[c.id]?.status === 'alive');
    const born = Object.keys(next.characters).length > Object.keys(g.characters).length;
    audio.sfx(died ? 'death' : born ? 'birth' : 'turn');
    saveGame(next);
    const ns = newStats(g, next);
    // new stats are explained by the one-time tip cards
    if (false as boolean) void ns;
    else if (!g.eraReady && next.eraReady && next.era < ERAS.length - 1) set({ story: { title: 'Новая эпоха открыта', text: `«${ERAS[next.era + 1].name}». ${E.eraStatus(next).keyBy === 'world' ? 'Мир уже шагнул вперёд.' : `Род сам открыл «${E.eraStatus(next).keyName}».`} Переходите, когда готовы.`, ids: [], chips: [] } });
    if (next.lastEcho && next.lastEcho.turn === next.turn && next.lastEcho !== g.lastEcho && !get().story) {
      const e = next.lastEcho;
      set({ story: { title: 'Помнишь?', text: `Год ${e.year}, «${e.title}». ${e.who}: «${e.label}». Прошло ${next.year - e.year} лет. ${e.text}`, ids: [], chips: (Object.entries(e.eff) as [StatKey, number][]).map(([k, n]) => ({ text: `${n > 0 ? '+' : '−'}${Math.abs(n)} ${STAT_NAMES[k].toLowerCase()}`, good: n > 0 })) } });
    }
    addLosses(g, next, []);
    const decor = newlyEarned(g, next);
    if (decor.length) setTimeout(() => get().showToast(`В доме появилось: ${decor.map((d) => `${d.name} (${d.why})`).join(', ')}`), 1500);
    set({ game: next, focusPicker: null, selectedId: get().selectedId && next.characters[get().selectedId!]?.status === 'alive' ? get().selectedId : null });
  },
  endTrip: () => {
    const t = get().trip; if (!t) return;
    if (get().game?.visit) set({ game: E.endVisit(get().game!) });
    const g = get().game;
    const back = t.ids.filter((id) => g?.characters[id]?.status === 'alive');
    set({ trip: { ...t, phase: 'back', ids: back } });
    setTimeout(() => { if (get().trip?.phase === 'back') set({ trip: null }); }, 4000);
  },
  setFocus: (f) => { audio.sfx('click'); get().apply((g) => E.setFocus(g, f)); },
  select: (id) => { if (id) audio.sfx('click'); set({ selectedId: id, relic: null, shop: false, inv: false, shelf: false }); },
  setRelic: (relic) => { if (relic) audio.sfx('click'); set({ relic, selectedId: null, shop: false, inv: false, shelf: false }); },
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

/** Newborns of the family line between two states. */
useStore.subscribe((s, p) => {
  const g = p.game, n = s.game; if (!g || !n || g === n || n.turn < g.turn || s.settings.autoNames || Object.keys(n.characters).length <= Object.keys(g.characters).length) return;
  const ids = Object.values(n.characters).filter((c) => !g.characters[c.id] && c.blood && c.status === 'alive' && n.year - c.birthYear < 11).map((c) => c.id);
  if (ids.length) useStore.setState({ newborn: [...s.newborn, ...ids] });
});
addLosses = (g, next, skip) => { const l = lossesBetween(g, next, skip); if (l.length) { if (l.some((x) => x.kind === 'dead')) audio.sfx('mourn'); useStore.setState({ losses: [...useStore.getState().losses, ...l] }); } };

export function newGameFromScratch() { clearSave(); }
