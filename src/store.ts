import { ERAS } from './game/data/core';
import { JACKPOT } from './game/data/heroes';
import { newlyEarned } from './scene/earned';
import { GLAD, SAD } from './game/data/chatter';
import { DEED_SAY, deedProps } from './scene/DeedScene';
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
import { preloadPainted } from './scene/textures';
import { loadPropPack, playEra } from './scene/prop-packs';
import { hasPack, isLive, loadLive, loadPack } from './scene/live';
import { LIVE_TWIN } from './game/data/places-live';
import { STAT_NAMES } from './game/data/core';
import type { StatKey } from './game/types';

export type Screen = 'menu' | 'newgame' | 'game';
export type Overlay = null | 'tree' | 'chronicle' | 'pause' | 'settings' | 'howto' | 'about' | 'runs' | 'credits' | 'outfit' | 'gifts';

interface Store {
  screen: Screen;
  game: GameState | null;
  draft: GameState | null; // new-game setup
  settings: Settings;
  overlay: Overlay;
  /** hint mode is on */
  help: boolean; setHelp: (on: boolean) => void;
  guidePage?: string; openGuide: (page: string) => void;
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
  /** What the choice under the pointer would do to the stores: shown on the stores themselves. */
  statHint: Partial<Record<StatKey, 'up' | 'down'>> | null;
  /** Somebody in the room says something. */
  chat: { id: string; text: string; key: number } | null;
  /** The family has just heard good or bad news. */
  mood: { good: boolean; until: number } | null;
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
  /** The find beyond the river the party was sent to: it goes there by itself after the crossing. */
  aim: { x: number; z: number; fx: number; fz: number; spot: string } | null;
  march: (w: { x: number; z: number; fx?: number; fz?: number; spot?: string }) => void;
  leadBy: (id: string) => void;
  decide: (find: string, i: number) => void;
  closeOutcome: () => void;
  ford: (way: E.FordWay) => void;
  dare: () => void;
  depart: () => void;
  /** Children born just now, waiting for a name. */
  newborn: string[];
  nameChild: (id: string, name: string) => void;
  /** time going by: the interface shows the years while the next scene is being fetched */
  passing: { key: number; from: number; years: number; ms: number; ready: boolean; deed?: { kind: 'build' | 'teach'; ids: string[]; level: number }; say?: string; marks: { at: number; text: string; kind: 'birth' | 'death' | 'news' }[]; next?: GameState; then?: () => void } | null;
  endPassing: () => void;
  settle: (g: GameState, next: GameState) => void;
  /** the land under the pointer while the family chooses where to live */
  /** the stake is on the table */
  rolling: boolean;
  homePreview: 'river' | 'plain' | 'forest' | null;
  veil: boolean;
  /** how much of the loading is really done, 0..1 */
  veilP: number;
  veilHome: boolean;
  /** the family is moving to another land: 1 — setting out, 2 — the land has changed */
  veilMove: 0 | 1 | 2;
  /** the player looks at the house from the street; `hush` — the soft cover while the scenes change */
  outside: boolean; hush: boolean;
  lookOutside: (on: boolean) => void;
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

const PASS_MS = { 1: 1900, 5: 2900, 10: 3700 } as const;
/** What the player sees come up on the line of years. */
function marksOf(g: GameState, next: GameState) {
  const out: { at: number; text: string; kind: 'birth' | 'death' | 'news' }[] = []; const n = E.stepOf(g); const pos = (y: number, i: number) => Math.min(0.92, Math.max(0.08, (y - g.year) / n || 0.2 + ((i * 0.37) % 0.6)));
  Object.values(next.characters).forEach((c, i) => {
    if (!g.characters[c.id] && c.motherId) out.push({ at: n === 1 ? 0.3 + ((i * 0.31) % 0.5) : pos(c.birthYear, i), text: `${c.sex === 'm' ? 'Родился' : 'Родилась'} ${c.name}`, kind: 'birth' });
    else if (c.status === 'dead' && g.characters[c.id]?.status === 'alive') out.push({ at: 0.25 + ((i * 0.37) % 0.6), text: `${E.known(c)}: ${c.sex === 'm' ? 'ушёл' : 'ушла'} навсегда`, kind: 'death' });
  });
  for (const [i, l] of (next.lastSummary?.lines ?? []).filter((x) => /^(МИР|НОВАЯ ЭПОХА|ГОЛОД|Клятва|Лютая зима|По стране идёт мор|Надвигается беда)/.test(x)).slice(0, 2).entries()) out.push({ at: 0.45 + i * 0.27, text: l.replace(/^МИР: /, '').split(/[.:](?= |$)/)[0], kind: 'news' });
  const d = next.lastDeed; if (d && d.kind !== 'explore') out.push({ at: 0.88, text: d.text.split(/[.(]/)[0].trim(), kind: 'news' });
  return out.sort((a, b) => a.at - b.at);
}
const wait = (ms: number) => new Promise<void>((r) => setTimeout(r, ms));
let toastTimer: ReturnType<typeof setTimeout> | undefined;

export const useStore = create<Store>((set, get) => ({
  screen: 'menu',
  game: null,
  draft: null,
  settings: loadSettings(),
  overlay: null,
  help: false, setHelp: (on) => { audio.sfx('click'); if (on) get().closeAll(); set({ help: on }); },
  openGuide: (page) => set({ guidePage: page, overlay: 'howto' }),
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
  statHint: null, chat: null, mood: null,
  story: null,
  warp: null,
  trip: null,
  fx: null,
  spot: null,
  walk: null,
  acting: null,
  outcome: -1,
  aim: null,
  march: (w) => {
    // a click on the next find also puts the finished story away; only an open bet waits for its answer
    if (get().outcome >= 0) { if (get().rolling || get().game?.visit?.bet) return; set({ outcome: -1, acting: null }); }
    if (get().acting) return; audio.sfx('step'); set({ walk: { ...w, key: performance.now() }, spot: null }); },
  leadBy: (id) => { if (get().acting || get().outcome >= 0) return; get().apply((g) => E.setLead(g, id), 'click'); const w = get().walk; set({ walk: w ? { ...w, key: performance.now() } : null }); },
  decide: (find, i) => {
    const g = get().game; if (!g?.visit || get().acting) return;
    const next = E.visitSpot(g, find, i); if (next === g) return;
    const n = next.visit!.log.length - 1; const l = next.visit!.log[n];
    // show the deed itself first, then the outcome: the numbers change when the story is told
    set({ acting: { id: l.who, act: l.act ?? 'look', ok: l.ok, died: !!l.died, turn: performance.now() + 1500 }, spot: null });
    // the stake first, then what came of it
    audio.sfx(l.act === 'fight' ? 'danger' : 'choice'); const big = l.ok && JACKPOT.some((x) => l.text.includes(x));
    setTimeout(() => { audio.sfx(l.died ? 'mourn' : l.hurt ? 'hurt' : !l.ok ? 'bad' : big ? 'jackpot' : 'good'); }, 1500);
    setTimeout(() => {
      saveGame(next);
      set({ game: next, outcome: n });
    }, 2500);
  },
  ford: (way) => {
    const g = get().game; if (!g?.visit || get().acting) return; const next = E.crossFord(g, way); if (next === g) return;
    const n = next.visit!.log.length - 1, l = next.visit!.log[n];
    set({ acting: { id: l.who, act: l.act ?? 'look', ok: l.ok, died: false, turn: performance.now() + 1300 }, spot: null }); audio.sfx(way === 'raft' ? 'hammer' : 'splash');
    setTimeout(() => audio.sfx(l.ok ? 'good' : 'splash'), 1300); if (!l.ok) setTimeout(() => audio.sfx('hurt'), 1700);
    setTimeout(() => { saveGame(next); set({ game: next, outcome: n }); }, 2200);
  },
  closeOutcome: () => {
    const { outcome, game, aim } = get(), v = game?.visit, river = v?.log[outcome]?.spot === 'Река'; audio.sfx('click');
    // after the river the party goes on to where it was going; if the river threw it back, the choice of the way is asked again
    if (v && river && v.picks > 0 && v.party.length) { set({ outcome: -1, acting: null }); if (!v.ford!.done) set({ spot: '~river' }); else { set({ aim: null, spot: null }); if (aim) get().march({ ...aim }); } return; }
    set({ outcome: -1, acting: null, aim: null });
  },
  dare: () => { const g = get().game; if (!g?.visit?.bet || get().rolling) return; const next = E.dare(g); const l = next.visit!.log[next.visit!.log.length - 1]; audio.sfx('dare'); set({ rolling: true }); setTimeout(() => { audio.sfx(l.ok ? 'jackpot' : 'bad'); saveGame(next); set({ game: next, rolling: false }); }, 850); },
  depart: () => { set({ overlay: null }); get().advance(undefined, true); },
  newborn: [],
  nameChild: (id, name) => { get().apply((g) => E.rename(g, id, name), 'birth'); set({ newborn: get().newborn.filter((x) => x !== id) }); },
  passing: null,
  homePreview: null,
  rolling: false,
  endPassing: () => {
    const p = get().passing; if (!p) return; set({ passing: null });
    const g = get().game; if (p.next && g) get().settle(g, p.next); p.then?.();
  },
  veil: false,
  veilHome: false,
  veilMove: 0,
  outside: false,
  hush: false,
  lookOutside: (on) => {
    const s = get(); if (s.hush || s.outside === on || !s.game || (on && (s.game.visit || s.trip || s.passing || s.overlay || s.story))) return;
    audio.sfx(on ? 'depart' : 'home'); set({ hush: true, inv: false, shop: false, shelf: false, relic: null, selectedId: null, chat: null });
    setTimeout(() => { set({ outside: on }); setTimeout(() => set({ hush: false }), 550); }, 420);
  },
  veilP: 0,
  dive: 0,
  goHome: () => {
    // blurred road with footsteps, then the house comes back with a dive of the camera
    audio.sfx('home'); set({ veil: true, veilHome: true, aim: null, veilP: 0.3, spot: null, outcome: -1, acting: null, walk: null });
    setTimeout(() => { get().endTrip(); set({ veilP: 1 }); }, 500);
    setTimeout(() => set({ veil: false, veilHome: false, dive: performance.now() }), 1700);
  },
  setSpot: (id) => set({ spot: id }),
  loading: 0,
  closeStory: () => {
    audio.sfx('click'); const st = get().story, g = get().game; set({ story: null }); if (!st || !g) return;
    // the family takes the news in its own way
    const sum = st.chips.reduce((a, c) => a + (c.good ? 1 : -1), 0); if (!sum || g.phase !== 'play') return; const good = sum > 0;
    const who = E.living(g).filter((c) => E.ageOf(g, c) >= 4), voice = g.era <= 1 ? 0 : g.era <= 3 ? 1 : 2, key = Date.now(), pick = <T,>(a: T[]) => a[Math.floor(Math.random() * a.length)];
    set({ mood: { good, until: performance.now() + (good ? 3200 : 0) }, chat: who.length ? { id: pick(who).id, text: pick((good ? GLAD : SAD)[voice]), key } : null });
    setTimeout(() => { if (get().chat?.key === key) set({ chat: null }); }, 3600);
  },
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
    set({ game: g, draft: null, screen: 'game', overlay: null, selectedId: null, hasSave: true });
  },
  continueGame: () => {
    set({ outside: false, hush: false });
    const g = loadGame(); if (!g) return;
    audio.sfx('chime');
    set({ game: g, screen: 'game', overlay: null, selectedId: null, losses: [] });
  },
  apply: (fn, sound) => {
    const g = get().game; if (!g || get().passing || get().veilMove === 1) return;
    const next = fn(g);
    if (next === g) return;
    // the family moves south: the land changes behind the veil, and the story waits until it lifts
    if (next.flags.south && !g.flags.south && !get().veilMove) {
      set({ veil: true, veilMove: 1, veilP: 1 }); audio.sfx('depart');
      setTimeout(() => { set({ veilMove: 2 }); get().apply(() => next, sound); setTimeout(() => set({ veil: false, veilMove: 0 }), 2600); }, 700); return;
    }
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
      if (top?.kind === 'event') { const sum = E.diffChips(g, next).reduce((a, c) => a + (c.good ? 1 : -1), 0); const fell = E.living(next).length < E.living(g).length; const lost = /погиб|не вернул|утонул|пал/.test(next.lastResult.text); setTimeout(() => audio.sfx(fell || lost ? 'hurt' : sum >= 0 ? 'good' : 'bad'), 160); }
      set({ story: { ...next.lastResult, ids, chips: E.diffChips(g, next) } });
    }
    const shown = get().story?.ids ?? [];
    addLosses(g, next, shown);
    const decor = newlyEarned(g, next);
    if (decor.length) setTimeout(() => get().showToast(`В доме появилось: ${decor.map((d) => `${d.name} (${d.why})`).join(', ')}`), 900);
    const sel = get().selectedId;
    set({ game: next, selectedId: sel && next.characters[sel]?.status === 'alive' ? sel : null, hasSave: true });
  },
  advance: (focus, sure) => {
    const g = get().game; if (!g || !E.canAdvance(g) || get().trip || get().passing) return;
    set({ inv: false, shop: false, shelf: false, relic: null, selectedId: null });
    // nobody leaves by accident: the parting is asked for first
    if (!sure && g.deed === 'explore' && E.deedStatus(g, 'explore').ok) { get().setOverlay('outfit'); return; }
    // a journey: the party walks out of the house first, then the decade passes while they are on the road
    if (g.deed === 'explore' && E.deedStatus(g, 'explore').ok) {
      set({ trip: { phase: 'out', ids: E.explorersFor(g).map((c) => c.id), name: E.deedStatus(g, 'explore').name, era: g.era } });
      audio.sfx('depart');
      // the era's moving models arrive while the party walks to the door; without them the journey does without them
      const key = Date.now(); const ready = () => { const p = get().passing; if (p?.key === key) set({ passing: { ...p, ready: true } }); };
      void Promise.race([loadPack(g.era).catch(() => null), wait(45000)]).then(ready);
      set({ passing: { key, from: g.year, years: E.stepOf(g), ms: 2600, ready: false, say: DEED_SAY.explore[g.era], marks: [], then: () => {
        const now = get().game; if (!now) return;
        if (!!now.flags.nolive === hasPack(g.era)) set({ game: { ...now, flags: { ...now.flags, nolive: !hasPack(g.era) } } });
        get().advanceNow(focus);
        const n = get().game; const d = n?.lastDeed;
        const t = get().trip;
        if (t && n?.visit) {
          set({ veil: true, veilP: 0.04 });
          const vis = n.visit;
          const land = E.LANDS[vis.era][vis.land];
          const need = ['hex_grass', 'hex_river_A', 'hex_road_A', 'road_straight', 'cloud_big', 'cloud_small', ...land.far, ...land.trees, ...land.small, ...vis.finds.flatMap((id) => [...(E.findOf(vis, id)?.parts ?? []), ...(LIVE_TWIN[`${vis.era}:${id}`] ? [LIVE_TWIN[`${vis.era}:${id}`]] : [])].map((p) => p[0]))];
          const began = performance.now();
          const jobs = [...new Set(need)].map((x) => (isLive(x) ? loadLive(x, vis.era).catch(() => null) : preloadProps([x]))); let came = 0;
          for (const j of jobs) void j.then(() => set({ veilP: Math.max(get().veilP, 0.04 + (0.96 * ++came) / jobs.length) }));
          Promise.race([Promise.all(jobs), wait(9000)]).then(() => {
            set({ veilP: 1 });
            setTimeout(() => {
              set({ trip: { ...t, phase: 'place', text: d?.text, ok: d?.ok } });
              setTimeout(() => set({ veil: false, dive: performance.now() }), 700);
            }, Math.max(0, 900 - (performance.now() - began)));
          });
        } else if (t) set({ trip: { ...t, phase: 'away', text: d?.text, ok: d?.ok } });
      } } });
      return;
    }
    const test = get().settings.test || 0, years = test ? E.leapYears(g, test) : E.stepOf(g);
    const next = test ? E.leap(g, focus, test) : E.advanceTurn(g, focus); if (next === g) return;
    const key = Date.now(); audio.sfx('turn');
    const ld = next.lastDeed; const kind = ld?.kind === 'build' || ld?.kind === 'teach' ? ld.kind : undefined;
    const grown = E.living(g).filter((c) => E.ageOf(g, c) >= 15 && !ld?.ids.includes(c.id)).sort((a, b) => (a.id === g.headId ? -1 : b.id === g.headId ? 1 : E.ageOf(g, a) - E.ageOf(g, b))).map((c) => c.id);
    const deed = kind && !test ? { kind: kind as 'build' | 'teach', level: E.houseLevel(next), ids: kind === 'build' ? grown.slice(0, 3) : [...ld!.ids, ...grown.slice(0, 1)] } : undefined;
    if (deed) audio.sfx(deed.kind === 'build' ? 'hammer' : 'page'); else if (ld?.kind === 'work') audio.sfx('hammer');
    // a scene deserves a little more time than a plain turn
    set({ passing: { key, from: g.year, years, ms: PASS_MS[E.stepOf(g)] + (deed ? 1700 : 0), ready: false, deed, say: deed ? DEED_SAY[deed.kind][g.era] : ld?.kind === 'work' ? ld.text : undefined, marks: marksOf(g, next), next } });
    // while the years run: what the house will gain, the moving models of the age, and the save
    const need = [...newlyEarned(g, next).map((d) => d.n), ...(deed ? deedProps(g.era, deed.kind, deed.level) : [])];
    void Promise.race([Promise.all([preloadProps(need), loadPropPack(next.era).catch(() => null), ...(next.era ? [preloadPainted()] : [])]), wait(45000)]).then(() => { const p = get().passing; if (p?.key === key) set({ passing: { ...p, ready: true } }); });
  },
  advanceNow: (focus) => {
    const g = get().game; if (!g || !E.canAdvance(g)) return;
    get().settle(g, E.advanceTurn(g, focus));
  },
  settle: (g, next) => {
    if (next.lastDeed && next.lastDeed.kind !== 'explore' && next.lastDeed.kind !== 'work') { set({ fx: { ids: next.lastDeed.ids, kind: next.lastDeed.kind, until: performance.now() + 4500 } }); setTimeout(() => set({ fx: null }), 4600); }
    const died = Object.values(next.characters).some((c) => c.status === 'dead' && g.characters[c.id]?.status === 'alive');
    const born = Object.keys(next.characters).length > Object.keys(g.characters).length;
    if (died || born) audio.sfx(died ? 'death' : 'birth');
    saveGame(next);
    // new stats are explained by the one-time tip cards, never in the story itself
    if (!g.eraReady && next.eraReady && next.era < ERAS.length - 1) set({ story: { title: 'Новая эпоха открыта', text: `«${ERAS[next.era + 1].name}». ${E.eraStatus(next).keyBy === 'world' ? 'Мир уже шагнул вперёд.' : `Род сам открыл «${E.eraStatus(next).keyName}».`} Переходите, когда готовы.`, ids: [], chips: [] } });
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

// the models of the age being played come at once, those of the next one right after the first years, so the new age never waits
useStore.subscribe((st, was) => {
  const g = st.game; if (!g || (g.era === was.game?.era && g.turnsInEra === was.game?.turnsInEra && g.visit?.era === was.game?.visit?.era)) return;
  playEra(g.visit?.era ?? g.era);
  void loadPropPack(g.era).catch(() => {});
  if (g.turnsInEra >= 1) { void loadPropPack(g.era + 1).catch(() => {}); void preloadPainted(); }
});
