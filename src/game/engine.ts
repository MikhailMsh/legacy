import { FUNNY_DEATHS } from './data/casus';
import { OMEN_KINDS, OMEN_NAME, OMEN_NEED, omenId } from './data/omens';
import { WORKS } from './data/works';
import { HOMES } from './data/homes';
import { BETTER, OATH, OATHS, oathText, LAW, LAW_TRIOS, LAW_TITLE, modHints, modText, QUIET_ENDS, SIGN, SIGNS, VOW_GOAL, VOW_LOSE, VOW_TIME, VOW_WIN, voiceOf, WORSE, type ModKey, type VowKind } from './data/fate';
import { DARE, JACKPOT, MEAGRE, NICK, TWIST } from './data/heroes';
import type {
  Candidate, Character, Choice, Effect, FocusKind, GameEventDef, GameState, HeirloomId,
  Look, Pending, Sex, Stage, StatKey, TraitId, TraditionId,
} from './types';
import {
  ALL_TRAITS, ERAS, ERA_GOALS, FAMILY_NAMES, FIRST_DISCOVERY, familyTitleFor, surnameOf, SURNAMES, DEED_SURNAMES, genPlural, surnameFromPlural, FINALE_AFTER, FINAL_ERA, FOCUS_STAT, GOOD_TRAITS, HEIRLOOMS,
  MAX_TRADITIONS, MAX_TURNS_IN_ERA, MIN_TURNS_IN_ERA, NAMES, STAT_DESC, STAT_NAMES, TRADITIONS, TRAITS,
} from './data/core';
import { EVENTS, EVENT_MAP, eventDef } from './data/events';
import { ERA_DANGER, FIND, FINDS, LANDS, WEATHER, type Find, type FindChoice, type Weather } from './data/places';
import { needsMet } from './needs';
import { WISHES } from './data/wishes';
import { VIRTUE, VIRTUE_OF, pairOf, type Virtue } from './data/gifts';
import { INV, INVENTIONS, KEY_INVENTION, PREP_INVENTIONS, effectText, type InventionDef, type InventionEffect } from './data/inventions';

export const SAVE_VERSION = 1;

// ───────── RNG (mulberry32, state kept inside GameState for determinism) ─────────
export function rand(s: GameState): number {
  let t = (s.rng = (s.rng + 0x6d2b79f5) | 0);
  t = Math.imul(t ^ (t >>> 15), t | 1);
  t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
  return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
}
const randInt = (s: GameState, a: number, b: number) => a + Math.floor(rand(s) * (b - a + 1));
function pick<T>(s: GameState, arr: T[]): T { return arr[Math.floor(rand(s) * arr.length)]; }
const clamp = (v: number, a: number, b: number) => Math.max(a, Math.min(b, v));

// ───────── Helpers ─────────
/** How many years one turn takes; chosen when the family is founded. */
export type Step = 1 | 5 | 10;
export const stepOf = (s: GameState): Step => s.step ?? 10;
/**
 * A short turn is a closer life: more turns in every age, dearer discoveries, more that happens and more to decide. Ten years at a time is the quick run.
 * easy, hard: share of the difference from normal that applies; price: what an invention costs; mar: chance of a matchmaker per five years lived; fun: turns between comic events; wish: chance a relative has an idea; extra: chance of a second story in one turn.
 */
export const PACE: Record<Step, { name: string; desc: string; turns: string; min: number; slow: number; ev: number; crisis: number; deadly: number; flow: number; price: number; mar: number; fun: number; wish: number; extra: number; easy: number; hard: number }> = {
  1: { name: 'Год за годом', desc: 'Жизнь вблизи: больше событий и два дела в год.', turns: 'очень долгая игра, 6–7 часов', min: 48, slow: 4.2, ev: 1.1, crisis: 1, deadly: 1, flow: 0.45, price: 3.4, mar: 0.6, fun: 3, wish: 1, extra: 0.65, easy: 0.32, hard: 0.85 },
  5: { name: 'Поколение за поколением', desc: 'Золотая середина между людьми и историей.', turns: 'обычная игра, около 5 часов', min: 30, slow: 3, ev: 0.95, crisis: 0.72, deadly: 0.95, flow: 0.7, price: 2.4, mar: 1, fun: 5, wish: 0.6, extra: 0, easy: 0.6, hard: 0.95 },
  10: { name: 'Век за веком', desc: 'Быстрый пробег по эпохам и поколениям.', turns: 'короткая игра, 2–2,5 часа', min: MIN_TURNS_IN_ERA, slow: 2.4, ev: 0.9, crisis: 0.48, deadly: 0.95, flow: 1, price: 1.25, mar: 0.8, fun: 4, wish: 0.6, extra: 0, easy: 1, hard: 0.72 },
};
const pace = (s: GameState) => PACE[stepOf(s)];
/** What a year brings is less than what ten bring: every income, expense and event is measured by the length of the turn. */
/** Traditions work on their own once in so many years. */
export const steadyYears = (s: GameState) => Math.round(1 / pace(s).flow) * stepOf(s);
export const flowOf = (s: GameState) => pace(s).flow;
const part = (s: GameState, n: number) => (n ? Math.sign(n) * Math.max(1, Math.round(Math.abs(n) * flowOf(s))) : 0);
/** Small steady things come once in a few short turns, but whole. */
const steady = (s: GameState, turn = s.turn) => turn % Math.round(1 / flowOf(s)) === 0;
/** What an event asks for, in the measure of this pace (Unity is always counted out of a hundred). */
export const askOf = (s: GameState, k: StatKey, n: number) => (k === 'unity' ? n : Math.max(1, Math.round(n * flowOf(s))));
/** 1 год, 5 лет, 22 года. */
export const yearsText = (n: number) => `${n} ${n % 10 === 1 && n % 100 !== 11 ? 'год' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'года' : 'лет'}`;
export const ageOf = (s: GameState, c: Character) => (c.status === 'dead' ? (c.deathYear ?? s.year) : s.year) - c.birthYear;
export function stageOf(age: number): Stage {
  if (age < 14) return 'child';
  if (age < 18) return 'youth';
  if (age < 55) return 'adult';
  return 'elder';
}
export const living = (s: GameState) => Object.values(s.characters).filter((c) => c.status === 'alive');
export const livingBlood = (s: GameState) => living(s).filter((c) => c.blood);
export const head = (s: GameState) => s.characters[s.headId];
/** Has the family made its first fire yet? */
export const hasFire = (s: GameState) => !!s.flags.fire || s.turn > 0 || s.era > 0;
/** Which activities the family already knows. In the stone age they are discovered through the story. */
export function unlockedFocus(s: GameState): Record<FocusKind, boolean> {
  if (s.era > 0) return { hearth: true, craft: true, lore: true, community: true };
  return { hearth: hasFire(s), craft: true, lore: !!s.flags.lore, community: !!s.flags.community };
}
/** Stats appear only once the family has the matching activity. */
export function unlockedStats(s: GameState): Record<StatKey, boolean> {
  const f = unlockedFocus(s);
  return { wealth: s.turn > 0 || s.era > 0, unity: f.hearth, knowledge: f.lore, honor: f.community };
}
export function lockHint(k: FocusKind): string {
  return k === 'lore' ? 'Ещё не открыто: однажды кто-то в семье возьмёт уголь и начнёт рисовать на камне.'
    : k === 'community' ? 'Ещё не открыто: род пока не встречал других людей.'
    : k === 'hearth' ? 'Сначала нужно добыть огонь.' : '';
}
/** The family's title grows with its wealth and fame; in modern times it becomes a surname. */
export function familyTitle(s: GameState): string {
  const h = s.stats.honor, w = s.stats.wealth, n = s.familyName;
  if (s.era <= 1) return `Род ${n}`;
  if (s.era === 2) return h >= 50 ? `Знатный род ${n}` : `Род ${n}`;
  if (s.era === 3) return h >= 60 && w >= 50 ? `Княжеский дом ${n}` : h >= 35 ? `Дом ${n}` : `Род ${n}`;
  const sur = s.surname ?? SURNAMES[n] ?? null;
  if (!sur) return familyTitleFor(n, s.era);
  return `${h >= 70 && w >= 60 ? 'Династия' : 'Семья'} ${genPlural(sur)}`;
}
/** Fixed once when the family enters the industrial age. */
function chooseSurname(s: GameState) {
  if (s.surname) return;
  const own = SURNAMES[s.familyName];
  if (own) { s.surname = own; s.surnameWhy = `Имя рода ${s.familyName} стало фамилией: ${own}.`; return; }
  const ft = s.focusTurns ?? {};
  const top = (Object.keys(DEED_SURNAMES) as FocusKind[]).sort((a, b) => (ft[b] ?? 0) - (ft[a] ?? 0))[0];
  const [sur, why] = DEED_SURNAMES[top];
  s.surname = sur;
  s.surnameWhy = `Имя «${s.familyName}» не стало фамилией. Семью прозвали ${genPlural(sur).replace(/ых$/, 'ыми')} — ${why}.`;
}
/** Name with surname once surnames exist (industrial era onwards). */
export const fullName = (s: GameState, c: Character) => (s.era >= 4 && (c.blood || c.spouseId) ? `${c.name} ${s.surname ? surnameFromPlural(s.surname, c.sex) : surnameOf(s.familyName, c.sex)}` : c.name);

/** The name a person is known by: a byname earned on the road stays with him in every story, on the tree and on the tombstone. */
export const known = (c: Pick<Character, 'name' | 'nick'>) => (c.nick ? `${c.name} ${c.nick}` : c.name);
export function fillText(s: GameState, text: string, actorId?: string, heirloom?: HeirloomId): string {
  const a = actorId ? s.characters[actorId] : undefined;
  const h = head(s);
  return text
    .replace(/\{a:([^|}]*)\|([^}]*)\}/g, (_m, m, f) => (a?.sex === 'f' ? f : m))
    .replace(/\{h:([^|}]*)\|([^}]*)\}/g, (_m, m, f) => (h?.sex === 'f' ? f : m))
    .replace(/\{o:([^|}]*)\|([^}]*)\}/g, (_m, m, f) => (s.willSex === 'f' ? f : m))
    .replace(/\{old\}/g, s.willOf ?? 'Предок')
    .replace(/\{actor\}/, a ? known(a) : 'Кто-то') // in full once, then simply by name
    .replace(/\{actor\}/g, a?.name ?? 'Кто-то')
    .replace(/\{head\}/, h ? known(h) : '').replace(/\{head\}/g, h?.name ?? '')
    .replace(/\{family\}/g, familyTitle(s))
    .replace(/\{relic\}/g, heirloom ? HEIRLOOMS[heirloom].name : 'реликвия');
}

const pendingFaces = new Set<number>();
function freeFace(s: GameState): number {
  const used = new Set([...living(s).map((c) => c.look.face ?? -1), ...pendingFaces]);
  const free = Array.from({ length: 9 }, (_, i) => i).filter((i) => !used.has(i));
  const f = free.length ? pick(s, free) : randInt(s, 0, 8);
  pendingFaces.add(f);
  return f;
}
function randomLook(s: GameState, sex: Sex, parents?: Character[]): Look {
  const p = parents && parents.length ? pick(s, parents) : undefined;
  return {
    face: freeFace(s),
    skin: p && rand(s) < 0.7 ? p.look.skin : randInt(s, 0, 4),
    hair: p && rand(s) < 0.7 ? p.look.hair : randInt(s, 0, 5),
    style: randInt(s, 0, 3),
    beard: sex === 'm' && rand(s) < 0.6,
    build: 0.92 + rand(s) * 0.16,
    cloth: randInt(s, 0, 3),
  };
}

const pendingNames = new Set<string>();
function eraName(s: GameState, sex: Sex): string {
  // avoid every name ever used in the family (and names offered in the current proposal)
  const used = new Set([...Object.values(s.characters).map((c) => c.name), ...pendingNames]);
  const list = NAMES[s.era][sex];
  let free = list.filter((n) => !used.has(n));
  // borrow from neighbouring eras, then number the name — never give two people the same name
  if (!free.length) free = [...(NAMES[s.era - 1]?.[sex] ?? []), ...(NAMES[s.era + 1]?.[sex] ?? [])].filter((n) => !used.has(n));
  if (!free.length) { const recent = new Set([...Object.values(s.characters).filter((c) => c.status === 'alive' || s.year - (c.deathYear ?? c.leftYear ?? s.year) < 80).map((c) => c.name), ...pendingNames]); free = list.filter((n) => !recent.has(n)); }
  if (!free.length) for (const r of ['II', 'III', 'IV', 'V', 'VI', 'VII', 'VIII', 'IX', 'X', 'XI', 'XII']) { free = list.map((n) => `${n} ${r}`).filter((n) => !used.has(n)); if (free.length) break; }
  const name = free.length ? pick(s, free) : `${pick(s, list)} ${s.year}`;
  pendingNames.add(name);
  return name;
}

function randomTraits(s: GameState, n: number, pool: TraitId[] = ALL_TRAITS): TraitId[] {
  const out: TraitId[] = [];
  let guard = 0;
  while (out.length < n && guard++ < 50) {
    const t = pick(s, pool);
    if (out.includes(t)) continue;
    if ((t === 'hardy' && out.includes('frail')) || (t === 'frail' && out.includes('hardy'))) continue;
    out.push(t);
  }
  return out;
}

function addTrait(c: Character, t: TraitId) {
  if (c.traits.includes(t)) return false;
  if (t === 'hardy') c.traits = c.traits.filter((x) => x !== 'frail');
  if (t === 'frail') c.traits = c.traits.filter((x) => x !== 'hardy');
  if (c.traits.length >= 3) c.traits.shift();
  c.traits.push(t);
  return true;
}

function newChar(s: GameState, p: Partial<Character> & { sex: Sex; birthYear: number; name: string }): Character {
  const id = 'c' + s.nextId++;
  const c: Character = {
    id, traits: [], blood: true, loyalty: 30, generation: 1, status: 'alive',
    look: randomLook(s, p.sex), notes: [], ...p,
  };
  s.characters[id] = c;
  return c;
}

export function log(s: GameState, text: string, kind: GameState['chronicle'][number]['kind']) {
  s.chronicle.push({ year: s.year, era: s.era, text, kind });
}

function relationTo(s: GameState, c: Character, ref: Character): string {
  if (c.id === ref.id) return 'глава рода';
  if (ref.spouseId === c.id) return c.sex === 'm' ? 'муж' : 'жена';
  if (c.fatherId === ref.id || c.motherId === ref.id) return c.sex === 'm' ? 'сын' : 'дочь';
  if (ref.fatherId === c.id || ref.motherId === c.id) return c.sex === 'm' ? 'отец' : 'мать';
  const parentsOf = (x: Character) => [x.fatherId, x.motherId].filter(Boolean) as string[];
  const rp = parentsOf(ref);
  const cp = parentsOf(c);
  if (rp.some((p) => cp.includes(p))) return c.sex === 'm' ? 'брат' : 'сестра';
  if (cp.some((p) => { const pc = s.characters[p]; return pc && (pc.fatherId === ref.id || pc.motherId === ref.id); })) return c.sex === 'm' ? 'внук' : 'внучка';
  if (rp.some((p) => { const pc = s.characters[p]; return pc && (pc.fatherId === c.id || pc.motherId === c.id); })) return c.sex === 'm' ? 'дед' : 'бабушка';
  if (c.spouseId) {
    const sp = s.characters[c.spouseId];
    if (sp && (sp.fatherId === ref.id || sp.motherId === ref.id)) return c.sex === 'm' ? 'зять' : 'невестка';
  }
  if (cp.some((p) => rp.some((q) => { const a = s.characters[p]; const b = s.characters[q]; return a && b && ((a.fatherId && a.fatherId === b.fatherId) || (a.motherId && a.motherId === b.motherId)); }))) return c.sex === 'm' ? 'двоюродный брат' : 'двоюродная сестра';
  if (cp.some((p) => rp.some((q) => { const sib = s.characters[p]; const rq = s.characters[q]; return sib && rq && ((sib.fatherId && sib.fatherId === rq.fatherId) || (sib.motherId && sib.motherId === rq.motherId)); }))) return c.sex === 'm' ? 'племянник' : 'племянница';
  return c.blood ? 'родич' : (c.sex === 'm' ? 'свойственник' : 'свойственница');
}
export const relationToHead = (s: GameState, c: Character) => relationTo(s, c, head(s));

// ───────── New game ─────────
export function createGame(seed: number, familyName?: string): GameState {
  pendingNames.clear();
  pendingFaces.clear();
  const s: GameState = {
    version: SAVE_VERSION, seed, rng: seed | 0, familyName: familyName || '',
    year: 0, turn: 0, era: 0, turnsInEra: 0,
    stats: { wealth: 32, knowledge: 0, honor: 18, unity: 60 },
    focus: 'craft', characters: {}, nextId: 1, headId: '', heads: [],
    heirlooms: [], lostHeirlooms: [], traditions: [], flags: {}, seenEvents: [], queue: [],
    chronicle: [], interactedThisTurn: false, phase: 'setup', eraTurns: [0, 0, 0, 0, 0, 0, 0], discoveries: [],
  };
  if (!s.familyName) s.familyName = pick(s, FAMILY_NAMES);
  // Two possible founders: a young man and a young woman. The player picks who starts the story alone.
  const man = newChar(s, { name: eraName(s, 'm'), sex: 'm', birthYear: -randInt(s, 17, 19), generation: 1, traits: randomTraits(s, 2, GOOD_TRAITS), loyalty: 60 });
  newChar(s, { name: eraName(s, 'f'), sex: 'f', birthYear: -randInt(s, 17, 19), generation: 1, traits: randomTraits(s, 2, GOOD_TRAITS), loyalty: 60 });
  s.stats = { wealth: 22, knowledge: 0, honor: 10, unity: 55 };
  s.headId = man.id;
  s.heirlooms.push({ id: 'spear', year: 0, era: 0, by: man.name });
  return s;
}

/** Called from the founder-selection screen. */
export function chooseFounder(prev: GameState, founderId: string): GameState {
  const s = structuredClone(prev);
  const f = s.characters[founderId];
  for (const id of Object.keys(s.characters)) if (id !== founderId) delete s.characters[id];
  s.headId = f.id;
  f.wasHead = true;
  s.heads = [f.id];
  s.heirlooms[0].by = f.name;
  s.phase = 'play';
  log(s, `${f.name}, ${f.sex === 'm' ? 'одинокий охотник' : 'одинокая охотница'}, ${f.sex === 'm' ? 'нашёл' : 'нашла'} укрытие в пещере у реки. Так началась история: ${familyTitle(s)}.`, 'head');
  s.queue.push({ kind: 'event', eventId: 'first_fire', actorId: f.id });
  s.seenEvents.push('first_fire');
  s.discoveries.push({ name: FIRST_DISCOVERY, by: f.name, year: 0, era: 0 });
  return s;
}

// ───────── Focus / turn ─────────
/** Everything that bends the rules now: the laws of the family and the sign of this decade. */
export function modOf(s: GameState, k: ModKey, sign = s.sign): number { let x = 1; for (const id of s.laws ?? []) x *= LAW[id]?.mod[k] ?? 1; if (s.oath) x *= OATH[s.oath.id]?.mod[k] ?? 1; if (s.gifts) x *= giftPair(s)?.mod[k] ?? 1; if (s.home) x *= HOMES[s.home].mod[k] ?? 1; return x * (sign ? SIGN[sign]?.mod[k] ?? 1 : 1); }
/** Three burdens to choose from at the gate of an age; the last age is a trial by itself. */
export const OATH_HONOR = 15;
const oathCard = (id: string, era: number) => ({ id, name: OATH[id].name[voiceOf(era)], text: oathText(OATH[id]) });
export const oathOffer = (s: GameState, era: number) => (era < 1 || era > 5 ? [] : [0, 1, 2].map((k) => oathCard(OATHS[(s.year + era + k * 2) % OATHS.length].id, era)));
export const oathView = (s: GameState) => (s.oath && OATH[s.oath.id] ? oathCard(s.oath.id, s.era) : undefined);
/** The age is over and the burden was carried: a relic for the shelf and honour. */
function payOath(s: GameState) {
  const o = oathView(s); if (!o) return; s.oath = undefined; s.oathsKept = (s.oathsKept ?? 0) + 1; addStat(s, 'honor', OATH_HONOR, `Испытание: ${o.name}`);
  const free = unownedRelics(s); let won = ''; if (free.length) { const rid = pick(s, free); s.heirlooms.push({ id: rid, year: s.year, era: s.era, by: head(s).name }); won = ` На полке новая реликвия: «${HEIRLOOMS[rid].name}».`; }
  log(s, `Испытание «${o.name}» пройдено.${won}`, 'era');
}
// ───────── Gifts of the ancestors: two of the dead stand behind the family, and together their characters make a new strength ─────────
export interface Ancestor { c: Character; virtue: Virtue; served: number; story: string[]; more: number }
/** Heads of the past and everyone who won a byname. */
export function ancestors(s: GameState): Ancestor[] {
  return Object.values(s.characters).filter((c) => c.status === 'dead' && c.id !== s.headId && (c.wasHead || c.nick)).flatMap((c) => {
    const t = c.traits.find((x) => VIRTUE_OF[x]); if (!t) return [];
    const served = s.giftYears?.[c.id] ?? 0, open = 2 + Math.floor(served / 20); // the longer he helps, the more of his life is told
    return [{ c, virtue: VIRTUE_OF[t]!, served, story: c.notes.slice(0, open).map((n) => `${n.year} год. ${n.text}`), more: Math.max(0, c.notes.length - open) }];
  });
}
export function giftPair(s: GameState, ids = s.gifts?.ids) {
  if (!ids) return undefined; const [a, b] = ids.map((id) => s.characters[id]?.traits.map((t) => VIRTUE_OF[t]).find(Boolean)); return a && b ? pairOf(a, b) : undefined;
}
export const giftView = (s: GameState, ids = s.gifts?.ids) => { const p = giftPair(s, ids); return p ? { name: p.name, text: modText(p.mod), hints: modHints(p.mod) } : undefined; };
/** The choice is made once by every head of the family. */
export const giftOpen = (s: GameState) => s.gifts?.head !== s.headId && ancestors(s).length >= 2;
export function chooseGifts(prev: GameState, ids: [string, string]): GameState {
  if (!giftOpen(prev) || ids[0] === ids[1] || !ids.every((id) => ancestors(prev).some((a) => a.c.id === id))) return prev;
  const s = structuredClone(prev); s.gifts = { ids, head: s.headId }; const v = giftView(s)!;
  log(s, `За родом встали ${ids.map((id) => known(s.characters[id])).join(' и ')}: «${v.name}» (${v.text}).`, 'head'); return s;
}

// ───────── Ideas of the family: somebody wants something of his own ─────────
export const wishView = (s: GameState) => { const w = s.wish && WISHES.find((x) => x.id === s.wish!.id), c = s.wish && s.characters[s.wish.who]; return w && c?.status === 'alive' ? { who: c, title: w.title[voiceOf(s.era)] } : undefined; };
export function openWish(prev: GameState): GameState {
  if (prev.phase !== 'play' || prev.queue.length || !wishView(prev)) return prev;
  const s = structuredClone(prev), w = s.wish!; s.wish = undefined; s.queue.push({ kind: 'event', eventId: `wish_${w.id}_${voiceOf(s.era)}`, actorId: w.who }); return s;
}
/** An idea nobody listened to turns into an offence; where ideas come every year, each one offends less. */
function wishMissed(s: GameState, lines: string[]) {
  const w = wishView(s); s.wish = undefined; if (!w) return; w.who.loyalty = clamp(w.who.loyalty - (pace(s).wish >= 1 ? 3 : 6), -100, 100); lines.push(`${w.who.name} в обиде: затею «${w.title}» никто не услышал.`);
}
function wishTick(s: GameState) {
  if (s.phase !== 'play' || rand(s) > pace(s).wish) return; const seen = s.wishSeen ?? [];
  const ideas = (old: string[]) => living(s).filter((c) => c.id !== s.headId && ageOf(s, c) >= 14 && ageOf(s, c) < 75).flatMap((c) => WISHES.filter((w) => c.traits.includes(w.trait) && !old.includes(w.id)).map((w) => ({ who: c.id, id: w.id })));
  let all = ideas(seen);
  // where ideas come every year, old ones return at once instead of leaving a year empty
  if (!all.length && pace(s).wish >= 1 && seen.length > 5) { s.wishSeen = seen.slice(-5); all = ideas(s.wishSeen); }
  if (!all.length) { if (seen.length > 5) s.wishSeen = seen.slice(-5); return; }
  s.wish = pick(s, all); s.wishSeen = [...(s.wishSeen ?? []), s.wish.id];
}
export const lawList = (s: GameState) => (s.laws ?? []).filter((id) => LAW[id]).map((id) => ({ era: +id.split(':')[0], name: LAW[id].name, text: modText(LAW[id].mod) }));
export function signView(s: GameState) { const x = s.sign ? SIGN[s.sign] : undefined; const v = voiceOf(s.era); return x ? { id: x.id, name: x.name[v], say: x.say[v], good: x.good, hints: modHints(x.mod), text: modText(x.mod) } : null; }
/** The same work turn after turn brings less: people tire, game leaves, ideas run dry. */
export const tired = (s: GameState, f: FocusKind) => (s.lastFocus === f && s.era > 0 ? Math.min(0.36, 0.12 * Math.max(0, (s.focusRow ?? 0) - 1)) : 0);
/** What the house can keep; everything above it spoils, is stolen or lent and lost. */
export const storeOf = (s: GameState) => Math.round(26 + s.era * 9 + upkeep(s) / flowOf(s) * 1.5 + 12 * houseLevel(s));
export const spoil = (s: GameState) => { const over = s.stats.wealth - storeOf(s); return over > 0 ? Math.max(1, Math.round(over * 0.3 * flowOf(s))) : 0; };
export function focusGain(s: GameState, focus: FocusKind): { stat: StatKey; amount: number; helpers: string[] } {
  const stat = FOCUS_STAT[focus];
  const adults = living(s).filter((c) => { const a = ageOf(s, c); return a >= 14 && !c.vice; });
  const helpers: string[] = [];
  let bonus = 0;
  for (const c of adults) {
    const n = c.traits.filter((t) => TRAITS[t].focus === focus).length;
    if (n) { bonus += 2 * n; helpers.push(c.name); }
  }
  const base = stat === 'knowledge' ? 5 : stat === 'honor' ? 5 : stat === 'unity' ? 7 : 6;
  const workers = Math.min(adults.length, 10);
  const amount = Math.round((base + Math.min(bonus * 0.75, 8) + (stat === 'wealth' ? Math.round(workers) : 0) + invGain(s, focus)) * diff(s).gain * flowOf(s) * modOf(s, focus) * (1 - tired(s, focus)));
  return { stat, amount, helpers };
}

/** Plain words behind the number under an occupation. */
export function gainWhy(s: GameState, f: FocusKind): string {
  const g = focusGain(s, f), n = living(s).filter((c) => ageOf(s, c) >= 14 && !c.vice).length; const at = (step: Step) => focusGain({ ...s, step }, f).amount;
  const bits = [`Весь род занят этим ${yearsText(stepOf(s))}. ${STAT_NAMES[g.stat]}: +${g.amount}.`];
  if (g.stat === 'wealth') bits.push(`Рабочих рук: ${n}, чем их больше, тем больше достатка.`);
  { const tr = tired(s, f); if (tr) bits.push(`Род занят этим без перерыва и устал: −${Math.round(tr * 100)}%. Смените занятие на ${yearsText(stepOf(s))}, и силы вернутся.`); }
  if (g.helpers.length) bits.push(`По душе это дело: ${g.helpers.slice(0, 3).join(', ')} (прибавка).`);
  if (stepOf(s) < 10) bits.push(`За десять лет было бы +${at(10)}: за короткий срок и доход меньше.`);
  return bits.join(' ');
}
const DIFF = {
  easy: { death: 0.5, upkeep: 0.8, gain: 1.3, risk: 0.5, crisis: 0.5, birth: 1, spread: 0.4, mercy: true },
  normal: { death: 1, upkeep: 1, gain: 1, risk: 1.06, crisis: 1, birth: 1, spread: 0.55, mercy: true },
  hard: { death: 1.3, upkeep: 1.2, gain: 0.85, risk: 1.3, crisis: 1.5, birth: 0.9, spread: 0.2, mercy: false },
} as const;
/** Over many short turns luck evens out and any edge decides the game, so each pace takes only its own share of what sets easy and hard apart from normal. */
export const diff = (s: GameState) => {
  const k = s.difficulty ?? 'normal', d = DIFF[k], n = DIFF.normal; if (k === 'normal') return d;
  const w = pace(s)[k], mix = (a: number, b: number) => b + (a - b) * w;
  return { death: mix(d.death, n.death), upkeep: mix(d.upkeep, n.upkeep), gain: mix(d.gain, n.gain), risk: mix(d.risk, n.risk), crisis: mix(d.crisis, n.crisis), birth: mix(d.birth, n.birth), spread: mix(d.spread, n.spread), mercy: d.mercy };
};

/** Everyone eats one, big and small (one for two when a turn is a single year); the house itself asks for more with every age. */
export const mouthOf = (s: GameState) => (stepOf(s) === 1 ? 0.5 : 1);
export function upkeep(s: GameState) {
  const n = living(s).length;
  return Math.round((n * mouthOf(s) + s.era * flowOf(s)) * diff(s).upkeep * invMult(s, 'upkeep') * (1 - 0.08 * houseLevel(s)) * modOf(s, 'upkeep'));
}

export function canAdvance(s: GameState) {
  if (s.visit) return false; return s.phase === 'play' && s.queue.length === 0; }

function deathChance(s: GameState, c: Character): number {
  const a = ageOf(s, c);
  let p: number;
  // Before medicine many children never grew up: infancy is the most dangerous age of all
  const CHILD = [0.11, 0.1, 0.1, 0.09, 0.07, 0.03, 0.012];
  const medicine = (hasInv(s, 'vaccine') ? 0.5 : 1) * (hasInv(s, 'antibiotics') ? 0.5 : 1);
  if (a < 5) p = CHILD[s.era] * medicine; else if (a < 14) p = CHILD[s.era] * 0.45 * medicine; else if (a < 35) p = 0.015; else if (a < 45) p = 0.04; else if (a < 55) p = 0.09;
  else if (a < 62) p = 0.18; else if (a < 70) p = 0.32; else if (a < 78) p = 0.5; else p = 0.7;
  p *= ERAS[s.era].mortality;
  if (c.id === s.headId && s.year <= 30) p = 0; // the founder gets thirty years to start a family
  if (a >= 85) p = 1;
  if (a >= 58 && s.era >= 5 && a < 85) p *= 0.8; // medicine
  for (const t of c.traits) p *= TRAITS[t].mortality ?? 1;
  if (c.vice) p *= 1.8;
  if (s.flags.plague && s.era === 3) p *= hasInv(s, 'herbal') || hasInv(s, 'aqueduct') ? 1.4 : 2;
  if (s.stats.wealth < Math.max(4, part(s, 10))) p *= 1.7;
  p *= diff(s).death * invMult(s, 'mortality') * modOf(s, 'death');
  if (s.boons?.healer) p *= 0.5;
  if (diff(s).mercy && c.blood && livingBlood(s).length <= 5 && a < 60) p *= s.difficulty === 'easy' ? 0.2 : 0.26; // fate spares the last of the line, a little
  p = clamp(p, 0, 1);
  if (a >= 95) return 1; if (a >= 85) p = Math.max(p, 0.85); // nobody outlives nature, whatever helps them
  return 1 - (1 - p) ** (stepOf(s) / 6); // odds were tuned per 5 years; slightly gentler per year
}

const CHILD_CAUSES = ['умер в детстве от лихорадки', 'не пережил суровой зимы', 'умер от детской хвори', 'сгорел от жара за три дня'];
const CHILD_CAUSES_F = ['умерла в детстве от лихорадки', 'не пережила суровой зимы', 'умерла от детской хвори', 'сгорела от жара за три дня'];

export function killCharacter(s: GameState, c: Character, cause: string) {
  if (c.status !== 'alive') return;
  c.status = 'dead';
  c.deathYear = s.year;
  c.deathCause = cause;
  c.notes.push({ year: s.year, text: cause[0].toUpperCase() + cause.slice(1) + '.' });
  log(s, `${known(c)} (${ageOf(s, c)}) — ${cause}.`, 'death');
  if (c.id === s.headId) handleHeadLoss(s, c.id);
  else checkExtinction(s);
}

function checkExtinction(s: GameState): boolean {
  if (s.phase !== 'play') return true;
  if (livingBlood(s).length === 0) {
    s.phase = 'ending';
    s.queue = [];
    s.ending = { kind: 'extinct', era: s.era, year: s.year };
    log(s, `Не осталось никого, кто продолжил бы род ${s.familyName}. Род угас.`, 'death');
    return true;
  }
  return false;
}

function handleHeadLoss(s: GameState, deceasedId: string) {
  if (checkExtinction(s)) return;
  if (s.queue.some((q) => q.kind === 'succession')) return;
  s.queue.unshift({ kind: 'succession', deceasedId });
}

function makeLeave(s: GameState, c: Character, why: string) {
  if (c.status !== 'alive' || c.id === s.headId) return;
  const youngLeft = livingBlood(s).filter((x) => x.id !== c.id && x.id !== s.headId && ageOf(s, x) < 45).length;
  if (livingBlood(s).filter((x) => x.id !== c.id && ageOf(s, x) >= 0).length < 2 || (c.blood && !c.exiled && ageOf(s, c) < 45 && youngLeft < 2)) {
    c.notes.push({ year: s.year, text: 'Хотел' + (c.sex === 'm' ? '' : 'а') + ' уйти, но остал' + (c.sex === 'm' ? 'ся' : 'ась') + ': роду нужны руки.' });
    log(s, `${c.name} ${c.sex === 'm' ? 'остался' : 'осталась'} дома: род слишком мал, чтобы расходиться.`, 'info');
    return;
  }
  const group = [c];
  if (c.spouseId) { const sp = s.characters[c.spouseId]; if (sp?.status === 'alive' && sp.id !== s.headId) group.push(sp); }
  // young children leave with parents
  // children go with a parent only if that parent is of the blood and the family keeps enough heirs;
  // a married-in spouse who leaves cannot take the line's children away
  if (c.blood) {
    const kids = living(s).filter((k) => (k.fatherId === c.id || k.motherId === c.id) && ageOf(s, k) < 16 && k.id !== s.headId);
    const remain = livingBlood(s).filter((x) => !group.includes(x) && !kids.includes(x) && ageOf(s, x) < 45).length;
    if (remain >= 2) group.push(...kids);
  }
  for (const g of group) { g.status = 'left'; g.leftYear = s.year; }
  c.notes.push({ year: s.year, text: c.sex === 'm' ? why : why.replace('Ушёл', 'Ушла').replace('Уехал', 'Уехала').replace('Эмигрировал', 'Эмигрировала').replace('Улетел', 'Улетела').replace('Основал', 'Основала') });
  const extra = group.length > 1 ? ` (вместе с ${group.length - 1} ${group.length - 1 === 1 ? 'родным' : 'родными'})` : '';
  log(s, `${c.name} ${c.sex === 'm' ? 'покинул' : 'покинула'} дом${extra} и ${c.sex === 'm' ? 'основал' : 'основала'} новую ветвь рода.`, 'branch');
  checkExtinction(s);
}

function bornChild(s: GameState, mother: Character, father: Character | undefined, lines: string[]) {
  const sex: Sex = rand(s) < 0.5 ? 'm' : 'f';
  const parents = [mother, father].filter(Boolean) as Character[];
  const traits: TraitId[] = [];
  for (const p of parents) for (const t of p.traits) if (rand(s) < 0.3 && !traits.includes(t) && traits.length < 2) traits.push(t);
  if (traits.length < 2 && rand(s) < 0.45) { const t = pick(s, ALL_TRAITS); if (!traits.includes(t)) traits.push(t); }
  if (traits.includes('hardy') && traits.includes('frail')) traits.splice(traits.indexOf('frail'), 1);
  const blood = mother.blood || !!father?.blood;
  const gen = Math.max(...parents.map((p) => p.generation)) + 1;
  const c = newChar(s, {
    name: eraName(s, sex), sex, birthYear: s.year - randInt(s, 0, Math.max(0, stepOf(s) - 2)), generation: gen,
    fatherId: father?.id, motherId: mother.id, traits, blood, loyalty: 45, look: randomLook(s, sex, parents),
  });
  c.notes.push({ year: c.birthYear, text: 'Родил' + (sex === 'm' ? 'ся' : 'ась') + ` в эпоху «${ERAS[s.era].name}».` });
  const line = `${sex === 'm' ? 'Родился сын' : 'Родилась дочь'} — ${c.name}. ${father ? `Родители: ${mother.name} и ${father.name}` : `Мать: ${mother.name}`}.`;
  lines.push(line);
  log(s, line, 'birth');
  // a married-in spouse's family may raise the child in their own line (decided once, saved with the game)
  const outsider = parents.find((p) => !p.blood);
  if (outsider && blood && !smallLine(s, c) && rand(s) < spouseLineChance(s)) {
    c.lineage = 'spouse'; c.status = 'left'; c.leftYear = s.year;
    c.notes.push({ year: s.year, text: `Растёт в роду ${outsider.sex === 'm' ? 'отца' : 'матери'}.` });
    const t = `${c.name} будет расти в семье ${outsider.name} — по их обычаю. Связь с родом сохранится, но наследником ${sex === 'm' ? 'он' : 'она'} не станет.`;
    lines.push(t); log(s, t, 'branch');
  }
  return c;
}

function fertileCouples(s: GameState) {
  return living(s).filter((c) => c.sex === 'f' && c.spouseId && s.characters[c.spouseId]?.status === 'alive' && ageOf(s, c) >= 17 && ageOf(s, c) <= 44 && (c.blood || s.characters[c.spouseId!].blood));
}

function applyTraditions(s: GameState) {
  if (!steady(s)) return;
  for (const t of s.traditions) for (const [k, v] of Object.entries(TRADITIONS[t].perTurn)) addStat(s, k as StatKey, v!);
}

/** Where the next wealth change comes from (for the turn ledger). The engine is synchronous, so a module-level label is safe. */
let SRC = 'События';
export function withSrc<T>(src: string, fn: () => T): T { const o = SRC; SRC = src; try { return fn(); } finally { SRC = o; } }

/** High Unity and Fame are hard to keep raising: gains shrink as they climb. */
function damp(s: GameState, k: StatKey, v: number): number {
  if (v <= 0) return v;
  const cur = s.stats[k];
  const f = k === 'unity' ? Math.max(0.3, 1 - Math.max(0, cur - 60) / 50)
    : k === 'honor' ? Math.max(0.3, 1 - Math.max(0, cur - 30) / 90)
    : k === 'wealth' ? Math.max(0.4, 1 - Math.max(0, cur - 60) / 150) : 1;
  return v >= 2 ? Math.max(1, Math.round(v * f)) : v;
}

export function addStat(s: GameState, k: StatKey, v: number, src?: string) {
  const before = s.stats[k];
  const dv = damp(s, k, v);
  // Unity is a share (0–100%); wealth, fame and knowledge are stocks that accumulate without a ceiling
  s.stats[k] = k === 'unity' ? clamp(before + dv, 0, 100) : Math.max(0, before + dv);
  if (k === 'wealth' && s.stats[k] !== before) (s.ledger ??= []).push({ src: src ?? SRC, v: s.stats[k] - before });
}

export function setFocus(prev: GameState, focus: FocusKind): GameState {
  if (!unlockedFocus(prev)[focus]) return prev;
  const s = structuredClone(prev); s.focus = focus; return s;
}

export function advanceTurn(prev: GameState, focus?: FocusKind): GameState {
  if (!canAdvance(prev)) return prev;
  pendingNames.clear();
  pendingFaces.clear();
  const s = structuredClone(prev);
  if (focus && unlockedFocus(s)[focus]) s.focus = focus;
  if (!unlockedFocus(s)[s.focus]) s.focus = 'craft';
  s.turn++; s.year += stepOf(s); s.turnsInEra++; s.eraTurns[s.era]++;
  s.interactedThisTurn = false;
  s.bought = [];
  if (s.boons) s.boons.healer = false;
  s.lastResult = undefined;
  const lines: string[] = [];
  wishMissed(s, lines); if (s.gifts) for (const id of s.gifts.ids) (s.giftYears ??= {})[id] = (s.giftYears[id] ?? 0) + stepOf(s);
  const carried = s.ledger ?? [];
  s.ledger = [];
  const startWealth = s.stats.wealth;

  // 1. Work
  s.flags['did_' + s.focus] = true;
  s.focusRow = s.lastFocus === s.focus ? (s.focusRow ?? 0) + 1 : 1; const tiredRow = s.focusRow; s.focusRow = tiredRow - 1; // counted after the work is done
  (s.focusTurns ??= {})[s.focus] = (s.focusTurns[s.focus] ?? 0) + 1;
  const g = focusGain(s, s.focus); s.lastFocus = s.focus; s.focusRow = tiredRow;
  const deed = s.deed && deedStatus(prev, s.deed).ok ? s.deed : undefined;
  const second = s.deed2 && s.deed2 !== deed && deedStatus(prev, s.deed2).ok ? s.deed2 : undefined;
  s.deed = undefined; s.deed2 = undefined; s.lastDeed = undefined;
  const plan = s.deedPlan; s.deedPlan = undefined;
  if (deed === 'explore') g.amount = Math.max(1, Math.round(g.amount * (1 - 0.15 * explorers(prev).length))); // every pair of hands on the road is missing at home
  addStat(s, g.stat, g.amount, `Занятие: ${ERAS[s.era].focusNames[s.focus]}`);
  if (second) doDeed(s, second, lines); // first, so that the story told afterwards is about the main deed
  if (deed) doDeed(s, deed, lines, plan);
  if (unlockedFocus(s).lore && steady(s)) addStat(s, 'knowledge', 1); // once the family records things, time itself teaches a little
  addStat(s, 'wealth', -upkeep(s), `Пропитание (${living(s).length} чел.)`);
  { const lost = spoil(s); if (lost) { addStat(s, 'wealth', -lost, 'Излишки: испортились и разошлись'); lines.push(`Кладовая полна (вмещает ${storeOf(s)}): излишки пропадают, −${lost} достатка.`); } }
  withSrc('Традиции', () => applyTraditions(s));
  // Unity and Fame fade unless they are tended
  // Unity is what holds the family together; it erodes every decade unless the family tends it
  const fade = fading(s); addStat(s, 'unity', -fade.unity);
  if (s.stats.unity <= 10) s.lowUnityTurns = (s.lowUnityTurns ?? 0) + 1; else s.lowUnityTurns = 0;
  if (fade.honor) addStat(s, 'honor', -fade.honor);
  vowTick(s, lines);
  resolveTrials(s, lines);
  rivalTick(s, lines);
  eraMechanic(s, lines);
  fates(s, lines);
  if (s.focus === 'hearth') for (const c of living(s)) c.loyalty = clamp(c.loyalty + 6, -100, 100);
  lines.push(`${ERAS[s.era].focusNames[s.focus]}: +${g.amount} ${STAT_NAMES[g.stat].toLowerCase()}.`);

  // 2. Hardship
  if (s.stats.wealth <= Math.max(3, part(s, 8))) {
    addStat(s, 'unity', part(s, -8));
    addStat(s, 'honor', part(s, -3));
    lines.push('ГОЛОД: запасы иссякли. Болезни косят слабых, в доме раздор.');
  }
  // grudges come due: deeply offended relatives leave and take a share
  for (const c of living(s)) {
    if (c.id === s.headId || c.loyalty > -30 || ageOf(s, c) < 16 || livingBlood(s).length < 3) continue;
    if (rand(s) < 0.3) {
      addStat(s, 'wealth', -8, `Ушедш${c.sex === 'm' ? 'ий' : 'ая'} в обиде: ${c.name}`);
      addStat(s, 'unity', -4);
      lines.push(`${c.name} не простил${c.sex === 'm' ? '' : 'а'} обиды и уш${c.sex === 'm' ? 'ёл' : 'ла'}, забрав часть запасов.`);
      makeLeave(s, c, 'Ушёл в обиде, забрав часть запасов.');
    }
  }

  // 3. Deaths
  for (const c of living(s)) {
    if (s.phase !== 'play') break;
    if (rand(s) < deathChance(s, c)) {
      const kid = ageOf(s, c) < 14;
      const cause = kid ? pick(s, c.sex === 'm' ? CHILD_CAUSES : CHILD_CAUSES_F) : (rand(s) < 0.3 && absurdEnd(s, c.id)) || fillText(s, pick(s, QUIET_ENDS[s.era]), c.id);
      lines.push(`${c.name} ${cause} (${ageOf(s, c)}).`);
      killCharacter(s, c, cause);
    }
  }
  if (s.phase !== 'play') { s.lastSummary = { year: s.year, lines }; s.lastLedger = { items: s.ledger ?? [], carried, start: startWealth - carried.reduce((a, x) => a + x.v, 0), end: s.stats.wealth }; return s; }

  // 4. Births
  const crowd = living(s).filter((c) => ageOf(s, c) < 60).length; // grandparents never stop children from being born
  for (const m of fertileCouples(s)) {
    let p = 0.45 * (0.7 + s.stats.unity / 200) * diff(s).birth * invMult(s, 'birth') * modOf(s, 'birth');
    if (stepOf(s) === 10) p *= 1.5; // two rolls in ten years cannot catch every spring
    if (livingBlood(s).length <= 4) p *= 2;
    if (livingBlood(s).length <= 1) p = Math.max(p, 0.85); // the founder's line must get its chance
    if (crowd >= 6) p *= 0.6;
    if (crowd >= 8) p *= 0.5;
    if (crowd >= 11) p = 0;
    // one roll per five years, so families grow as fast as before
    if (stepOf(s) === 1) p = 1 - (1 - Math.min(p, 0.95)) ** 0.2;
    for (let k = 0; k < stepOf(s) / 5; k++) if (rand(s) < p * (k ? 0.8 : 1)) bornChild(s, m, s.characters[m.spouseId!], lines);
  }

  // 5. Branches leave naturally when house is crowded / low unity
  const others = living(s).filter((c) => c.blood && c.id !== s.headId && ageOf(s, c) >= 22 && ageOf(s, c) < 55);
  for (const c of others) {
    if (livingBlood(s).length <= 4) break;
    // someone young of the blood must stay to carry the line on
    if (livingBlood(s).filter((x) => x.id !== c.id && x.id !== s.headId && ageOf(s, x) < 40).length < 2) continue;
    const crowded = living(s).length > 11;
    const grumpy = s.stats.unity < 25 && c.loyalty < 0;
    const restless = c.traits.includes('restless') ? 0.08 : 0;
    const p = (crowded && c.spouseId ? 0.22 : 0) + (grumpy ? 0.35 : 0) + restless;
    if (p > 0 && rand(s) < (p * stepOf(s)) / 10) {
      lines.push(`${c.name} ${c.sex === 'm' ? 'ушёл' : 'ушла'} строить собственный дом.`);
      makeLeave(s, c, grumpy ? 'Ушёл из дома после раздоров.' : 'Основал собственный дом.');
    }
  }

  echoes(s, lines);

  // 6. Era check / finale / events
  s.lastSummary = { year: s.year, lines };
  if (s.phase !== 'play') { s.lastLedger = { items: s.ledger ?? [], carried, start: startWealth - carried.reduce((a, x) => a + x.v, 0), end: s.stats.wealth }; s.ledger = []; return s; }
  const title = familyTitle(s);
  if (s.titleLast && s.titleLast !== title && s.titleLast.split(' ').slice(-1)[0] === title.split(' ').slice(-1)[0]) {
    const t = `Положение рода изменилось: теперь это ${title}.`; lines.push(t); log(s, t, 'era');
  }
  s.titleLast = title;
  worldKick(s);
  if ((s.lowUnityTurns ?? 0) >= 3 && s.phase === 'play') {
    s.phase = 'ending'; s.ending = { kind: 'scattered', era: s.era, year: s.year }; s.queue = [];
    log(s, 'Единства не осталось. Родные разошлись по свету, и род перестал быть родом.', 'era');
    s.lastSummary = { year: s.year, lines: [...lines, 'Семья распалась.'] };
    s.lastLedger = { items: s.ledger ?? [], carried, start: startWealth - carried.reduce((a, x) => a + x.v, 0), end: s.stats.wealth };
    return s;
  }
  worldTick(s, lines);
  const st = eraStatus(s);
  if (st.ready && !s.eraReady) {
    s.eraReady = true;
    lines.push(`НОВАЯ ЭПОХА ОТКРЫТА: «${ERAS[s.era + 1].name}». Переход — когда решите сами.`);
    log(s, `Мир готов к новой эпохе — «${ERAS[s.era + 1].name}». Род решит сам, когда сделать шаг.`, 'era');
  }
  // stone-age story beats that open new activities; asked twice at most, then life itself teaches
  const asked = (id: string) => s.chronicle.length && (s.askedBeats?.[id] ?? 0) >= 2, beat = (id: string) => { (s.askedBeats ??= {})[id] = (s.askedBeats[id] ?? 0) + 1; };
  if (s.era === 0 && !s.flags.lore && asked('charcoal')) { s.flags.lore = true; lines.push('Дети сами рисовать углём на стене. Теперь род хранить знания.'); }
  if (s.era === 0 && s.flags.lore && !s.flags.community && asked('tribe')) { s.flags.community = true; lines.push('Соседи приходить всё равно. Теперь у рода есть слава.'); }
  if (s.era === 0 && !s.flags.lore && s.turn >= 2 && s.turn % 2 === 0) { beat('charcoal'); s.queue.push({ kind: 'event', eventId: 'charcoal', actorId: pick(s, living(s)).id }); }
  else if (s.era === 0 && s.flags.lore && !s.flags.community && s.turn >= 4 && s.turn % 2 === 1) { beat('tribe'); s.queue.push({ kind: 'event', eventId: 'tribe' }); }
  askHome(s); if (s.turn >= 3 || s.era > 0) askLaw(s);
  omenTick(s, lines);
  const crisis = s.queue.length ? null : pickCrisis(s);
  if (crisis) s.queue.push(crisis);
  // every few turns something ridiculous happens
  const fun = !s.queue.length && s.turn - (s.lastFun ?? 0) >= pace(s).fun ? pickFun(s) : null;
  const ev = fun ? fun : ((crisis || s.queue.some((q) => q.kind === 'event')) && rand(s) < 0.5) || (s.turn > 5 && rand(s) < 1.1 - pace(s).ev) ? null : pickEvent(s);
  if (ev) s.queue.push(ev);
  // a closely lived year sometimes holds two stories
  if (ev && pace(s).extra && s.queue.length < 3 && rand(s) < pace(s).extra) { const more = pickEvent(s); if (more) s.queue.push(more); }
  for (let k = 0; k < stepOf(s) / 5; k++) { const mar = pace(s).mar < 1 && livingBlood(s).length > 1 && rand(s) > pace(s).mar ? null : pickMarriage(s); if (mar && (s.queue.length < 3 || !livingBlood(s).some((c) => c.spouseId))) s.queue.push(mar); }
  ownMatch(s, lines);
  signTick(s); wishTick(s);
  s.lastLedger = { items: s.ledger, carried, start: startWealth - carried.reduce((a, x) => a + x.v, 0), end: s.stats.wealth };
  s.ledger = [];
  return s;
}

// ───────── Events ─────────
function actorsFor(s: GameState, spec: GameEventDef['actor']): Character[] {
  const notHead = living(s).filter((c) => c.id !== s.headId);
  switch (spec) {
    case 'head': return [head(s)];
    case 'child': return notHead.filter((c) => c.blood && ageOf(s, c) < 14 && ageOf(s, c) >= 4);
    case 'youth': return notHead.filter((c) => c.blood && ageOf(s, c) >= 14 && ageOf(s, c) <= 26);
    case 'adult': return notHead.filter((c) => ageOf(s, c) >= 16 && ageOf(s, c) < 58);
    case 'elder': return living(s).filter((c) => ageOf(s, c) >= 55);
    case 'member': return notHead.filter((c) => ageOf(s, c) >= 8);
    case 'single': return singles(s);
    case 'suitor': return singles(s).filter((c) => ageOf(s, c) >= 18); // love stories are for grown people only
    case 'spouse': return notHead.filter((c) => !c.blood);
    default: return [];
  }
}
const singles = (s: GameState) => living(s).filter((c) => c.blood && !(c.spouseId && s.characters[c.spouseId]?.status === 'alive') && ageOf(s, c) >= 16 && ageOf(s, c) <= 45);

/** Told once, a story comes back much more rarely. */
const fresh = (s: GameState, e: GameEventDef) => 1 / (1 + 3 * (s.timesSeen?.[e.id] ?? 0));
function noteEvent(s: GameState, id: string) { s.seenEvents.push(id); (s.eventLast ??= {})[id] = s.turn; (s.timesSeen ??= {})[id] = (s.timesSeen[id] ?? 0) + 1; }
/** Stories whose very matter does not exist yet in the first ages: nobody divides land in a cave. */
const SINCE: Record<string, number> = { q_land: 1, oath_call: 2 };
function eventEligible(s: GameState, e: GameEventDef): boolean {
  if (s.era < (SINCE[e.id] ?? 0)) return false;
  if (e.eras && !e.eras.includes(s.era)) return false;
  if (e.once && s.seenEvents.includes(e.id)) return false;
  if (e.cond && !e.cond(s)) return false;
  if (e.needsHeirloom && s.heirlooms.length === 0) return false;
  if (e.actor && actorsFor(s, e.actor).length === 0) return false;
  if (!needsMet(s, e, (c) => ageOf(s, c))) return false;
  const last = s.eventLast?.[e.id];
  if (last !== undefined && s.turn - last < (e.cooldown ?? (e.crisis ? 6 : 9)) * (e.crisis ? 1 + (pace(s).slow - 1) / 3 : pace(s).slow * (1 + 0.5 * ((s.timesSeen?.[e.id] ?? 1) - 1)))) return false;
  return true;
}

/** What the family loses in a decade just by living: great unity and loud fame melt fastest. */
export function fading(s: GameState): { unity: number; honor: number } {
  const u = s.stats.unity, h = s.stats.honor;
  const f = modOf(s, 'fade') * flowOf(s);
  return { unity: Math.round(f * (2 + (u > 45 ? 1 : 0) + (u > 60 ? 2 : 0) + (u > 80 ? 3 : 0) + (living(s).length > 8 ? 1 : 0) + (s.era >= 4 ? 1 : 0))), honor: unlockedStats(s).honor && h > 12 ? Math.round(f * (1 + Math.floor(h / 14) + (h > 50 ? 2 : 0))) : 0 };
}
/** What the next ten years will surely bring, before chance has its say. */
export function forecast(s: GameState): { d: Record<StatKey, number>; death: number } {
  const g = focusGain(s, s.focus), f = fading(s); const d: Record<StatKey, number> = { wealth: -upkeep(s) - spoil({ ...s, stats: { ...s.stats, wealth: s.stats.wealth + (g.stat === 'wealth' ? g.amount : 0) - upkeep(s) } }), knowledge: unlockedFocus(s).lore && steady(s, s.turn + 1) ? 1 : 0, honor: -f.honor, unity: -f.unity };
  const c = s.deed ? deedCost(s, s.deed) : { n: 0 } as { stat?: StatKey; n: number };
  d[g.stat] += s.deed === 'explore' ? Math.max(1, Math.round(g.amount * (1 - 0.15 * explorers(s).length))) : g.amount; if (c.stat) d[c.stat] -= c.n;
  if (s.deed2) { const c2 = deedCost(s, s.deed2); if (c2.stat) d[c2.stat] -= c2.n; }
  if (steady(s, s.turn + 1)) for (const t of s.traditions) for (const [k, v] of Object.entries(TRADITIONS[t].perTurn)) d[k as StatKey] += v!;
  return { d, death: 1 - living(s).reduce((p, x) => p * (1 - Math.min(1, deathChance(s, x))), 1) };
}
const OMEN_GAP = { easy: 5, normal: 3, hard: 2 };
export const omenNeed = (s: GameState) => (s.omen ? askOf(s, s.omen.stat, OMEN_NEED[s.omen.stat][s.era]) : 0);
/** Threats are seen two decades ahead; the family has that long to get ready. */
function omenTick(s: GameState, lines: string[]) {
  if (s.omen) { if (s.turn < s.omen.at || s.queue.length) return; const adults = actorsFor(s, 'adult'); const k = s.omen.stat, id = omenId(k, s.era, s.omen.n); s.omen = undefined; s.omenLast = s.turn; if (!adults.length) return; s.queue.push({ kind: 'event', eventId: id, actorId: pick(s, adults).id }); noteEvent(s, id); return; }
  if (s.turn < 5 || s.turn - (s.omenLast ?? 0) < OMEN_GAP[s.difficulty ?? 'normal'] * pace(s).slow || livingBlood(s).length < 3) return;
  const u = unlockedStats(s); const pool = (['wealth', 'honor', 'unity'] as const).filter((k) => u[k]); const stat = pick(s, pool as unknown as ('wealth' | 'honor' | 'unity')[]);
  const fresher = Array.from({ length: OMEN_KINDS }, (_, i) => i).sort((a, b) => (s.timesSeen?.[omenId(stat, s.era, a)] ?? 0) - (s.timesSeen?.[omenId(stat, s.era, b)] ?? 0)); const least = s.timesSeen?.[omenId(stat, s.era, fresher[0])] ?? 0;
  const n = pick(s, fresher.filter((i) => (s.timesSeen?.[omenId(stat, s.era, i)] ?? 0) === least));
  s.omen = { stat, at: s.turn + 2, n }; lines.push(`Надвигается беда: «${OMEN_NAME(stat, s.era, n)}». Через ${yearsText(2 * stepOf(s))} понадобится: ${STAT_NAMES[stat].toLowerCase()} ${omenNeed(s)}.`);
}
// ───────── Vows ─────────
const vowCount = (s: GameState, k: VowKind): number => k === 'trips' ? s.trips ?? 0 : k === 'kids' ? Object.values(s.characters).filter((c) => c.motherId).length : k === 'invent' ? (s.inventions ?? []).length : k === 'house' ? Object.values(s.house ?? {}).reduce((a, b) => a + b, 0) : 0;
function makeVow(s: GameState, k: VowKind): NonNullable<GameState['vow']> {
  const st = s.stats; const need = k === 'trips' || k === 'invent' ? 2 : k === 'kids' ? (stepOf(s) === 1 ? 2 : 3) : k === 'house' ? 1 : k === 'honor' ? Math.round(Math.max(24, st.honor * 1.15 + 8)) : k === 'wealth' ? Math.round(Math.max(40 + s.era * 14, st.wealth * 1.3 + 10)) : clamp(Math.round(st.unity + 15), 60, 80);
  return { kind: k, need, due: s.turn + (k === 'kids' ? { 1: 18, 5: 7, 10: 4 }[stepOf(s)] : k === 'invent' ? Math.round(VOW_TIME[k] * pace(s).slow) : VOW_TIME[k]), from: s.willOf ?? '', base: vowCount(s, k) };
}
export function vowView(s: GameState) {
  const v = s.vow; if (!v) return null; const stat = v.kind === 'honor' || v.kind === 'wealth' || v.kind === 'unity';
  const have = Math.round(stat ? s.stats[v.kind as StatKey] : vowCount(s, v.kind) - v.base);
  return { ...v, stat, have, done: have >= v.need, left: Math.max(0, v.due - s.turn), goal: VOW_GOAL[v.kind](v.need) };
}
/** A promise is weighed every decade: kept at once when the goal is reached, broken when the time is out. */
function vowTick(s: GameState, lines: string[]) {
  const v = vowView(s); if (!v || (!v.done && v.left > 0)) return;
  s.vow = undefined; const eff = v.done ? VOW_WIN : VOW_LOSE;
  for (const [k, n] of Object.entries(eff) as [StatKey, number][]) if (unlockedStats(s)[k]) addStat(s, k, k === 'wealth' ? Math.round(n * (1 + s.era * 0.5)) : n, 'Клятва исполнена');
  if (v.done) s.vowsKept = (s.vowsKept ?? 0) + 1;
  const t = v.done ? `Клятва исполнена (${v.from}): ${v.goal}. Род гордится собой.` : `Клятва нарушена (${v.from}): не удалось ${v.goal}. Родным стыдно смотреть друг на друга.`;
  lines.push(t); log(s, t, 'head');
}
function pickWill(s: GameState, old: Character | undefined) {
  if (!old || s.vow || s.turn < 5 || s.turn - (s.willLast ?? -99) < 8 * pace(s).slow || ageOf(s, old) < 30 || rand(s) > 0.45) return;
  s.willLast = s.turn;
  const u = unlockedStats(s); const pool: VowKind[] = ['trips']; if (fertileCouples(s).length) pool.push('kids'); if (u.honor) pool.push('honor'); if (u.wealth) pool.push('wealth'); if (u.unity && s.stats.unity < 62) pool.push('unity', 'unity'); if (houseLevel(s) < 3) pool.push('house');
  if (INVENTIONS.filter((d) => d.era <= s.era && !d.branch && d.cost > 0 && !hasInv(s, d.id)).length >= 2) pool.push('invent');
  s.willOf = known(old); s.willSex = old.sex;
  s.queue.unshift({ kind: 'event', eventId: `will_${pick(s, pool)}_${voiceOf(s.era)}` });
}
/** Out of the cave: the family picks the land it will live on for ever. */
function askHome(s: GameState) { if (s.era > 0 && !s.home && !s.queue.some((q) => q.kind === 'event' && q.eventId === 'settle')) s.queue.push({ kind: 'event', eventId: 'settle' }); }
/** Each age asks once for a law; which three are offered is a matter of chance. */
function askLaw(s: GameState) { if (living(s).length < 3 || (s.laws ?? []).some((x) => x.startsWith(`${s.era}:`)) || s.queue.some((q) => q.kind === 'event' && q.eventId.startsWith('law_'))) return; s.queue.push({ kind: 'event', eventId: `law_${s.era}_${randInt(s, 0, LAW_TRIOS - 1)}` }); }
/** Nearly every second decade has a character of its own; the player sees it before choosing what to do. */
function signTick(s: GameState) {
  if (s.sign) s.signLast = s.sign; s.sign = undefined; if (s.turn < 4 || rand(s) > 0.48) return;
  const u = unlockedFocus(s); const pool = SIGNS.filter((x) => x.id !== s.signLast && (Object.keys(x.mod) as ModKey[]).every((k) => !(k in u) || u[k as FocusKind])); if (pool.length) s.sign = pick(s, pool).id;
}
function pickFun(s: GameState): Pending | null {
  const pool = EVENTS.filter((e) => e.id.startsWith('fun_') && eventEligible(s, e) && rested(s, e.id)); if (!pool.length) return null;
  const e = pick(s, pool); s.lastFun = s.turn; noteEvent(s, e.id); return { kind: 'event', eventId: e.id, actorId: e.actor ? pick(s, actorsFor(s, e.actor)).id : undefined };
}
/** An absurd end, each told only once in a story. */
function absurdEnd(s: GameState, id: string): string | null {
  const left = FUNNY_DEATHS[s.era].filter((x) => !s.laughed?.includes(x)); if (!left.length) return null;
  const x = pick(s, left); (s.laughed ??= []).push(x); return fillText(s, x, id);
}
function pickCrisis(s: GameState): Pending | null {
  if (s.turn < 3) return null;
  const weak = (['wealth', 'honor', 'unity'] as StatKey[]).filter((k) => s.stats[k] < askOf(s, k, 22)).length;
  const p = (0.26 + weak * 0.14 + Math.min(s.era, 4) * 0.03) * diff(s).crisis * pace(s).crisis * invMult(s, 'crisis') * modOf(s, 'crisis');
  if (rand(s) > p) return null;
  if (s.boons?.patron) { s.boons.patron = false; log(s, 'Беда прошла стороной: покровитель рода заступился за семью.', 'event'); return null; }
  const pool = EVENTS.filter((e) => e.crisis && eventEligible(s, e) && rested(s, e.id));
  if (!pool.length) return null;
  const weights = pool.map((e) => (e.weight ?? 1) * fresh(s, e));
  let r = rand(s) * weights.reduce((a, b) => a + b, 0);
  let chosen = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { chosen = pool[i]; break; } }
  noteEvent(s, chosen.id);
  const actor = chosen.actor ? pick(s, actorsFor(s, chosen.actor)) : undefined;
  const heirloom = chosen.needsHeirloom ? pick(s, s.heirlooms).id : undefined;
  return { kind: 'event', eventId: chosen.id, actorId: actor?.id, heirloom };
}

/** A story just told stays silent for a while, and every time it returns it waits longer. */
const REST: Record<Step, number> = { 1: 12, 5: 5, 10: 2 };
const rested = (s: GameState, id: string) => s.turn - (s.eventLast?.[id] ?? -999) >= REST[stepOf(s)] * (1 + (s.timesSeen?.[id] ?? 0));
const sagaLast = (s: GameState, id: string) => { const root = id.replace(/_[23][ab]$/, '_'); return Math.max(-99, ...Object.entries(s.eventLast ?? {}).filter(([k]) => k.startsWith(root)).map(([, t]) => t)); };
function pickEvent(s: GameState): Pending | null {
  const pool = EVENTS.filter((e) => !e.crisis && e.weight !== 0 && !e.id.startsWith('fun_') && eventEligible(s, e) && rested(s, e.id));
  // a saga that has begun is told further: its next chapter comes a few turns after the last one
  const next = EVENTS.filter((e) => /^day_sg_.*_[23][ab]$/.test(e.id) && e.eras!.includes(s.era) && !s.seenEvents.includes(e.id) && e.cond!(s) && needsMet(s, e, (c) => ageOf(s, c)) && s.turn - sagaLast(s, e.id) >= 2);
  if (next.length && rand(s) < 0.55) { const e = pick(s, next); noteEvent(s, e.id); return { kind: 'event', eventId: e.id }; }
  if (!pool.length) return null;
  // era-specific events are favoured
  const weights = pool.map((e) => (e.weight ?? 1) * (e.eras ? 3 : 1) * fresh(s, e));
  let r = rand(s) * weights.reduce((a, b) => a + b, 0);
  let chosen = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { chosen = pool[i]; break; } }
  noteEvent(s, chosen.id);
  const actor = chosen.actor ? pick(s, actorsFor(s, chosen.actor)) : undefined;
  const heirloom = chosen.needsHeirloom ? pick(s, s.heirlooms).id : undefined;
  return { kind: 'event', eventId: chosen.id, actorId: actor?.id, heirloom };
}

function makeCandidate(s: GameState, sex: Sex, age: number): Candidate {
  const noble = !!s.boons?.noble || (s.stats.honor >= 45 && rand(s) < 0.4 + s.stats.honor / 200);
  return {
    name: eraName(s, sex), sex, age: sex === 'f' ? clamp(Math.min(age, 32) - randInt(s, 0, 8), 17, 44) : clamp(age + randInt(s, -2, 5), 18, 50),
    traits: randomTraits(s, noble ? 2 : 1, rand(s) < 0.75 ? GOOD_TRAITS : ALL_TRAITS),
    look: randomLook(s, sex), noble,
  };
}

function pickMarriage(s: GameState): Pending | null {
  if (s.queue.filter((q) => q.kind === 'marriage').length >= stepOf(s) / 5) return null;
  const queued = new Set(s.queue.map((q) => q.kind === 'marriage' && q.actorId));
  const cand = singles(s).filter((c) => ageOf(s, c) >= 18 && !queued.has(c.id));
  if (!cand.length) return null;
  if (livingBlood(s).length >= 6 && s.turn % 2 === 1 && rand(s) < 0.5 && cand.every((c) => c.id !== s.headId)) return null;
  // head first if widowed & young, then the young women, whose years are short, then whoever has waited longest
  const rank = (c: Character) => (c.id === s.headId ? 0 : c.sex === 'f' && ageOf(s, c) <= 36 ? 1 : ageOf(s, c) <= 40 ? 2 : 3);
  cand.sort((a, b) => rank(a) - rank(b) || ageOf(s, b) - ageOf(s, a));
  const who = cand[0];
  const sex: Sex = who.sex === 'm' ? 'f' : 'm';
  return { kind: 'marriage', actorId: who.id, candidates: [makeCandidate(s, sex, ageOf(s, who)), makeCandidate(s, sex, ageOf(s, who))] };
}

/** Crises, and events where nothing is affordable, let the family pay what it has. */
export function relaxed(s: GameState, def: GameEventDef): boolean {
  return !!def.crisis || def.choices.every((c) => !choiceAvailable(s, c, false).ok);
}
export function choiceAvailable(s: GameState, ch: Choice, crisis = false): { ok: boolean; why?: string } {
  const r = ch.req;
  if (r?.stat && s.stats[r.stat[0]] < askOf(s, r.stat[0], r.stat[1])) return { ok: false, why: `Нужно: ${STAT_NAMES[r.stat[0]]} ${askOf(s, r.stat[0], r.stat[1])}+` };
  if (r?.flag && !s.flags[r.flag]) return { ok: false, why: 'Недоступно' };
  if (r?.elder && actorsFor(s, 'elder').length === 0) return { ok: false, why: 'Нужен старейшина' };
  if (r?.single && singles(s).length === 0) return { ok: false, why: 'Нет свободных женихов и невест' };
  if (ch.effects.some((e) => e.t === 'leave') && livingBlood(s).length < 3) return { ok: false, why: 'Род слишком мал, чтобы расходиться' };
  // auto-guard costly choices
  if (!crisis) for (const e of ch.effects) if (e.t === 'stat' && e.k === 'wealth' && e.v < -7 && s.stats.wealth < -part(s, e.v * eraLoss(s, 'wealth', -1)) && !r?.stat) return { ok: false, why: `Нужно: Достаток ${-part(s, e.v * eraLoss(s, 'wealth', -1))}+` };
  return { ok: true };
}

/** The very chance the dice are thrown against; the card shows the same number. */
export const riskP = (s: GameState, ch: Choice) => clamp((ch.risk?.p ?? 0) * diff(s).risk * modOf(s, 'risk') * (ch.risk?.effects.some((e) => e.t === 'death') ? pace(s).deadly : 1), 0, 1);
/** Short consequence hints shown under each option. */
export function effectHints(ch: Choice, s?: GameState): { text: string; good: boolean }[] {
  const out: { text: string; good: boolean }[] = [];
  const arrow = (v: number) => (Math.abs(v) >= 10 ? (v > 0 ? '▲▲' : '▼▼') : v > 0 ? '▲' : '▼');
  for (const e of ch.effects) {
    if (e.t === 'stat') out.push({ text: `${arrow(e.v)} ${STAT_NAMES[e.k]}`, good: e.v > 0 });
    else if (e.t === 'home') out.push(...modHints(HOMES[e.id].mod));
    else if (e.t === 'flag' && e.id === 'south') out.push({ text: 'Новое место', good: true });
    else if (e.t === 'law') out.push(...modHints(LAW[e.id].mod));
    else if (e.t === 'vow') { const v = s ? makeVow(s, e.id) : null; out.push({ text: v ? `Надо ${VOW_GOAL[e.id](v.need)}, срок ${yearsText((v.due - s!.turn) * stepOf(s!))}` : 'Клятва', good: true }, { text: 'Исполнить: +Единство, Слава, Достаток', good: true }, { text: 'Нарушить: −Единство, Слава', good: false }); }
    else if (e.t === 'stake') out.push(e.mult > 1 ? { text: `Весь достаток +${Math.round((e.mult - 1) * 100)}%`, good: true } : { text: e.mult === 0 ? 'Сгорит всё' : `Уйдёт ${Math.round((1 - e.mult) * 100)}% достатка`, good: false });
    else if (e.t === 'repay') out.push({ text: `Долг ×${e.mult}`, good: true });
    else if (e.t === 'heirloom') out.push({ text: 'Реликвия', good: true });
    else if (e.t === 'tradition') out.push({ text: 'Традиция', good: true });
    else if (e.t === 'trait') out.push({ text: `Черта: ${TRAITS[e.id].name}`, good: e.id !== 'frail' });
    else if (e.t === 'loyalty' && Math.abs(e.v) >= 8) out.push({ text: e.v > 0 ? 'Доверие' : 'Обида', good: e.v > 0 });
    else if (e.t === 'leave') out.push({ text: 'Кто-то уйдёт', good: false });
    else if (e.t === 'loseHeirloom') out.push({ text: 'Потеря реликвии', good: false });
    else if (e.t === 'adopt' || e.t === 'birth') out.push({ text: 'Новый член семьи', good: true });
  }
  if (ch.risk) {
    const pct = s ? ` ${Math.round(riskP(s, ch) * 100)}%` : ''; const l = ch.risk.label;
    if (/^(Победа|Рынок вырос)/.test(l)) out.push({ text: `Шанс${pct}: ${l.toLowerCase()}`, good: true });
    else out.push({ text: ch.risk.effects.some((e) => e.t === 'stake') ? `Риск${pct}: сгорит всё` : ch.risk.effects.some((e) => e.t === 'death') ? `Риск смерти${pct}` : /^Риск \S/.test(l) ? `${l}${pct}` : /риск/i.test(l) ? `Риск неудачи${pct}` : `Риск${pct}: ${l[0].toLowerCase()}${l.slice(1)}`, good: false });
  }
  return out;
}

/** Later ages live on a larger scale: the same trouble costs a rich house more. */
const eraLoss = (s: GameState, k: StatKey, v: number) => (k === 'wealth' ? (v < 0 ? 1 + s.era * 0.1 : 1 + s.era * 0.06) : k === 'honor' && v < 0 ? 1 + s.era * 0.08 : 1);
function applyEffects(s: GameState, effects: Effect[], actorId?: string, heirloom?: HeirloomId, own = false) {
  const actor = actorId ? s.characters[actorId] : undefined;
  for (const e of effects) {
    if (s.phase !== 'play') return;
    switch (e.t) {
      case 'stat': { const sp = diff(s).spread; const v = Math.round(e.v * (own ? 1 : eraLoss(s, e.k, e.v)) * flowOf(s) * (1 - sp / 2 + rand(s) * sp)) || Math.sign(e.v); addStat(s, e.k, v); break; }
      case 'stake': { const cur = s.stats.wealth; const next = Math.max(0, Math.round(cur * e.mult)); if (e.debt) s.debtSum = cur - next; s.stats.wealth = next; if (next !== cur) (s.ledger ??= []).push({ src: e.mult >= 1 ? 'Ставка сыграла' : 'Отдано из запасов', v: next - cur }); break; }
      case 'repay': { const n = Math.round((s.debtSum ?? 12) * e.mult); const was = s.stats.wealth; s.stats.wealth = Math.max(0, was + n); (s.ledger ??= []).push({ src: 'Возврат долга', v: s.stats.wealth - was }); break; }
      case 'trait': {
        const who = e.who === 'head' ? head(s) : actor;
        if (who && who.status === 'alive' && addTrait(who, e.id)) who.notes.push({ year: s.year, text: `Обрел${who.sex === 'm' ? '' : 'а'} черту «${TRAITS[e.id].name}».` });
        break;
      }
      case 'loyalty':
        if (e.who === 'all') for (const c of living(s)) c.loyalty = clamp(c.loyalty + e.v, -100, 100);
        else if (actor) actor.loyalty = clamp(actor.loyalty + e.v, -100, 100);
        break;
      case 'heirloom':
        if (!s.heirlooms.some((h) => h.id === e.id)) {
          s.heirlooms.push({ id: e.id, year: s.year, era: s.era, by: actor?.name ?? head(s).name });
          log(s, `Новая реликвия рода: «${HEIRLOOMS[e.id].name}».`, 'event');
        }
        break;
      case 'loseHeirloom': {
        const idx = s.heirlooms.findIndex((h) => h.id === heirloom);
        if (idx >= 0) { const [h] = s.heirlooms.splice(idx, 1); s.lostHeirlooms.push(h); log(s, `Реликвия «${HEIRLOOMS[h.id].name}» покинула род.`, 'event'); }
        break;
      }
      case 'tradition': addTradition(s, e.id); break;
      case 'flag': s.flags[e.id] = e.on; break;
      case 'home': s.home = e.id; log(s, `Род поселился ${HOMES[e.id].at} (${modText(HOMES[e.id].mod)}). Здесь он и останется.`, 'era'); break;
      case 'law': (s.laws ??= []).push(e.id); log(s, `${LAW_TITLE[s.era]}: «${LAW[e.id].name}» (${modText(LAW[e.id].mod)}).`, 'era'); break;
      case 'vow': { s.vow = makeVow(s, e.id); log(s, `Клятва: ${VOW_GOAL[e.id](s.vow.need)} за ${yearsText((s.vow.due - s.turn) * stepOf(s))}.`, 'head'); break; }
      case 'death': {
        let victim: Character | undefined;
        if (e.who === 'actor') victim = actor;
        else if (e.who === 'head') victim = head(s);
        else { const pool = living(s).filter((c) => c.id !== s.headId); victim = pool.length ? pick(s, pool) : s.year > 20 && !(diff(s).mercy && livingBlood(s).length <= 1) ? head(s) : undefined; }
        if (victim) { s.lastVictim = victim.name; killCharacter(s, victim, fillText(s, e.cause, victim.id)); }
        break;
      }
      case 'leave': if (actor) makeLeave(s, actor, 'Покинул' + (actor.sex === 'm' ? '' : 'а') + ' дом и основал' + (actor.sex === 'm' ? '' : 'а') + ' новую ветвь.'); break;
      case 'adopt': {
        const sex: Sex = e.male ? 'm' : rand(s) < 0.5 ? 'm' : 'f';
        const h = head(s);
        const c = newChar(s, { name: eraName(s, sex), sex, birthYear: s.year - (e.adult ? randInt(s, 18, 30) : randInt(s, 4, 8)), generation: h.generation + 1, traits: randomTraits(s, e.adult ? 2 : 1), loyalty: 60 });
        c.notes.push({ year: s.year, text: e.note ?? 'Принят' + (sex === 'm' ? '' : 'а') + ' в род сиротой.' });
        c.trial = { until: s.year + Math.max(5, stepOf(s)) };
        c.loyalty = 40;
        log(s, `${c.name} принят${sex === 'm' ? '' : 'а'} в род.`, 'birth');
        break;
      }
      case 'birth': {
        const mothers = fertileCouples(s);
        const m = mothers.length ? pick(s, mothers) : undefined;
        if (m) bornChild(s, m, s.characters[m.spouseId!], []);
        break;
      }
    }
  }
}

function addTradition(s: GameState, id: TraditionId) {
  if (s.traditions.includes(id)) return;
  if (s.traditions.length >= MAX_TRADITIONS) {
    const old = s.traditions.shift()!;
    log(s, `Традиция «${TRADITIONS[old].name}» забыта.`, 'info');
  }
  s.traditions.push(id);
  log(s, `Новая традиция рода: «${TRADITIONS[id].name}».`, 'event');
}

export function resolveEvent(prev: GameState, choiceIndex: number): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'event') return prev;
  const def = eventDef(top.eventId, prev.era);
  const ch = def.choices[choiceIndex];
  if (!ch || !choiceAvailable(prev, ch, relaxed(prev, def)).ok) return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  const actor = top.actorId ? s.characters[top.actorId] : undefined;
  // texts must be filled before possible death/leave
  let resultText = fillText(s, ch.result, top.actorId, top.heirloom);
  const actorAlive = !actor || actor.status === 'alive';
  if (!actorAlive) { s.lastResult = { title: def.title, text: 'Время ушло — решать стало некому.' }; return s; }
  // Fate: the same decision does not always end the same way
  const twist = ch.risk || def.id === 'first_fire' || def.eras?.includes(-1) ? null : rollTwist(s, ch.effects);
  const stakes = ch.effects.some((e) => e.t === 'stake' && e.mult > 1);
  const lostStake = stakes && !!ch.risk && rand(s) < riskP(s, ch); // all in: either it grows or it burns
  if (!lostStake) applyEffects(s, twist ? twist.effects : ch.effects, top.actorId, top.heirloom, def.eras?.includes(-1));
  if (twist) resultText = `${resultText} ${twist.text}`;
  const failed = !!ch.risk && s.phase === 'play' && (stakes ? lostStake : rand(s) < riskP(s, ch));
  if (ch.risk && failed) {
    s.lastVictim = undefined;
    const pre = fillText(s, ch.risk.result, top.actorId, top.heirloom);
    applyEffects(s, ch.risk.effects, top.actorId, top.heirloom, def.eras?.includes(-1));
    resultText = s.lastVictim && ch.risk.effects.some((e) => e.t === 'death' && e.who === 'random') ? `${pre} Это был${s.lastVictim ? ': ' + s.lastVictim : ''}.` : pre;
  }
  if (actor) actor.notes.push({ year: s.year, text: `${def.title}: ${ch.label.replace('{actor}', actor.name)}.` });
  // remember the decision that sets a story in motion, so later events can point back to it
  for (const e of ch.effects) if (e.t === 'flag' && e.on && !(s.memo ??= {})[e.id] && !e.id.startsWith('did_') && !['fire', 'lore', 'community'].includes(e.id))
    s.memo[e.id] = { year: s.year, who: head(s).name + (head(s).sex === 'f' ? '|f' : ''), label: fillText(s, ch.label, top.actorId, top.heirloom), title: def.title };
  // every decision is kept briefly, with what it did to the family, for the chronicle of runs
  const d: Partial<Record<StatKey, number>> = {};
  for (const k of ['wealth', 'knowledge', 'honor', 'unity'] as StatKey[]) { const v = Math.round(s.stats[k] - prev.stats[k]); if (v) d[k] = v; }
  const lost = living(prev).length - living(s).length;
  s.decisions = [...(s.decisions ?? []), { year: s.year, era: s.era, title: def.title, label: fillText(s, ch.label, top.actorId, top.heirloom), d, lost: lost > 0 ? lost : undefined }].slice(-60);
  if (s.phase === 'play' && !def.eras?.includes(-1) && rand(s) < 0.3) eventEcho(s, def.title, fillText(s, ch.label, top.actorId, top.heirloom), d, actor?.name ?? head(s).name);
  log(s, `${def.title}. ${resultText}`, 'event');
  if (s.flags.fire && !hasInv(s, 'fire') && s.phase === 'play') addInvention(s, 'fire', head(s));
  s.lastResult = { title: def.title, text: resultText, luck: ch.risk ? !failed : undefined };
  return s;
}

/** Whoever waited too long for matchmakers finds a pair without them: a line must not grow old alone. */
function ownMatch(s: GameState, lines: string[]) {
  const asked = new Set(s.queue.map((q) => q.kind === 'marriage' && q.actorId)); let room = 10 - living(s).length;
  for (const c of singles(s)) {
    const a = ageOf(s, c); if (room <= 0) break; if (c.id === s.headId || asked.has(c.id) || a < 23 || a > 42 || rand(s) > 1 - 0.9 ** stepOf(s)) continue;
    const sex: Sex = c.sex === 'm' ? 'f' : 'm', cd = makeCandidate(s, sex, Math.min(a, 34));
    const sp = newChar(s, { name: cd.name, sex, birthYear: s.year - cd.age, generation: c.generation, traits: cd.traits, blood: false, loyalty: 40, look: cd.look }); sp.spouseId = c.id; c.spouseId = sp.id; room--;
    const t = `${c.name} ${c.sex === 'm' ? 'сам нашёл' : 'сама нашла'} пару: ${sp.name} теперь в роду.`; sp.notes.push({ year: s.year, text: `Вош${sex === 'm' ? 'ёл' : 'ла'} в род вместе с ${c.name}.` }); c.notes.push({ year: s.year, text: t }); lines.push(t); log(s, t, 'marriage');
  }
}
export function resolveMarriage(prev: GameState, candidateIndex: number | null): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'marriage') return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  const who = s.characters[top.actorId];
  if (!who || who.status !== 'alive') return s;
  if (candidateIndex === null) {
    s.lastResult = { title: 'Сватовство', text: `${who.name} пока не ${who.sex === 'm' ? 'женится' : 'выходит замуж'}.` };
    return s;
  }
  const cd = top.candidates[candidateIndex];
  const sp = newChar(s, {
    name: cd.name, sex: cd.sex, birthYear: s.year - cd.age, generation: who.generation, traits: cd.traits,
    blood: false, loyalty: 40, look: cd.look,
  });
  sp.spouseId = who.id; who.spouseId = sp.id;
  sp.notes.push({ year: s.year, text: `Вош${sp.sex === 'm' ? 'ёл' : 'ла'} в род, ${sp.sex === 'm' ? 'женившись на' : 'выйдя замуж за'} ${who.name}.` });
  who.notes.push({ year: s.year, text: `${who.sex === 'm' ? 'Женился на' : 'Вышла замуж за'} ${sp.name}.` });
  if (cd.noble) addStat(s, 'honor', 6);
  if (s.boons) s.boons.noble = false;
  addStat(s, 'unity', part(s, 3));
  addStat(s, 'wealth', part(s, -3));
  const text = `${who.name} и ${sp.name} поженились.${cd.noble ? ' Знатная семья невесты принесла роду почёт.'.replace('невесты', sp.sex === 'f' ? 'невесты' : 'жениха') : ''}`;
  log(s, text, 'marriage');
  s.lastResult = { title: 'Свадьба', text };
  return s;
}

export type Testament = 'heir' | 'equal' | 'community';
export const TESTAMENTS: { id: Testament; name: string; desc: string }[] = [
  { id: 'heir', name: 'Всё — наследнику', desc: 'Достаток сохраняется. Остальные родичи обижены: −8 Единство.' },
  { id: 'equal', name: 'Разделить поровну', desc: '−10 Достаток, +8 Единство. Все довольны.' },
  { id: 'community', name: 'Часть — общине', desc: '−8 Достаток, +10 Слава. Род уважают.' },
];

export function successionCandidates(s: GameState): Character[] {
  const out = (c: Character) => (s.disinherited ?? []).includes(c.id);
  const all = livingBlood(s);
  const pool = all.some((c) => !out(c)) ? all.filter((c) => !out(c)) : all; // if only the disinherited remain, the line still needs a head
  return pool.sort((a, b) => {
    if (a.id === s.heirId) return -1;
    if (b.id === s.heirId) return 1;
    const aa = ageOf(s, a) >= 16 ? 1 : 0; const bb = ageOf(s, b) >= 16 ? 1 : 0;
    if (aa !== bb) return bb - aa;
    return ageOf(s, b) - ageOf(s, a);
  });
}

export function resolveSuccession(prev: GameState, heirId: string, testament: Testament): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'succession') return prev;
  const s = structuredClone(prev);
  const heir = s.characters[heirId];
  if (!heir || heir.status !== 'alive' || !heir.blood) return prev;
  s.queue.shift();
  const old = s.characters[top.deceasedId];
  s.headId = heir.id;
  heir.wasHead = true;
  s.heads.push(heir.id);
  if (s.heirId === heir.id || (s.heirId && s.characters[s.heirId]?.status !== 'alive')) s.heirId = undefined;
  // knowledge inheritance: heir learns one trait from the old head if they were close
  const learned = old?.traits.find((t) => !heir.traits.includes(t) && t !== 'frail' && t !== 'restless');
  if (learned && heir.loyalty >= 40) addTrait(heir, learned);
  if (testament === 'heir') { addStat(s, 'unity', -8); for (const c of living(s)) if (c.id !== heir.id) c.loyalty = clamp(c.loyalty - 10, -100, 100); }
  if (testament === 'equal') { addStat(s, 'wealth', -10); addStat(s, 'unity', 8); }
  if (testament === 'community') { addStat(s, 'wealth', -8); addStat(s, 'honor', 10); }
  heir.loyalty = clamp(heir.loyalty + 20, -100, 100);
  const tname = TESTAMENTS.find((t) => t.id === testament)!.name.toLowerCase();
  heir.notes.push({ year: s.year, text: `Стал${heir.sex === 'm' ? '' : 'а'} главой рода.` });
  log(s, `${known(heir)} ${heir.sex === 'm' ? 'стал' : 'стала'} новым главой рода. Завет: ${tname}.${learned && heir.traits.includes(learned) ? ` От предшественника перешла черта «${TRAITS[learned].name}».` : ''}`, 'head');
  s.lastResult = { title: 'Новый глава рода', text: `${heir.name} принимает наследие. Реликвии рода (${s.heirlooms.length}) переходят под ${heir.sex === 'm' ? 'его' : 'её'} опеку.${ageOf(s, heir) < 16 ? ` ${heir.sex === 'm' ? 'Ему' : 'Ей'} всего ${ageOf(s, heir)}: пока решать помогает вся родня.` : ''}` };
  pickWill(s, old);
  return s;
}

export function resolveEra(prev: GameState, oath?: string): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'era' || !eraStatus(prev).ready) return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  const key = KEY_INVENTION(top.from);
  if (!s.discoveries.some((d) => d.name === key.name)) s.discoveries.push({ name: key.name, by: 'другие народы', year: s.year, era: top.from });
  payOath(s); const mine = oathOffer(s, top.to).find((o) => o.id === oath);
  s.era = top.to;
  s.turnsInEra = 0;
  s.eraReady = false;
  log(s, `Род вошёл в новую эпоху: «${ERAS[s.era].name}». Дом изменился вместе с миром; семья, реликвии и изобретения остались с ней.`, 'era');
  if (s.era >= 4 && !s.surname) { chooseSurname(s); log(s, `${s.surnameWhy} Теперь это ${familyTitle(s).toLowerCase()}.`, 'era'); }
  if (mine) { s.oath = { id: mine.id, era: s.era }; log(s, `Род взял испытание: «${mine.name}» (${mine.text}).`, 'era'); }
  askHome(s); askLaw(s); s.sign = undefined;
  return s;
}

/** The player opens the era dialog. */
export function proposeEra(prev: GameState): GameState {
  if (prev.phase !== 'play' || prev.queue.length || !eraStatus(prev).ready) return prev;
  const s = structuredClone(prev);
  s.queue.unshift({ kind: 'era', from: s.era, to: s.era + 1 });
  return s;
}
/** "Пока остаться": the era stays open; nothing moves on its own. */
export function declineEra(prev: GameState): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'era') return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  return s;
}

// ───────── Inventions (every one becomes a family relic) ─────────
export const hasInv = (s: GameState, id: string) => !!s.inventions?.some((i) => i.id === id);
function invEffects(s: GameState): InventionEffect[] { return (s.inventions ?? []).flatMap((i) => INV[i.id]?.effects ?? []); }
export function invGain(s: GameState, focus: FocusKind): number { return invEffects(s).reduce((a, e) => a + (e.t === 'gain' && e.focus === focus ? e.v : 0), 0); }
export function invMult(s: GameState, t: 'upkeep' | 'mortality' | 'crisis' | 'birth'): number {
  return invEffects(s).reduce((a, e) => a * (e.t === t ? e.mult : 1), 1);
}
export const worldKnows = (s: GameState, id: string) => !!s.world?.known.includes(id);

export interface InventionStatus { full: number; paid: number; canPut: boolean; cost: number; wealth: number; adopted: boolean; ok: boolean; why?: string; remaining: number }
export function inventionStatus(s: GameState, d: InventionDef): InventionStatus {
  const adopted = worldKnows(s, d.id) && !hasInv(s, d.id);
  let full = Math.round(d.cost * KNOWLEDGE_PRICE[d.era] * pace(s).price * (s.era > d.era ? 0.8 : 1));
  if (adopted) full = Math.ceil(full / 2); // learning from others is cheaper than inventing alone
  if ((s.collapses ?? 0) > 0) full = Math.ceil(full / 3); // after the fall the family remembers how the world was made
  const paid = Math.min(full, s.research?.[d.id] ?? 0);
  const cost = full - paid;
  const wealth = Math.round((d.wealth ?? 0) * WEALTH_PRICE[d.era]);
  const remaining = Math.max(0, cost - s.stats.knowledge);
  let why: string | undefined;
  if (d.branch && !s.flags.noAI) why = 'Откроется, только если род откажется от ИИ';
  else if (hasInv(s, d.id)) why = 'Уже есть в роду';
  else if (d.era > s.era) why = 'Станет доступно в эпоху «' + ERAS[d.era].name + '»';
  else if (!unlockedFocus(s).lore && d.cost > 0) why = 'Род ещё не научился копить знания';
  else if (d.needs?.some((n) => !hasInv(s, n))) why = 'Сначала нужно: ' + d.needs.filter((n) => !hasInv(s, n)).map((n) => INV[n].name).join(', ');
  else if (s.phase !== 'play' || s.queue.length) why = 'Сначала завершите текущее событие';
  else if (s.inventedTurn === s.turn && !(s.collapses ?? 0)) why = `Одно открытие за раз. Следующее — через ${yearsText(stepOf(s))}`;
  else if (remaining > 0) why = `Не хватает ${remaining} знаний`;
  else if (s.stats.wealth < wealth) why = `Нужно ${wealth} достатка на материалы`;
  // knowledge can always be put aside for an invention, even when there is not enough yet
  const canPut = s.phase === 'play' && !s.queue.length && !hasInv(s, d.id) && d.era <= s.era && !(d.branch && !s.flags.noAI) && cost > 0 && s.stats.knowledge > 0 && !d.needs?.some((n) => !hasInv(s, n));
  return { cost, full, paid, wealth, adopted, ok: !why, why, remaining, canPut };
}
/** Prices climb with every era: later discoveries take more of a family's life. */
export const KNOWLEDGE_PRICE = [1.3, 1.35, 1.45, 1.5, 1.5, 1.5, 1.5];
export const WEALTH_PRICE = [1, 1.05, 1.15, 1.25, 1.35, 1.5, 1.7];
/** Put every spare bit of knowledge into one invention; it waits there until the rest is found. */
export function putKnowledge(prev: GameState, id: string): GameState {
  const d = INV[id]; if (!d) return prev;
  const st = inventionStatus(prev, d);
  if (!st.canPut) return prev;
  const s = structuredClone(prev);
  const n = Math.min(s.stats.knowledge, st.cost);
  s.stats.knowledge -= n;
  (s.research ??= {})[id] = (s.research[id] ?? 0) + n;
  return s;
}

function inventor(s: GameState): Character {
  const adults = living(s).filter((c) => ageOf(s, c) >= 14);
  const score = (c: Character) => c.traits.filter((t) => t === 'wise' || t === 'curious' || t === 'skilled').length * 2 + (c.id === s.headId ? 1 : 0);
  return adults.sort((a, b) => score(b) - score(a))[0] ?? head(s);
}

function addInvention(s: GameState, id: string, by: Character) {
  const d = INV[id];
  (s.inventions ??= []).push({ id, year: s.year, era: s.era, by: by.name, gen: by.generation });
  by.notes.push({ year: s.year, text: `Создал${by.sex === 'm' ? '' : 'а'} «${d.name}».` });
  if (d.key || id === 'fire') { if (!s.discoveries.some((x) => x.name === d.name)) s.discoveries.push({ name: d.name, by: by.name, year: s.year, era: s.era }); }
  log(s, `Изобретение рода: «${d.name}». ${by.name} ${by.sex === 'm' ? 'передал' : 'передала'} его потомкам — теперь это реликвия на полке рода.`, 'era');
}

export function invent(prev: GameState, id: string): GameState {
  const d = INV[id];
  if (!d) return prev;
  const st = inventionStatus(prev, d);
  if (!st.ok) return prev;
  const s = structuredClone(prev);
  addStat(s, 'knowledge', -st.cost);
  if (st.wealth) addStat(s, 'wealth', -st.wealth, `Материалы: ${d.name}`);
  const by = inventor(s);
  addInvention(s, id, by);
  if (s.research) delete s.research[id];
  s.inventedTurn = s.turn;
  s.lastResult = { title: `Изобретение: ${d.name}`, text: `${by.name} ${by.sex === 'm' ? 'завершил' : 'завершила'} работу. ${d.desc} «${d.name}» навсегда встаёт на полку реликвий рода.` };
  const fin = d.effects.find((e) => e.t === 'finale') as Extract<InventionEffect, { t: 'finale' }> | undefined;
  if (fin && !fin.ending) s.queue.push({ kind: 'finale' });
  if (fin?.ending) { s.phase = 'ending'; s.ending = { kind: 'complete', choice: fin.ending, tone: endingTone(s), era: s.era, year: s.year }; log(s, `Последняя глава: «${d.name}».`, 'era'); }
  if (d.effects.some((e) => e.t === 'timegate')) timeGate(s, by);
  const es = eraStatus(s);
  if (es.ready && !s.eraReady) { s.eraReady = true; log(s, `Мир готов к новой эпохе — «${ERAS[s.era + 1].name}».`, 'era'); }
  return s;
}

/** Every relic of the family: heirlooms and all inventions, the canonical shelf collection. */
export interface RelicView { key: string; kind: 'heirloom' | 'invention'; id: string; name: string; icon: string; desc: string; era: number; year: number; by: string; gen?: number; effect?: string }

export function effectLabel(s: GameState, ef: InventionEffect): string {
  return effectText(ef, (f) => ERAS[s.era].focusNames[f], (k) => STAT_NAMES[k], FOCUS_STAT);
}

export function relics(s: GameState): RelicView[] {
  const inv: RelicView[] = (s.inventions ?? []).filter((i) => INV[i.id]).map((i) => {
    const d = INV[i.id];
    return { key: 'inv:' + i.id, kind: 'invention', id: i.id, name: d.name, icon: d.icon, desc: d.desc, era: i.era, year: i.year, by: i.by, gen: i.gen, effect: d.effects.map((e) => effectText(e, (f) => ERAS[s.era].focusNames[f], (k) => STAT_NAMES[k], FOCUS_STAT)).join('; ') };
  });
  const her: RelicView[] = s.heirlooms.map((h) => ({ key: 'her:' + h.id, kind: 'heirloom', id: h.id, name: HEIRLOOMS[h.id].name, icon: '✦', desc: HEIRLOOMS[h.id].desc, era: h.era, year: h.year, by: h.by }));
  return [...inv, ...her].sort((a, b) => a.era - b.era || a.year - b.year);
}

// ───────── The world moves on its own ─────────
const WORLD_NEWS: Record<string, string> = {
  farming: 'За рекой люди бросили кочевья и засеяли поля. Земледелие пришло в мир.',
  writing: 'В городах у большой реки писцы ведут счёт на глиняных табличках. В мире появилась письменность.',
  chronicle: 'Великие царства записывают свою историю. Летописи стали делом каждого знатного дома.',
  clock: 'На башне соседнего города пробили механические часы. Мир узнал силу механизма.',
  electricity: 'В столице зажглись электрические фонари. Мир вступает в век электричества.',
  computer: 'Вычислительные машины считают за целые институты. Мир входит в цифровую эпоху.',
  ai: 'В лабораториях мира говорят о первом искусственном разуме.',
};
function worldKick(s: GameState) { if (s.era >= 4 && !s.surname) chooseSurname(s); }
function worldTick(s: GameState, lines: string[]) {
  s.world ??= { known: [], news: [] };
  const w = s.world;
  const key = KEY_INVENTION(s.era);
  // the era's key discovery spreads through the world after a few decades
  if (!w.known.includes(key.id) && key.id !== 'ai') {
    const p = (1 / pace(s).slow) * 0.08 + (0.06 / pace(s).slow) * Math.max(0, s.turnsInEra - 3);
    if (rand(s) < p) {
      w.known.push(key.id);
      const text = WORLD_NEWS[key.id] ?? `Где-то в мире открыли «${key.name}».`;
      w.news.push({ year: s.year, era: s.era, text });
      lines.push(`МИР: ${text}`);
      log(s, `Мир: ${text}`, 'era');
    }
  }
  // smaller inventions spread too; a family can then adopt them for half the knowledge
  const others = INVENTIONS.filter((d) => d.era === s.era && !d.key && d.cost > 0 && !w.known.includes(d.id) && !hasInv(s, d.id));
  if (others.length && rand(s) < 0.14 / pace(s).slow) {
    const d = pick(s, others);
    w.known.push(d.id);
    const text = `Соседи освоили «${d.name}». Перенять это теперь вдвое дешевле.`;
    w.news.push({ year: s.year, era: s.era, text });
    lines.push(`МИР: ${text}`);
  }
}

export interface EraStatus { /** steps of the great work done */ work: number; ready: boolean; final: boolean; keyName: string; keyBy: 'family' | 'world' | null; prep: number; prepNeed: number; turns: number; minTurns: number }
export function eraStatus(s: GameState): EraStatus {
  const key = KEY_INVENTION(s.era);
  const final = s.era >= FINAL_ERA;
  const keyBy = hasInv(s, key.id) ? 'family' : worldKnows(s, key.id) ? 'world' : null;
  const prep = (s.inventions ?? []).filter((i) => INV[i.id]?.era === s.era).length;
  const minTurns = minTurnsFor(s);
  const work = workDone(s), ready = !final && s.phase === 'play' && keyBy === 'family' && s.turnsInEra >= minTurns && (work >= WORK_STEPS || (s.collapses ?? 0) > 0);
  void PREP_INVENTIONS;
  const need = INVENTIONS.filter((d) => d.era === s.era && !d.key && !d.branch && d.cost > 0).length;
  return { ready, final, keyName: key.name, keyBy, prep: Math.min(prep, need), prepNeed: need, turns: s.turnsInEra, minTurns, work };
}

/** Old saves: rebuild the invention relics that can be recovered from recorded discoveries. Nothing is invented. */
export function migrate(s: GameState): GameState {
  if (s.inventions) return s;
  s.inventions = [];
  for (const d of s.discoveries) {
    const inv = INVENTIONS.find((x) => x.name === d.name || (d.name === 'Механизм' && x.id === 'clock'));
    if (inv && !s.inventions.some((x) => x.id === inv.id) && d.by !== 'другие народы') s.inventions.push({ id: inv.id, year: d.year, era: d.era, by: d.by, gen: 0 });
  }
  s.world ??= { known: [], news: [] };
  return s;
}

// ───────── Newcomers ─────────
function resolveTrials(s: GameState, lines: string[]) {
  for (const c of living(s)) {
    if (!c.trial || s.year < c.trial.until) continue;
    let score = 0.35 + s.stats.unity / 250 + (c.loyalty - 40) / 200 + rand(s) * 0.35;
    for (const t of c.traits) score += ['kind', 'skilled', 'hardy', 'wise', 'brave'].includes(t) ? 0.08 : ['proud', 'restless'].includes(t) ? -0.12 : 0;
    if (s.stats.wealth < 15) score -= 0.1;
    if (s.traditions.includes('hospitality')) score += 0.1;
    const he = c.sex === 'm';
    let text: string;
    if (score >= 0.95) { text = `${c.name} стал${he ? '' : 'а'} опорой семьи: руки мастера и верное сердце.`; c.loyalty = 85; addTrait(c, 'skilled'); addStat(s, 'unity', 4); c.trialResult = 'Ценный вклад'; delete c.trial; }
    else if (score >= 0.78) { text = `${c.name} прижил${he ? 'ся' : 'ась'}: в доме у ${he ? 'него' : 'неё'} появились близкие.`; c.loyalty = Math.max(c.loyalty, 65); addStat(s, 'unity', 2); c.trialResult = 'Прижился'; delete c.trial; }
    else if (score >= 0.6 && !c.trial.extended) { text = `${c.name} привыкает медленно. Семья решила подождать ещё.`; c.trial = { until: s.year + Math.max(5, stepOf(s)), extended: true }; c.trialResult = 'Испытание продлено'; }
    else if (score >= 0.5) { text = `${c.name} остал${he ? 'ся' : 'ась'}, но держится особняком.`; c.loyalty = Math.min(c.loyalty, 10); c.trialResult = 'Держится особняком'; delete c.trial; }
    else if (score >= 0.35) { delete c.trial; makeLeave(s, c, 'Не прижился в семье и ушёл.'); if (c.status === 'left') { text = `${c.name} так и не прижил${he ? 'ся' : 'ась'} и ${he ? 'ушёл' : 'ушла'} сам${he ? '' : 'а'}, взяв немного припасов.`; addStat(s, 'wealth', -3, `Уход: ${c.name}`); c.trialResult = 'Ушёл сам'; } else { text = `${c.name} хотел${he ? '' : 'а'} уйти, но род слишком мал — остал${he ? 'ся' : 'ась'} и держится особняком.`; c.trialResult = 'Держится особняком'; } }
    else { delete c.trial; addStat(s, 'unity', -5); addStat(s, 'honor', -2); makeLeave(s, c, 'Ушёл после ссоры.'); text = c.status === 'left' ? `${c.name} ${he ? 'ушёл' : 'ушла'} со ссорой и обидой — о роде теперь говорят недоброе.` : `${c.name} поссорил${he ? 'ся' : 'ась'} со всеми, но уйти некуда: род слишком мал.`; c.trialResult = 'Ссора'; }
    c.notes.push({ year: s.year, text: `Испытание: ${c.trialResult}.` });
    lines.push(text);
    log(s, text, 'event');
  }
}

// ───────── Family decisions ─────────
export function familyActions(s: GameState, c: Character) {
  const isHead = c.id === s.headId;
  const adult = ageOf(s, c) >= 14;
  return {
    canHeir: c.status === 'alive' && c.blood && !isHead && s.heirId !== c.id && !(s.disinherited ?? []).includes(c.id),
    canDisinherit: c.status === 'alive' && c.blood && !isHead && !(s.disinherited ?? []).includes(c.id),
    canExile: c.status === 'alive' && !isHead && adult && livingBlood(s).length > 1,
  };
}
export function nameHeir(prev: GameState, id: string): GameState {
  const c = prev.characters[id];
  if (!c || !familyActions(prev, c).canHeir) return prev;
  const s = structuredClone(prev);
  s.heirId = id;
  const h = s.characters[id];
  h.loyalty = clamp(h.loyalty + 15, -100, 100);
  const passed = livingBlood(s).filter((x) => x.id !== id && x.id !== s.headId && ageOf(s, x) > ageOf(s, h));
  for (const x of passed) x.loyalty = clamp(x.loyalty - 15, -100, 100);
  if (passed.length) addStat(s, 'unity', -3 * Math.min(passed.length, 3));
  log(s, `${head(s).name} назвал${head(s).sex === 'm' ? '' : 'а'} наследником ${h.name}.${passed.length ? ' Старшие обижены.' : ''}`, 'head');
  s.lastResult = { title: 'Наследник назван', text: `${h.name} примет род после ${head(s).name}.${passed.length ? ` Обойдённые старшие (${passed.map((x) => x.name).join(', ')}) затаили обиду.` : ''}` };
  return s;
}
export function disinherit(prev: GameState, id: string): GameState {
  const c = prev.characters[id];
  if (!c || !familyActions(prev, c).canDisinherit) return prev;
  const s = structuredClone(prev);
  (s.disinherited ??= []).push(id);
  if (s.heirId === id) s.heirId = undefined;
  const x = s.characters[id];
  x.loyalty = clamp(x.loyalty - 40, -100, 100);
  addStat(s, 'unity', -5);
  x.notes.push({ year: s.year, text: 'Лишён права наследования.' });
  log(s, `${x.name} лишён${x.sex === 'm' ? '' : 'а'} права наследовать род.`, 'head');
  s.lastResult = { title: 'Лишение наследства', text: `${x.name} больше не может стать главой рода (пока есть другие кровные родичи). Обида глубокая.` };
  return s;
}
export function exile(prev: GameState, id: string): GameState {
  const c = prev.characters[id];
  if (!c || !familyActions(prev, c).canExile) return prev;
  const s = structuredClone(prev);
  const x = s.characters[id];
  x.exiled = true;
  for (const p of [x.fatherId, x.motherId, x.spouseId]) { const r = p && s.characters[p]; if (r && r.status === 'alive') r.loyalty = clamp(r.loyalty - 25, -100, 100); }
  addStat(s, 'unity', -8);
  if (unlockedStats(s).honor) addStat(s, 'honor', -3);
  if (s.heirId === id) s.heirId = undefined;
  const sp = x.spouseId ? s.characters[x.spouseId] : undefined;
  makeLeave(s, x, 'Изгнан из дома главой рода.');
  if (sp && sp.status === 'alive' && !sp.blood) { sp.status = 'left'; sp.leftYear = s.year; sp.notes.push({ year: s.year, text: 'Ушёл вслед за изгнанным супругом.' }); }
  log(s, `${x.name} изгнан${x.sex === 'm' ? '' : 'а'} из дома.`, 'branch');
  s.lastResult = { title: 'Изгнание', text: `${x.name} больше не живёт с родом и не наследует.${sp && !sp.blood ? ` ${sp.name} ушёл следом.` : ''} В доме тяжело.` };
  return s;
}

/** A line with fewer than three young heirs keeps every child (shown to the player before marriage). */
export function smallLine(s: GameState, except?: Character) { return livingBlood(s).filter((x) => x !== except && ageOf(s, x) < 40).length < 3; }

/** Chance that a child of this marriage is raised in the spouse's family line. */
export function spouseLineChance(s: GameState, noble = false): number {
  const base = { easy: 0.07, normal: 0.12, hard: 0.15 }[s.difficulty ?? 'normal'];
  const discord = Math.max(0, (50 - s.stats.unity) / 250); // a quarrelling family loses children to the in-laws
  return Math.max(0, base + discord + (noble ? 0.05 : 0) - (s.traditions.includes('ancestors') ? 0.04 : 0));
}

export type FinaleChoice = 'ai' | 'stars' | 'earth' | 'memory' | 'immortal' | 'upload' | 'refuse';
export const FINALE_CHOICES: { id: FinaleChoice; label: string; desc: string }[] = [
  { id: 'ai', label: 'Запустить разум', desc: 'Разум превратит летопись рода в живую историю. Чем крепче была семья, тем добрее он выйдет.' },
  { id: 'refuse', label: 'Не запускать. Искать другой путь', desc: 'Разум уснёт на полке рода. Откроются другие технологии будущего — и неизвестно, куда они заведут.' },
];
function endingTone(s: GameState): 'bright' | 'bitter' | 'hollow' {
  return s.stats.unity < 30 ? 'hollow' : (s.collapses ?? 0) > 0 || s.stats.wealth < 20 ? 'bitter' : 'bright';
}
/** The time machine misfires: the family wakes up a century earlier and lives on in modern times. */
function timeGate(s: GameState, by: Character) {
  s.era = 5; s.turnsInEra = 0; s.eraReady = false;
  s.flags.timeLoop = true;
  s.loops = (s.loops ?? 0) + 1;
  addStat(s, 'unity', -6);
  const t = `${by.name} ${by.sex === 'm' ? 'запустил' : 'запустила'} машину времени. Вспышка — и семья проснулась в Новом времени, за сто лет до своего века. Изобретения на полке уцелели. Придётся прожить этот век ещё раз — и, может быть, выбрать иначе.`;
  log(s, t, 'era');
  s.lastResult = { title: 'Машина времени', text: t };
}

export function resolveFinale(prev: GameState, choice: FinaleChoice): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'finale') return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  if (choice === 'refuse') {
    s.flags.noAI = true;
    log(s, 'Род не стал запускать разум. Он уснул на полке, а семья стала искать другой путь в будущее.', 'era');
    s.lastResult = { title: 'Разум спит', text: 'Вы не запустили ИИ. В мастерской изобретений появились другие технологии будущего: звёздный ковчег, ген бессмертия, цифровое бессмертие, сад Земли — и странная машина времени.' };
    return s;
  }
  s.phase = 'ending';
  // a mind raised in a cold, quarrelling home turns against its makers
  const rogue = choice === 'ai' && s.stats.unity < 25 && rand(s) < 0.6;
  s.ending = { kind: rogue ? 'rogue' : 'complete', choice, tone: endingTone(s), era: s.era, year: s.year };
  log(s, rogue ? 'Разум проснулся и решил, что люди рода ему больше не нужны.' : `Последняя глава: ${FINALE_CHOICES.find((c) => c.id === choice)?.label.toLowerCase() ?? choice}.`, 'era');
  return s;
}

// ───────── Personal interaction ─────────
export interface Interaction { label: string; desc: string }
export function interactionFor(s: GameState, c: Character): Interaction | null {
  if (c.status !== 'alive' || c.id === s.headId) return null;
  const a = ageOf(s, c);
  if (a < 4) return { label: 'Понянчить', desc: '+Единство, малыш тянется к главе.' };
  if (a < 14) return { label: 'Учить', desc: 'Шанс перенять черту главы, +Знания.' };
  if (a >= 55) return { label: 'Выслушать предания', desc: '+Знания, старшие ценят внимание.' };
  return { label: 'Поговорить по душам', desc: 'Сильно повышает доверие, +Единство.' };
}

export function interact(prev: GameState, id: string): GameState {
  const c0 = prev.characters[id];
  if (prev.interactedThisTurn || prev.phase !== 'play' || !c0 || !interactionFor(prev, c0)) return prev;
  const s = structuredClone(prev);
  const c = s.characters[id];
  const h = head(s);
  const a = ageOf(s, c);
  s.interactedThisTurn = true;
  let text = '';
  if (a < 4) { addStat(s, 'unity', 2); c.loyalty = clamp(c.loyalty + 15, -100, 100); text = `${h.name} весь вечер играет с малышом ${c.name}.`; }
  else if (a < 14) {
    addStat(s, 'knowledge', 2); c.loyalty = clamp(c.loyalty + 8, -100, 100);
    const t = h.traits.filter((x) => x !== 'frail' && x !== 'restless' && !c.traits.includes(x));
    if (t.length && rand(s) < 0.55) { const tr = pick(s, t); addTrait(c, tr); text = `${c.name} перенимает от главы черту «${TRAITS[tr].name}».`; }
    else text = `${h.name} учит ${c.sex === 'm' ? 'сына рода' : 'дочь рода'} ${c.name} всему, что знает сам${h.sex === 'm' ? '' : 'а'}.`;
  } else if (a >= 55) { addStat(s, 'knowledge', 4); c.loyalty = clamp(c.loyalty + 8, -100, 100); text = `${c.name} рассказывает старые предания рода.`; }
  else { c.loyalty = clamp(c.loyalty + 20, -100, 100); addStat(s, 'unity', 2); text = `${h.name} и ${c.name} долго говорят у огня. Между ними стало больше доверия.`; }
  s.lastResult = { title: 'Время вместе', text };
  return s;
}

// ───────── Ending summary ─────────
export function endingSummary(s: GameState) {
  const all = Object.values(s.characters);
  const generations = Math.max(...all.filter((c) => c.blood).map((c) => c.generation)) + 1;
  const branches = all.filter((c) => c.status === 'left' && c.blood && !(c.fatherId && s.characters[c.fatherId]?.status === 'left') && !(c.motherId && s.characters[c.motherId]?.status === 'left')).length;
  const st = s.stats;
  const dominant = (['wealth', 'honor', 'unity'] as StatKey[]).sort((a, b) => st[b] - st[a])[0];
  const score = Math.round(st.wealth + st.honor + st.unity + st.knowledge / 3 + s.heirlooms.length * 10 + s.traditions.length * 8 + generations * 10);
  return { generations, branches, dominant, score, members: all.length, heads: s.heads.map((id) => s.characters[id]) };
}

export function eraProgress(s: GameState) {
  const st = eraStatus(s);
  if (st.final) return { value: hasInv(s, 'ai') ? 1 : Math.min(1, (s.inventions ?? []).filter((i) => INV[i.id]?.era === s.era).length / 3), label: 'Последняя эпоха: создайте «Искусственный разум» в мастерской изобретений.' };
  const parts = [st.keyBy === 'family' ? 1 : 0, Math.min(st.prep / Math.max(1, st.prepNeed), 1), Math.min(st.turns / st.minTurns, 1), st.work / WORK_STEPS];
  return { value: parts.reduce((a, b) => a + b, 0) / 4, label: `Чтобы шагнуть в новую эпоху: завершить Великое дело «${WORKS[s.era].name}» (${st.work}/${WORK_STEPS}), изобрести все открытия этой эпохи (${st.prep}/${st.prepNeed}), последним — «${st.keyName}»${st.keyBy === 'world' ? ' (соседи уже знают его — перенять вдвое дешевле)' : ''}, и прожить в ней не меньше ${yearsText(st.minTurns * stepOf(s))} (прожито ${st.turns * stepOf(s)}).` };
}

export { relationTo };

export interface Advice { text: string; /** nothing urgent: not shown on the screen */ quiet?: boolean; focus?: FocusKind }
/** One clear next step for the player. */
export function advice(s: GameState): Advice {
  const h = head(s);
  const era = ERAS[s.era];
  const hasSpouse = !!(h.spouseId && s.characters[h.spouseId]?.status === 'alive');
  const kids = livingBlood(s).filter((c) => c.id !== h.id).length;
  if (s.queue.length) return { quiet: true, text: 'Примите решение в открытом событии.' };
  if (s.stats.wealth <= part(s, 12)) return { text: `Запасы на исходе! Выберите «${era.focusNames.craft}».`, focus: 'craft' };
  if (!hasSpouse && kids === 0) return { text: `${h.name} пока ${h.sex === 'm' ? 'один' : 'одна'}. Нажмите «Прожить ${yearsText(stepOf(s))}»: скоро придут сваты.` };
  if (kids === 0) return { text: `Детей пока нет. Поможет «${era.focusNames.hearth}».`, focus: 'hearth' };
  if (s.stats.unity < 25) return { text: `Семья ссорится. Выберите «${era.focusNames.hearth}».`, focus: 'hearth' };
  if (s.eraReady) return { text: `Открыта новая эпоха: «${ERAS[s.era + 1].name}».` };
  const can = INVENTIONS.filter((d) => d.era <= s.era && inventionStatus(s, d).ok);
  if (can.length) return { text: `Можно изобрести: «${can[0].name}».` };
  if (!unlockedFocus(s).lore) return { quiet: true, text: `Знания пока копятся сами, понемногу. Живите, растите детей — новое занятие скоро откроется.` };
  const st = eraStatus(s);
  if (s.era >= FINAL_ERA) return { quiet: true, text: 'Копите знания: последняя работа рода — «Искусственный разум».' };
  if (deedStatus(s, 'work').ok && !s.deed) return { text: `Хватает достатка на Великое дело: «${WORKS[s.era].name}».` };
  if (st.keyBy === 'family' && st.work < WORK_STEPS) return { quiet: true, text: `Для новой эпохи осталось Великое дело: «${WORKS[s.era].name}», ${st.work} из ${WORK_STEPS}.` };
  return { quiet: true, text: st.keyBy === 'family' ? `«${st.keyName}» уже в роду. До новой эпохи ещё ${yearsText(Math.max(0, st.minTurns - st.turns) * stepOf(s))}.` : `Для новой эпохи нужно «${st.keyName}». Знания даёт «${era.focusNames.lore}».` };
}

/** What actually changed between two states — shown to the player right after a decision. */
export function diffChips(a: GameState, b: GameState): { text: string; good: boolean }[] {
  const out: { text: string; good: boolean }[] = [];
  for (const k of ['wealth', 'knowledge', 'honor', 'unity'] as StatKey[]) {
    const d = b.stats[k] - a.stats[k];
    if (d) out.push({ text: `${d > 0 ? '+' : '−'}${Math.abs(d)} ${STAT_NAMES[k]}`, good: d > 0 });
  }
  for (const h of b.heirlooms) if (!a.heirlooms.some((x) => x.id === h.id)) out.push({ text: `Реликвия: ${HEIRLOOMS[h.id].name}`, good: true });
  for (const h of a.heirlooms) if (!b.heirlooms.some((x) => x.id === h.id)) out.push({ text: `Утрачено: ${HEIRLOOMS[h.id].name}`, good: false });
  for (const t of b.traditions) if (!a.traditions.includes(t)) out.push({ text: `Традиция: ${TRADITIONS[t].name}`, good: true });
  for (const c of Object.values(b.characters)) {
    const was = a.characters[c.id];
    if (!was) { out.push({ text: c.blood ? `Новый член рода: ${c.name}` : `В род вошёл ${c.name}`, good: true }); continue; }
    if (was.status === 'alive' && c.status === 'dead') out.push({ text: `Погиб${c.sex === 'm' ? '' : 'ла'}: ${c.name}`, good: false });
    if (was.status === 'alive' && c.status === 'left') out.push({ text: `Покинул${c.sex === 'm' ? '' : 'а'} дом: ${c.name}`, good: false });
    for (const t of c.traits) if (!was.traits.includes(t)) out.push({ text: `${c.name}: ${TRAITS[t].name}`, good: t !== 'frail' && t !== 'restless' });
    if (c.status === 'alive' && c.loyalty - was.loyalty <= -15) out.push({ text: `${c.name} затаил${c.sex === 'm' ? '' : 'а'} обиду`, good: false });
  }
  for (const [f, on] of Object.entries(b.flags)) if (on && !a.flags[f] && (f === 'feud' || f === 'greed')) out.push({ text: f === 'feud' ? 'Нажит враг' : 'Соседи запомнят жадность', good: false });
  return out;
}


// ── Spending wealth and fame ──────────────────────────────────────────────
export interface ShopEff { unity?: number; knowledge?: number; wealth?: number; loyalty?: number; healer?: boolean; patron?: boolean; noble?: boolean; flag?: string; cureVice?: boolean; relic?: boolean; taxFree?: boolean; winterStore?: boolean }
export interface ShopItem { id: string; stat: 'wealth' | 'honor'; cost: number; name: string; desc: string; eras?: number[]; eff: ShopEff; text: string; need?: (s: GameState) => string | null }
const all = undefined;
/** What wealth and fame can buy changes with the times. Every item has a real effect, applied in buy(). */
export const SHOP: ShopItem[] = [
  // Stone age
  { id: 'cache', eras: [0], stat: 'wealth', cost: 12, name: 'Тайник на зиму', desc: 'Мясо в холодной яме. Лютая зима не съесть запасы.', eff: { winterStore: true }, text: 'Племя прятать мясо и коренья в яму.', need: (s) => (s.boons?.winterStore ? 'Тайник уже полон' : null) },
  { id: 'hunt_feast', eras: [0], stat: 'wealth', cost: 15, name: 'Пир после охоты', desc: 'Все у одного огня. Родня ближе.', eff: { unity: 10, loyalty: 8 }, text: 'Мясо жарить до утра. Петь, плясать у огня.' },
  { id: 'shaman', eras: [0, 1], stat: 'honor', cost: 12, name: 'Позвать шамана', desc: 'Шаман лечить. Ближайшие годы смертей вдвое меньше.', eff: { healer: true }, text: 'Шаман жечь травы, обходить больных.' },
  { id: 'gifts', eras: [0, 1], stat: 'honor', cost: 15, name: 'Дары соседям', desc: 'Соседи дать шкуры и кремень в ответ.', eff: { wealth: 18 }, text: 'Племя у реки принести шкуры и кремень.' },
  // First settlements
  { id: 'granary_build', eras: [1], stat: 'wealth', cost: 20, name: 'Построить амбар', desc: 'Зерно про запас. Голод не страшен.', eff: { flag: 'granary' }, text: 'Амбар на столбах стоять у дома.', need: (s) => (s.flags.granary ? 'Амбар уже есть' : null) },
  { id: 'harvest_fest', eras: [1, 2], stat: 'wealth', cost: 18, name: 'Праздник урожая', desc: 'Вся деревня пляшет. Родня ближе.', eff: { unity: 12, loyalty: 10 }, text: 'Вся деревня плясала на поле рода.' },
  { id: 'council', eras: [1, 2], stat: 'honor', cost: 15, name: 'Слово на совете', desc: 'Старейшины мирят. Обиды забыты.', eff: { loyalty: 25, unity: 4 }, text: 'Совет рассудил споры в пользу мира.' },
  // Ancient world
  { id: 'scribe', eras: [2], stat: 'wealth', cost: 28, name: 'Нанять писца-учителя', desc: '+Знания: дети учатся письму.', eff: { knowledge: 14 }, text: 'Писец учил детей выводить знаки на табличках.' },
  { id: 'bribe', eras: [2], stat: 'wealth', cost: 15, name: 'Задобрить сборщика податей', desc: 'Следующую подать не платить.', eff: { taxFree: true }, text: 'Сборщик ушёл довольный и забыл дорогу к дому.', need: (s) => (s.boons?.taxFree ? 'Уже договорились' : null) },
  { id: 'court', eras: [2, 3], stat: 'honor', cost: 25, name: 'Покровитель при дворе', desc: 'Отведёт следующую беду от рода.', eff: { patron: true }, text: 'Влиятельный вельможа взял род под защиту.', need: (s) => (s.boons?.patron ? 'Покровитель уже есть' : null) },
  { id: 'trade_rights', eras: [2], stat: 'honor', cost: 18, name: 'Торговые права', desc: '+Достаток: рынок открыт для рода.', eff: { wealth: 25 }, text: 'Роду позволили торговать на главной площади.' },
  // Middle ages
  { id: 'herbalist', eras: [3], stat: 'wealth', cost: 25, name: 'Травница в доме', desc: 'Ближайшие годы смертей вдвое меньше — и мор не так страшен.', eff: { healer: true }, text: 'В доме поселилась травница.' },
  { id: 'guild_fee', eras: [3], stat: 'wealth', cost: 30, name: 'Взнос в гильдию', desc: 'Род в цехе: придут большие заказы.', eff: { flag: 'guild' }, text: 'Имя рода вписали в цеховую книгу.', need: (s) => (s.flags.guild ? 'Род уже в гильдии' : null) },
  { id: 'pilgrimage', eras: [3], stat: 'honor', cost: 18, name: 'Паломничество семьи', desc: '+Единство, люди теплеют друг к другу.', eff: { unity: 12, loyalty: 10 }, text: 'Семья вместе дошла до святых мест и вернулась другой.' },
  { id: 'noble', eras: [2, 3, 4], stat: 'honor', cost: 20, name: 'Знатное сватовство', desc: 'Следующая партия — из знатной семьи.', eff: { noble: true }, text: 'Сваты поехали к знатной семье.', need: (s) => (s.boons?.noble ? 'Сваты уже в пути' : null) },
  // Industrial
  { id: 'temperance', eras: [4], stat: 'wealth', cost: 25, name: 'Лечебница от пьянства', desc: 'Все пьющие в семье бросают.', eff: { cureVice: true, unity: 4 }, text: 'Пьющих родичей отвезли в лечебницу. Вернулись трезвыми.', need: (s) => (living(s).some((c) => c.vice) ? null : 'В семье никто не пьёт') },
  { id: 'gymnasium', eras: [4], stat: 'wealth', cost: 30, name: 'Гимназия для детей', desc: '+Знания: дети учатся всерьёз.', eff: { knowledge: 16 }, text: 'Дети рода пошли в гимназию.' },
  { id: 'newspaper', eras: [4, 5], stat: 'honor', cost: 18, name: 'Статья в газете', desc: '+Достаток: о деле рода узнал город.', eff: { wealth: 25 }, text: 'Газета написала о семейном деле — пошли заказы.' },
  // Modern
  { id: 'policy', eras: [5], stat: 'wealth', cost: 25, name: 'Страховой полис', desc: 'Отведёт следующий кризис.', eff: { patron: true }, text: 'Страховщики подписали полис на всю семью.', need: (s) => (s.boons?.patron ? 'Полис уже есть' : null) },
  { id: 'university', eras: [5], stat: 'wealth', cost: 35, name: 'Университет для молодых', desc: '+Знания.', eff: { knowledge: 20 }, text: 'Молодёжь рода поступила в университет.' },
  { id: 'vacation', eras: [5], stat: 'wealth', cost: 20, name: 'Семейный отпуск', desc: '+Единство: все вместе, без телефонов.', eff: { unity: 14, loyalty: 8 }, text: 'Две недели у моря. Впервые за годы все за одним столом.' },
  { id: 'ministry', eras: [5, 6], stat: 'honor', cost: 25, name: 'Связи в министерстве', desc: '+Достаток: контракты для семейного дела.', eff: { wealth: 30 }, text: 'Звонок нужному человеку принёс большой контракт.' },
  // Future
  { id: 'gene', eras: [6], stat: 'wealth', cost: 35, name: 'Генная терапия', desc: 'Ближайшие годы смертей вдвое меньше.', eff: { healer: true }, text: 'Врачи переписали семье слабые гены.' },
  { id: 'vr_reunion', eras: [6], stat: 'wealth', cost: 20, name: 'Встреча рода в виртуальности', desc: '+Единство: все ветви в одной комнате.', eff: { unity: 14, loyalty: 10 }, text: 'Родные со всех колоний собрались в одной виртуальной комнате.' },
  { id: 'grant', eras: [6], stat: 'honor', cost: 25, name: 'Грант на исследования', desc: '+Знания для последней работы рода.', eff: { knowledge: 18 }, text: 'Фонд дал роду грант — лаборатория заработала.' },
  // any era
  { id: 'reconcile', eras: [3, 4, 5, 6], stat: 'honor', cost: 15, name: 'Помирить родню', desc: 'Слово главы весомо: обиды забыты.', eff: { loyalty: 25, unity: 5 }, text: 'Старые обиды забыты.' },
  { id: 'relic', eras: [1, 2, 3, 4, 5, 6], stat: 'wealth', cost: 70, name: 'Заказать реликвию', desc: 'Мастер сделает вещь, что переживёт поколения.', eff: { relic: true }, text: '', need: (s) => (unownedRelics(s).length ? null : 'Все реликвии уже у рода') },
];
void all;

function unownedRelics(s: GameState): HeirloomId[] {
  const have = new Set([...s.heirlooms, ...s.lostHeirlooms].map((h) => h.id));
  return (Object.keys(HEIRLOOMS) as HeirloomId[]).filter((id) => !have.has(id));
}

/** Prices rise with the era, and a little every time the same thing is bought again. */
export const priceOf = (s: GameState, it: ShopItem) => Math.round(it.cost * (1 + s.era * 0.12) * (1 + 0.25 * Math.min(4, s.boughtTimes?.[it.id] ?? 0)) * modOf(s, 'price'));
export function canBuy(s: GameState, it: ShopItem): string | null {
  if (s.phase !== 'play') return 'Сейчас не время';
  if (it.eras && !it.eras.includes(s.era)) return 'Не в эту эпоху';
  if (!unlockedStats(s)[it.stat]) return `«${STAT_NAMES[it.stat]}» ещё не открыт`;
  if (s.oath && OATH[s.oath.id]?.noShop) return 'Род взял испытание: в эту эпоху ничего не покупать';
  if (s.bought?.includes(it.id)) return 'Уже сделано в эти годы';
  const cost = priceOf(s, it);
  if (s.stats[it.stat] < cost) return `Нужно ${cost} (${STAT_NAMES[it.stat].toLowerCase()})`;
  return it.need?.(s) ?? null;
}

export function buy(prev: GameState, id: string): GameState {
  const it = SHOP.find((x) => x.id === id);
  if (!it || canBuy(prev, it)) return prev;
  const s = structuredClone(prev);
  s.bought = [...(s.bought ?? []), id];
  s.flags['bought_' + id] = true; // the house remembers what was bought
  s.boons = s.boons ?? {};
  addStat(s, it.stat, -priceOf(s, it), `Влияние: ${it.name}`);
  s.boughtTimes = { ...(s.boughtTimes ?? {}), [id]: (s.boughtTimes?.[id] ?? 0) + 1 };
  const h = s.characters[s.headId];
  let text = it.text;
  const e = it.eff;
  if (e.unity) addStat(s, 'unity', e.unity);
  if (e.knowledge) addStat(s, 'knowledge', e.knowledge);
  if (e.wealth) addStat(s, 'wealth', e.wealth, `${it.name}: доход`);
  if (e.loyalty) for (const c of living(s)) c.loyalty = clamp(c.loyalty + e.loyalty, -100, 100);
  if (e.healer) s.boons.healer = true;
  if (e.patron) s.boons.patron = true;
  if (e.noble) s.boons.noble = true;
  if (e.taxFree) s.boons.taxFree = true;
  if (e.winterStore) s.boons.winterStore = true;
  if (e.flag) s.flags[e.flag] = true;
  if (e.cureVice) for (const c of living(s)) if (c.vice) { c.vice = false; c.notes.push({ year: s.year, text: 'Вылечился от пьянства.' }); }
  if (e.relic) { const rid = pick(s, unownedRelics(s)); s.heirlooms.push({ id: rid, year: s.year, era: s.era, by: h.name }); text = `Мастер закончил работу: «${HEIRLOOMS[rid].name}». Она встала на полку рода.`; }
  log(s, `${it.name}. ${text}`, 'event');
  s.lastResult = { title: it.name, text };
  return s;
}

// ── Relics on the shelf ───────────────────────────────────────────────────
export const relicPrice = (s: GameState) => 30 + s.era * 6;
export function relicAction(prev: GameState, id: string, act: 'sell' | 'gift' | 'honor'): GameState {
  const idx = prev.heirlooms.findIndex((h) => h.id === id);
  const isInv = idx < 0 && hasInv(prev, id);
  if ((idx < 0 && !isInv) || prev.phase !== 'play') return prev;
  if (isInv && act !== 'honor') return prev; // an invention is knowledge: it cannot be sold off the shelf
  if (act === 'honor' && prev.bought?.includes('honor_relic')) return prev;
  const s = structuredClone(prev);
  const name = isInv ? INV[id].name : HEIRLOOMS[id as HeirloomId].name;
  let text = '';
  if (act === 'honor') {
    s.bought = [...(s.bought ?? []), 'honor_relic'];
    addStat(s, 'unity', 6); for (const c of living(s)) c.loyalty = clamp(c.loyalty + 5, -100, 100);
    text = `Семья собралась у реликвии «${name}» и вспоминала предков.`;
  } else {
    const [h] = s.heirlooms.splice(idx, 1); s.lostHeirlooms.push(h);
    if (act === 'sell') { addStat(s, 'wealth', relicPrice(s)); addStat(s, 'unity', -8); if (unlockedStats(s).honor) addStat(s, 'honor', -6); text = `Реликвию «${name}» продали. Старики отвернулись к стене.`; }
    else { addStat(s, 'honor', 22); addStat(s, 'unity', -4); text = `Реликвию «${name}» поднесли в дар правителю. О роде заговорили.`; }
  }
  log(s, text, 'event');
  s.lastResult = { title: name, text };
  return s;
}


// ───────── Rivals: feuds become an enemy you can fight, make peace with — or burn the world over ─────────
const RIVAL_NAMES = ['Чёрного Камня', 'Клыка', 'Северного Ветра', 'Змея', 'Ястреба', 'Красной Глины', 'Железной Горы', 'Тумана'];
const rivalTitle = (s: GameState, n: string) => (s.era <= 2 ? `род ${n}` : s.era === 3 ? `дом ${n}` : `клан ${n}`);
export function rivalName(s: GameState) { return s.rival ? rivalTitle(s, s.rival.name) : ''; }

function rivalTick(s: GameState, lines: string[]) {
  if (s.flags.feud && !s.rival) {
    s.rival = { name: pick(s, RIVAL_NAMES.filter((n) => n !== s.familyName)), strength: 40 + s.era * 5, since: s.year };
    const m = s.memo?.feud;
    const t = `У рода появился враг — ${rivalTitle(s, s.rival.name)}.${m ? ` Помните: в ${m.year} году ${m.who.split('|')[0]} ${m.who.includes('|f') ? 'выбрала' : 'выбрал'} «${m.label}» (${m.title}) — вот они и пришли.` : ' Они не забудут обиды.'}`;
    lines.push(t); log(s, t, 'event');
  }
  if (!s.rival) return;
  if (!s.flags.feud) { log(s, `Вражда с ${rivalTitle(s, s.rival.name)} окончена.`, 'event'); s.rival = undefined; return; }
  s.rival.strength = clamp(s.rival.strength + 3, 0, 100);
  // enemies strike back from time to time
  if (rand(s) < (0.12 + s.rival.strength / 500) * pace(s).crisis) {
    const loss = part(s, 6 + s.rival.strength / 10);
    withSrc(`Нападение: ${rivalTitle(s, s.rival.name)}`, () => addStat(s, 'wealth', -loss));
    addStat(s, 'unity', part(s, -2));
    const t = `${rivalTitle(s, s.rival.name)[0].toUpperCase() + rivalTitle(s, s.rival.name).slice(1)} снова нападает: род потерял ${loss} достатка.`;
    lines.push(t); log(s, t, 'event');
  }
}

export interface WarOption { id: 'attack' | 'peace' | 'nuke'; name: string; desc: string; why?: string; chance?: number }
const ATTACK_NAME = ['Набег на их стоянку', 'Ночной набег на поселение', 'Поход с наёмниками', 'Поход дружины', 'Разорить их фабрики', 'Уничтожить их бизнес', 'Кибератака на их системы'];
export function warOptions(s: GameState): WarOption[] {
  if (!s.rival) return [];
  const used = s.bought?.includes('war');
  const busy = s.phase !== 'play' || s.queue.length > 0;
  const adults = livingBlood(s).filter((c) => { const a = ageOf(s, c); return a >= 16 && a < 60; }).length;
  const chance = clamp(0.4 + (s.stats.honor - s.rival.strength) / 200 + adults * 0.04, 0.1, 0.85);
  const base = busy ? 'Сначала завершите текущее событие' : used ? 'Уже было в эти годы' : undefined;
  const opts: WarOption[] = [
    { id: 'attack', name: ATTACK_NAME[s.era], chance, desc: `Нужно 15 достатка. Успех ≈${Math.round(chance * 100)}%: +20 достатка, враг слабеет, +Слава. Неудача: −10 достатка, может погибнуть кто-то из своих, −Единство.`, why: base ?? (s.stats.wealth < 15 ? 'Нужно 15 достатка' : adults < 1 ? 'Некому идти' : undefined) },
    { id: 'peace', name: 'Предложить мир', desc: 'Нужно 15 Славы: вражда закончится, +3 Единства.', why: base ?? (!unlockedStats(s).honor || s.stats.honor < 15 ? 'Нужно 15 славы' : undefined) },
  ];
  if (s.era >= 5) opts.push({ id: 'nuke', name: 'Ядерный удар', desc: 'Враг исчезнет навсегда. Но ответный огонь и ядерная зима отбросят весь мир в каменный век: часть семьи погибнет, дом станет пещерой. Изобретения останутся на полке — род будет помнить, каким был мир.', why: base });
  return opts;
}

export function wage(prev: GameState, id: WarOption['id']): GameState {
  const o = warOptions(prev).find((x) => x.id === id);
  if (!o || o.why || !prev.rival) return prev;
  const s = structuredClone(prev);
  const r = s.rival!;
  const rn = rivalTitle(s, r.name);
  s.bought = [...(s.bought ?? []), 'war'];
  let title = o.name, text = '';
  if (id === 'peace') {
    addStat(s, 'honor', -15); addStat(s, 'unity', 3);
    s.flags.feud = false; s.rival = undefined;
    text = `Род предложил мир, и ${rn} его приняли. Старую вражду закончили общим столом.`;
  } else if (id === 'attack') {
    withSrc(`Война: ${o.name}`, () => addStat(s, 'wealth', -15));
    if (rand(s) < (o.chance ?? 0.5)) {
      withSrc('Военная добыча', () => addStat(s, 'wealth', 20));
      addStat(s, 'honor', 4);
      r.strength -= 25;
      text = `Удар удался: ${rn} отступили и потеряли добро.`;
      if (r.strength <= 0) { s.flags.feud = false; s.rival = undefined; addStat(s, 'honor', 6); text += ' Враг сломлен — вражда окончена.'; }
    } else {
      withSrc('Потери на войне', () => addStat(s, 'wealth', -10));
      addStat(s, 'unity', -4);
      r.strength = Math.min(100, r.strength + 5);
      text = `Удар провалился. ${rn[0].toUpperCase() + rn.slice(1)} отбились.`;
      if (rand(s) < 0.35) {
        const pool = living(s).filter((c) => c.id !== s.headId && ageOf(s, c) >= 16 && ageOf(s, c) < 60);
        if (pool.length) { const v = pick(s, pool); killCharacter(s, v, v.sex === 'm' ? 'погиб в схватке с врагами рода' : 'погибла в схватке с врагами рода'); text += ` ${v.name} не вернул${v.sex === 'm' ? 'ся' : 'ась'}.`; s.lastVictim = v.id; }
      }
    }
  } else {
    // the end of the world as the family knew it
    title = 'Ядерная зима';
    s.flags.feud = false; s.rival = undefined;
    s.collapses = (s.collapses ?? 0) + 1;
    if (s.collapses >= 2) { s.phase = 'ending'; s.ending = { kind: 'ashes', era: s.era, year: s.year }; s.queue = []; }
    const dead: string[] = [];
    for (const c of living(s)) if (c.id !== s.headId && rand(s) < 0.45) { killCharacter(s, c, c.sex === 'm' ? 'погиб в ядерной зиме' : 'погибла в ядерной зиме'); dead.push(c.name); }
    s.oath = undefined; s.era = 0; s.turnsInEra = 0; s.eraReady = false;
    s.world = { known: [], news: [{ year: s.year, era: 0, text: 'Города погасли. Мир снова живёт у костров.' }] };
    withSrc('Ядерная зима', () => addStat(s, 'wealth', Math.min(0, 12 - s.stats.wealth))); s.stats.honor = 0; addStat(s, 'unity', -15);
    s.heirlooms = s.heirlooms.filter(() => rand(s) < 0.5);
    text = `${rn[0].toUpperCase() + rn.slice(1)} больше нет. Но небо потемнело на годы, и вместе с врагом погиб весь прежний мир. ${dead.length ? `Не пережили зиму: ${dead.join(', ')}. ` : ''}Выжившие укрылись в пещере. Полка с изобретениями уцелела — род помнит, каким был мир: теперь всё изобретается втрое дешевле, а эпохи сменяются за 20 лет.`;
    log(s, text, 'era');
  }
  if (id !== 'nuke') log(s, `${title}. ${text}`, 'event');
  s.lastResult = { title, text };
  checkExtinction(s);
  return s;
}


// ───────── Every era has its own rule of life ─────────
export const ERA_MECHANIC: { name: string; desc: string }[] = [
  { name: 'Суровые зимы', desc: 'Раз в {3} — лютая зима: пропитание вдвое дороже. Горшок и игла смягчают её.' },
  { name: 'Урожайные годы', desc: 'Доход поля зависит от погоды: щедрый год, тощий год. Орошение выравнивает.' },
  { name: 'Подати', desc: 'Правитель берёт десятину. Слава 40+ — платите вполовину.' },
  { name: 'Моровые поветрия', desc: 'Иногда приходит мор: смертность вдвое выше. Травник и водопровод спасают.' },
  { name: 'Фабрики и кабаки', desc: 'Вино дёшево: кто-то спивается и не работает. Единство возвращает его.' },
  { name: 'Рынок', desc: 'Подъём удваивает доход от дела, кризис съедает. Страховка смягчает спад.' },
  { name: 'Автоматизация', desc: 'Машины работают за людей: ремесло слабее, знания сильнее. Единство тает.' },
];
/** The rule of the age in years, whatever the length of a step is. */
export const mechanicText = (era: number, s?: GameState | null) => ERA_MECHANIC[era].desc.replace(/\{(\d)\}/, (_m, n) => yearsText(+n * (s ? stepOf(s) : 10)));

function eraMechanic(s: GameState, lines: string[]) {
  const say = (t: string) => { lines.push(t); };
  switch (s.era) {
    case 0: if (s.turnsInEra % 3 === 2 && s.boons?.winterStore) { s.boons.winterStore = false; say('Лютая зима, но тайник с запасами выручил семью.'); }
    else if (s.turnsInEra % 3 === 2) {
      const extra = Math.round(upkeep(s) * (hasInv(s, 'pot') && hasInv(s, 'needle') ? 0.3 : hasInv(s, 'pot') || hasInv(s, 'needle') ? 0.6 : 1));
      withSrc('Лютая зима', () => addStat(s, 'wealth', -extra)); say(`Лютая зима: запасы таяли быстрее (−${extra} достатка).`);
    } break;
    case 1: if (s.focus === 'craft') {
      const spread = hasInv(s, 'irrigation') ? 4 : 9;
      const v = Math.round((rand(s) * 2 - 1) * spread * flowOf(s));
      if (v) { withSrc(v > 0 ? 'Щедрый урожай' : 'Тощий год', () => addStat(s, 'wealth', v)); say(v > 0 ? `Щедрый урожай: +${v} достатка.` : `Тощий год: ${v} достатка.`); }
    } break;
    case 2: {
      if (s.boons?.taxFree) { s.boons.taxFree = false; say('Сборщик податей прошёл мимо дома — договорённость в силе.'); break; }
      const tax = Math.round(s.stats.wealth * (s.stats.honor >= 40 ? 0.05 : 0.1) * flowOf(s));
      if (tax > 0) { withSrc(s.stats.honor >= 40 ? 'Подать (привилегия рода)' : 'Подать правителю', () => addStat(s, 'wealth', -tax)); say(`Сборщик податей забрал ${tax} достатка${s.stats.honor >= 40 ? ' — по привилегии вдвое меньше' : ''}.`); }
    } break;
    case 3: if (rand(s) < 0.22) {
      s.flags.plague = true; say('По стране идёт мор. Это время смертельно опасно.');
      log(s, 'Моровое поветрие прошло по стране.', 'event');
    } else s.flags.plague = false; break;
    case 4: break; // drink is handled with personal fates
    case 5: {
      const m = s.market ?? 0;
      const next = clamp(m + (rand(s) < 0.5 ? 1 : -1) * (rand(s) < 0.35 ? 2 : 1), -2, 2);
      s.market = next;
      if (s.focus === 'craft') {
        const v = Math.round(next * 4 * flowOf(s) * (next < 0 && hasInv(s, 'insurance') ? 0.5 : 1));
        if (v) { withSrc(v > 0 ? 'Подъём на рынке' : 'Кризис на рынке', () => addStat(s, 'wealth', v)); say(v > 0 ? `Рынок на подъёме: дело принесло ещё +${v}.` : `Кризис на рынке: дело потеряло ${-v}.`); }
      }
    } break;
    case 6: {
      if (s.focus === 'craft') { withSrc('Автоматизация: работы меньше', () => addStat(s, 'wealth', part(s, -3))); }
      if (s.focus === 'lore') addStat(s, 'knowledge', part(s, 3));
      if (s.stats.unity > 40 && steady(s)) addStat(s, 'unity', -1);
    } break;
  }
}

/** Personal fates differ by era: people leave, change or are lost in ways their time allows. */
function fates(s: GameState, lines: string[]) {
  // industrial drink: falling in and climbing out
  for (const c of living(s)) {
    if (!c.vice) continue;
    if (rand(s) < 0.15 + s.stats.unity / 300) {
      c.vice = false; c.notes.push({ year: s.year, text: 'Бросил' + (c.sex === 'm' ? '' : 'а') + ' пить.' });
      const t = `${c.name} бросил${c.sex === 'm' ? '' : 'а'} пить — семья не отступилась.`; lines.push(t); log(s, t, 'event');
      addStat(s, 'unity', 2);
    } else if (rand(s) < 0.2) {
      addStat(s, 'unity', -3);
      const t = `${c.name} снова пропадает в кабаке. В доме ругань.`; lines.push(t);
    }
  }
  // personal fates take people only from a family big enough to spare them
  const adults = living(s).filter((c) => c.id !== s.headId && ageOf(s, c) >= 16 && ageOf(s, c) < 70 && !c.trial);
  if (!adults.length || living(s).length < 6 || rand(s) > (0.22 * stepOf(s)) / 10) return;
  const c = pick(s, adults);
  const he = c.sex === 'm';
  const a = ageOf(s, c);
  const leave = (why: string, text: string) => { const before = c.status; makeLeave(s, c, why); if (c.status !== before) { lines.push(text); log(s, text, 'branch'); } };
  switch (s.era) {
    case 0: if (a < 45 && rand(s) < 0.5) { killCharacter(s, c, he ? 'не вернулся с охоты' : 'не вернулась с охоты'); lines.push(`${c.name} уш${he ? 'ёл' : 'ла'} на охоту и не вернул${he ? 'ся' : 'ась'}.`); s.lastVictim = c.id; } break;
    case 1: leave('Ушёл основать новую деревню.', `${c.name} уш${he ? 'ёл' : 'ла'} за реку — основывать свою деревню.`); break;
    case 2: if (he && a < 40) leave('Ушёл служить в войско.', `${c.name} ушёл в войско правителя и не вернулся в дом.`); else leave('Ушла служить в храм.', `${c.name} уш${he ? 'ёл' : 'ла'} служить в храм.`); break;
    case 3: if (rand(s) < 0.5) leave('Ушёл в монастырь.', `${c.name} принял${he ? '' : 'а'} постриг и уш${he ? 'ёл' : 'ла'} в монастырь.`); else if (he && a < 45) leave('Ушёл в дальний поход.', `${c.name} ушёл в дальний поход за славой.`); break;
    case 4: if (!c.vice && rand(s) < 0.6) { c.vice = true; c.notes.push({ year: s.year, text: 'Начал' + (he ? '' : 'а') + ' пить.' }); addStat(s, 'unity', -3); const t = `${c.name} начал${he ? '' : 'а'} пить после смен на фабрике. Работать ${he ? 'он' : 'она'} больше не может.`; lines.push(t); log(s, t, 'event'); }
      else leave('Уехал в город на заработки.', `${c.name} уехал${he ? '' : 'а'} в фабричный город и осел${he ? '' : 'а'} там.`); break;
    case 5: if (rand(s) < 0.5) leave('Эмигрировал за океан.', `${c.name} эмигрировал${he ? '' : 'а'} за океан. Пишет редко.`);
      else if (c.spouseId && s.characters[c.spouseId]?.status === 'alive') { const sp = s.characters[c.spouseId]; if (!sp.blood && sp.id !== s.headId) { sp.status = 'left'; sp.leftYear = s.year; c.spouseId = undefined; addStat(s, 'unity', -3); const t = `${c.name} и ${sp.name} развелись. ${sp.name} уш${sp.sex === 'm' ? 'ёл' : 'ла'} из дома.`; lines.push(t); log(s, t, 'branch'); } } break;
    case 6: if (rand(s) < 0.5) leave('Улетел в орбитальную колонию.', `${c.name} улетел${he ? '' : 'а'} жить в орбитальную колонию.`);
      else if (a > 55) { killCharacter(s, c, he ? 'перенёс сознание в цифровой архив' : 'перенесла сознание в цифровой архив'); lines.push(`${c.name} ${he ? 'выбрал' : 'выбрала'} перенос сознания в архив. Тело угасло, голос остался в сети.`); } break;
  }
}


// ───────── Fate's twists: a written outcome is only the most likely one ─────────
function rollTwist(s: GameState, effects: Effect[]): { effects: Effect[]; text: string } | null {
  const r = rand(s);
  const worseP = s.difficulty === 'hard' ? 0.3 : s.difficulty === 'easy' ? 0.18 : 0.25;
  const betterP = s.difficulty === 'hard' ? 0.12 : s.difficulty === 'easy' ? 0.2 : 0.15;
  const stats = effects.filter((e): e is Extract<Effect, { t: 'stat' }> => e.t === 'stat');
  if (!stats.length) return null;
  if (r < worseP) {
    const out = effects.map((e) => (e.t === 'stat' && e.v > 0 ? { ...e, v: Math.round(e.v * (0.2 + rand(s) * 0.3)) } : e.t === 'stat' && e.v < 0 ? { ...e, v: Math.round(e.v * 1.4) } : e));
    if (!stats.some((e) => e.k === 'unity' && e.v < 0)) out.push({ t: 'stat', k: 'unity', v: -2 });
    return { effects: out, text: pick(s, WORSE)[voiceOf(s.era)] };
  }
  if (r < worseP + betterP) {
    const out = effects.map((e) => (e.t === 'stat' && e.v > 0 ? { ...e, v: Math.round(e.v * 1.6) } : e.t === 'stat' && e.v < 0 ? { ...e, v: Math.round(e.v * 0.5) } : e));
    return { effects: out, text: pick(s, BETTER)[voiceOf(s.era)] };
  }
  return null;
}


/** "Remember when…": the earlier decision this event grows out of, if any. */
export function recallFor(s: GameState, eventId: string): string | null {
  const def = EVENT_MAP[eventId];
  const m = def?.recall ? s.memo?.[def.recall] : undefined;
  if (!m) return null;
  const [who, f] = m.who.split('|');
  return `Помните: в ${m.year} году ${who} решил${f ? 'а' : ''} «${m.label}» (${m.title}). Вот к чему это привело.`;
}


// ───────── The rules in plain words. The only place where they are written: hints on the screen and the page «Как играть» both read from here ─────────
export interface Tip { id: string; target?: string; title: string; text: string }
export const TIPS: Record<string, Tip> = Object.fromEntries(([
  ['focus', 'focus', 'Чем занят род', 'Выберите одно занятие. Число внизу — сколько оно принесёт за эти годы.'],
  ['advance', 'advance', 'Прожить время', 'Нажмите, и пройдут годы. Каждый раз случится что-то новое.'],
  ['goal', 'goal', 'Новая эпоха', 'Сделайте все открытия эпохи и проживите в ней нужное число лет. На полоске видно, что осталось.'],
  ['wealth', 'stat-wealth', 'Достаток', STAT_DESC.wealth], ['knowledge', 'stat-knowledge', 'Знания', STAT_DESC.knowledge], ['honor', 'stat-honor', 'Слава', STAT_DESC.honor], ['unity', 'stat-unity', 'Единство', STAT_DESC.unity],
  ['deeds', 'deeds', 'Поход, стройка, учёба', 'Кроме занятия, можно взять ещё одно дело, а если живёте по году — два разных. Поход — добыча и риск. Стройка — дом крепче. Учёба — новая черта у ребёнка.'],
  ['inv', 'inv', 'Изобретения', 'Здесь тратят Знания. За раз — одно открытие. Каждое облегчает жизнь.'],
  ['shop', 'shop', 'Влияние', 'Здесь тратят Достаток и Славу: праздник, лекарь, союз, мир с врагом.'],
  ['shelf', 'shelf', 'Полка рода', 'Реликвии и открытия. Нажмите на предмет: почтить, продать или подарить.'],
  ['family', 'family', 'Семья', 'Нажмите на лицо, чтобы узнать характер и судьбу.'],
  ['omen', 'omen', 'Беда', 'Накопите к сроку то, что на ней написано. Не успеете — рискуете жизнью родича.'],
  ['sign', 'sign', 'Знамение', 'Ближайшие годы особенные: что-то выгоднее, что-то опаснее.'],
  ['vow', 'vow', 'Клятва', 'Обещание умершему главе. Успеете — награда, не успеете — стыд.'],
  ['era', 'era', 'Эпоха готова', 'Можно шагнуть дальше. Или задержаться и окрепнуть.'],
] as [string, string, string, string][]).map(([id, target, title, text]) => [id, { id, target, title, text }]));
/** Hints due now: each only once, when its thing first matters, and no more than two in a turn. */
export function dueTips(s: GameState): Tip[] {
  if (s.phase !== 'play' || s.flags.noTutorial) return [];
  const seen = new Set(s.tips ?? []); const u = unlockedStats(s); const T = s.turn;
  const now = [s.omen && 'omen', s.vow && 'vow', s.sign && 'sign', s.eraReady && 'era'].filter((x): x is string => !!x && !seen.has(x)).slice(0, 1);
  const calm = ['focus', 'advance', T >= 1 && u.wealth && 'wealth', T >= 1 && 'goal', u.knowledge && 'inv', T >= 1 && living(s).length >= 2 && 'deeds', T >= 2 && u.unity && 'unity', T >= 3 && u.honor && 'honor', T >= 3 && living(s).length >= 2 && 'family', T >= 4 && u.wealth && SHOP.some((it) => !canBuy(s, it)) && 'shop'].filter((x): x is string => !!x && !seen.has(x));
  const left = 2 - (s.tipAt?.turn === T ? s.tipAt.n : 0);
  return [...now, ...calm].slice(0, Math.max(0, left)).map((id) => TIPS[id]);
}
export function skipTour(prev: GameState): GameState { return { ...prev, flags: { ...prev.flags, noTutorial: true } }; }
export function restartTour(prev: GameState): GameState { return { ...prev, tips: [], tipAt: undefined, flags: { ...prev.flags, noTutorial: false } }; }
export function markTip(prev: GameState, id: string): GameState { return { ...prev, tips: [...(prev.tips ?? []), id], tipAt: { turn: prev.turn, n: (prev.tipAt?.turn === prev.turn ? prev.tipAt.n : 0) + 1 } }; }


// ───────── Endings: what the player has found so far, and the saga of this family ─────────
export const ENDING_LIST: { id: string; name: string; hint: string }[] = [
  { id: 'ai_bright', name: 'История, ставшая игрой', hint: 'Запустить разум в крепкой и сытой семье' },
  { id: 'ai_bitter', name: 'Горькая летопись', hint: 'Запустить разум после войн или нужды' },
  { id: 'ai_hollow', name: 'Чужая память', hint: 'Запустить разум в холодном доме — и повезти' },
  { id: 'rogue', name: 'Холодный разум', hint: 'Запустить разум в доме без единства' },
  { id: 'stars', name: 'Звёздный ковчег', hint: 'Отказаться от ИИ и улететь к звёздам' },
  { id: 'immortal', name: 'Вечные', hint: 'Отказаться от ИИ и победить старость' },
  { id: 'upload', name: 'Цифровой дом', hint: 'Отказаться от ИИ и уйти в цифру' },
  { id: 'earth', name: 'Сад Земли', hint: 'Отказаться от ИИ и вернуть планету природе' },
  { id: 'loop', name: 'Петля времени', hint: 'Пройти финал после путешествия во времени' },
  { id: 'extinct', name: 'Последний из рода', hint: 'Род угас' },
  { id: 'scattered', name: 'Разошедшиеся', hint: 'Единство упало до нуля' },
  { id: 'ashes', name: 'Пепел', hint: 'Дважды ответить ядерным огнём' },
];
export interface RunRecord { key: string; when: number; family: string; difficulty: string; ending: string; endingName: string; era: number; year: number; generations: number; cause: string; why: string[] }
/** One line per finished run for the chronicle in the menu: how far the family got, how it ended and the decisions that weighed most. */
export function runRecord(s: GameState): RunRecord {
  const id = endingId(s);
  const e = s.ending!;
  const gens = Math.max(0, ...Object.values(s.characters).filter((c) => c.blood).map((c) => c.generation)) + 1;
  const cause = e.kind === 'extinct' ? (e.year === 0 ? 'Не добыли огонь в первую ночь.' : 'Не осталось кровных наследников.')
    : e.kind === 'scattered' ? 'Единство тридцать лет держалось на дне — семья разъехалась.'
    : e.kind === 'ashes' ? 'Второй ядерный удар.'
    : e.kind === 'rogue' ? `Разум запущен в расколотой семье (единство ${Math.round(s.stats.unity)}%).`
    : `Финал: «${ENDING_LIST.find((x) => x.id === id)?.name ?? id}».`;
  // which stat decided the outcome
  const key: StatKey = e.kind === 'scattered' || e.kind === 'rogue' ? 'unity' : e.kind === 'extinct' ? 'unity' : e.kind === 'ashes' ? 'honor' : 'knowledge';
  const score = (x: NonNullable<GameState['decisions']>[number]) => (x.lost ?? 0) * 30 + Math.abs(x.d[key] ?? 0) * 2 + Object.values(x.d).reduce((a, v) => a + Math.abs(v ?? 0), 0) * 0.3;
  const sign = (v: number) => (v > 0 ? '+' : '') + v;
  const top = [...(s.decisions ?? [])].sort((a, b) => score(b) - score(a)).slice(0, 4).sort((a, b) => a.year - b.year);
  const why = top.map((x) => {
    const fx = (Object.entries(x.d) as [StatKey, number][]).filter(([, v]) => Math.abs(v) >= 2).map(([k, v]) => `${STAT_NAMES[k]} ${sign(v)}`);
    if (x.lost) fx.push(x.lost === 1 ? 'в роду на одного меньше' : `в роду на ${x.lost} меньше`);
    return `${x.year} г., ${ERAS[x.era].name}: «${x.title}» — ${x.label}${fx.length ? ` (${fx.join(', ')})` : ''}`;
  });
  if ((s.collapses ?? 0) > 0) why.push(`Ядерный удар отбросил род в каменный век (${s.collapses} раз).`);
  if ((s.loops ?? 0) > 0) why.push(`Машина времени вернула род в Новое время (${s.loops} раз).`);
  return { key: `${s.seed}-${s.familyName}-${e.year}-${id}`, when: Date.now(), family: familyTitle(s), difficulty: s.difficulty ?? 'normal', ending: id, endingName: ENDING_LIST.find((x) => x.id === id)?.name ?? id, era: e.era, year: e.year, generations: gens, cause, why };
}
export function endingId(s: GameState): string {
  const e = s.ending; if (!e) return '';
  if (e.kind !== 'complete') return e.kind;
  if ((s.loops ?? 0) > 0) return 'loop';
  if (e.choice === 'ai') return `ai_${e.tone ?? 'bright'}`;
  return e.choice ?? 'ai_bright';
}

/** A short saga of this particular family, told from its own chronicle — different every game. */
export function sagaOf(s: GameState): string[] {
  const out: string[] = [];
  const founder = s.characters[s.heads[0]];
  if (founder) out.push(`${s.year > 0 ? 'Всё началось' : 'Всё могло начаться'} в пещере у реки: ${founder.name} ${founder.sex === 'm' ? 'добыл' : 'добыла'} огонь и ${founder.sex === 'm' ? 'сохранил' : 'сохранила'} его до утра.`);
  const firstInv = (s.inventions ?? []).filter((i) => i.id !== 'fire')[0];
  if (firstInv) out.push(`В ${firstInv.year} году ${firstInv.by} ${INV[firstInv.id] ? `создал${s.heads.some((h) => s.characters[h]?.name === firstInv.by && s.characters[h]?.sex === 'f') ? 'а' : ''} «${INV[firstInv.id].name}» — первую вещь на полке рода` : 'создал первое изобретение'}.`);
  const memo = Object.values(s.memo ?? {}).sort((a, b) => a.year - b.year);
  if (memo.length) { const m = memo[Math.floor(memo.length / 2)]; out.push(`Самым памятным решением стал ${m.year} год: ${m.who.split('|')[0]} — «${m.label}». Последствия этого выбора род разгребал ещё долго.`); }
  const headsDead = s.heads.map((id) => s.characters[id]).filter((c) => c && c.status === 'dead' && c.deathCause);
  const tragic = headsDead.find((c) => /погиб|не вернул|зим|войн|ядерн/.test(c.deathCause ?? ''));
  if (tragic) out.push(`${tragic.name}, глава рода, ${tragic.deathCause}. Этот год семья поминала ещё много поколений.`);
  const lost = Object.values(s.characters).filter((c) => c.status === 'left' && c.blood).length;
  if (lost > 2) out.push(`${lost} родичей за века ушли из дома — кто за реку, кто за океан, кто в обиде. Где-то живут их потомки.`);
  if (s.rival) out.push(`Вражда с ${s.rival.name} так и не закончилась.`);
  if ((s.collapses ?? 0) > 0) out.push('Однажды род ответил врагу ядерным огнём, и мир вернулся к кострам. Полка изобретений уцелела.');
  if ((s.loops ?? 0) > 0) out.push(`Машина времени ${(s.loops ?? 0) > 1 ? `${s.loops} раза` : 'однажды'} вернула семью на век назад. Этот век пришлось прожить снова.`);
  const last = s.characters[s.headId];
  if (last) out.push(`Последним главой ${s.ending?.kind === 'extinct' ? 'рода был' : 'стал'}${last.sex === 'f' ? 'а' : ''} ${last.name} — ${s.heads.length}-${s.heads.length % 10 === 3 ? 'й' : 'й'} по счёту. Наследие уложилось в ${s.year} лет и ${(s.inventions ?? []).length + s.heirlooms.length} предметов на полке.`);
  return out;
}


// ───────── Deeds of the decade: one optional undertaking beside the family's work ─────────
/** [label, crossed, washed back] for each way, in three tongues. */
const FORD: Record<FordWay, [string, string, string]>[] = [
  { wade: ['Идти вброд', 'Вода по грудь. Холодно! Но другой берег наш.', 'Река сбить с ног. Река сильнее! Вернуть на свой берег.'], raft: ['Вязать плот', 'Плот кривой. Плот плыть! Все сухие.', ''], bridge: ['Искать узкое место', 'Долго идти вверх. Там камни, там перейти.', ''] },
  { wade: ['Перейти вброд', 'И расступились волны пред смелыми.', 'И повергла их река, и вернула туда, откуда пришли.'], raft: ['Нанять перевозчика', 'И взял перевозчик монету, и перевёз.', ''], bridge: ['Искать мост', 'И шли они до моста полдня, и перешли посуху.', ''] },
  { wade: ['Переплыть самим', 'Мокрые, счастливые, на том берегу!', 'Течение оказалось сильнее. Выбросило обратно.'], raft: ['Взять лодку', 'Лодочник взял вперёд, но довёз.', ''], bridge: ['Идти до моста', 'Крюк в пять километров. Зато сухие.', ''] },
];
export type DeedKind = 'explore' | 'build' | 'teach' | 'work';
/** The great work of an age: three big steps, years of labour, and no new age without it. */
export const WORK_STEPS = 3;
export const workDone = (s: GameState, era = s.era) => s.works?.[era] ?? 0;
export const workName = (era: number) => WORKS[era].name;
/** Finished works make every later age of the family a little easier. */
export const worksWhole = (s: GameState) => Object.values(s.works ?? {}).filter((n) => n >= WORK_STEPS).length;
export const DEED_NAMES: Record<DeedKind, string[]> = {
  explore: ['Поход за перевал', 'Разведать земли', 'Плавание за море', 'Паломничество', 'Экспедиция', 'Путешествие', 'Полёт на орбиту'],
  build: ['Утеплить пещеру', 'Новые стены', 'Перестроить дом', 'Расширить дом', 'Провести водопровод', 'Ремонт', 'Умный дом'],
  teach: ['Учить охоте', 'Учить знакам', 'Отдать в учение', 'Учить грамоте', 'Учитель на дому', 'Репетиторы', 'Нейрообучение'],
  work: WORKS.map((w) => w.name),
};
export const DEED_DESC: Record<DeedKind, string> = {
  explore: 'Уйти в новые земли: 1–3 человека. Каждый ушедший — работа дома −15%.',
  build: 'Дом крепче: пропитание −8% навсегда, +Единство. До 3 раз за эпоху.',
  teach: 'Кто-то из семьи получает новую черту. Сначала учат подростков.',
  work: 'Великое дело эпохи в три шага. Без него новая эпоха не откроется. Каждый шаг: Слава и непростое решение.',
};
export function houseLevel(s: GameState) { return s.house?.[s.era] ?? 0; }
const deedCost = (s: GameState, k: DeedKind): { stat?: StatKey; n: number } =>
  k === 'work' ? { stat: 'wealth', n: Math.round((13 + 6 * workDone(s)) * (1 + s.era * 0.22) * (0.35 + 0.65 * flowOf(s)) * modOf(s, 'price')) }
  : k === 'build' ? { stat: 'wealth', n: Math.round((14 + 10 * houseLevel(s)) * (1 + s.era * 0.35) * (0.35 + 0.65 * flowOf(s))) }
  : k === 'teach' ? { stat: 'knowledge', n: Math.min(Math.round((6 + s.era * 5) * (0.35 + 0.65 * flowOf(s))), Math.max(0, Math.round(s.stats.knowledge))) } : { stat: 'wealth', n: Math.round(6 * (1 + s.era * 0.45) * flowOf(s)) * (s.flags.explored_last ? 2 : 1) };
export type Supply = 'food' | 'arms' | 'gifts';
export const SUPPLY: Record<Supply, { name: string; base: number; desc: string }> = {
  food: { name: 'Еда', base: 8, desc: '+1 к силам, раны реже' },
  arms: { name: 'Оружие', base: 10, desc: 'Опасность в пути ниже' },
  gifts: { name: 'Подарки', base: 12, desc: '+50% Славы там, где есть люди' },
};
export const supplyCost = (s: GameState, k: Supply) => Math.round(SUPPLY[k].base * (1 + s.era * 0.25) * (0.35 + 0.65 * flowOf(s)));
const MAX_PARTY = 3;
const isAdult = (s: GameState, c: Character) => ageOf(s, c) >= 16 && ageOf(s, c) < 55 && !c.trial;
/** Who may go: adults 16–54. The head too, if an adult stays behind to speak for the family. */
export function partyOptions(s: GameState): { c: Character; ok: boolean; why?: string }[] {
  const alive = living(s);
  return alive.filter((c) => isAdult(s, c)).map((c) => {
    if (c.id === s.headId && !alive.some((x) => x.id !== c.id && ageOf(s, x) >= 16 && !x.trial)) return { c, ok: false, why: 'Некому остаться за главу' };
    return { c, ok: true };
  });
}
const wild = (c: Character) => (c.traits.includes('restless') || c.traits.includes('brave') ? 1 : 0);
/** The usual party when the owner does not choose: two adults who are not the head. */
export function defaultParty(s: GameState): Character[] {
  const pool = partyOptions(s).filter((o) => o.ok && o.c.id !== s.headId).map((o) => o.c);
  return pool.sort((a, b) => wild(b) - wild(a) || ageOf(s, a) - ageOf(s, b)).slice(0, 2);
}
/** Whether a chosen party can still leave: 1–3 people, all able to go, and someone stays home. */
function validParty(s: GameState, ids: string[]): Character[] {
  const ok = new Set(partyOptions(s).filter((o) => o.ok).map((o) => o.c.id));
  const party = [...new Set(ids)].filter((id) => ok.has(id)).slice(0, MAX_PARTY).map((id) => s.characters[id]);
  return party.length && living(s).length - party.length >= 1 ? party : [];
}
export function explorersFor(s: GameState) { return explorers(s); }
function explorers(s: GameState, plan = s.deedPlan): Character[] {
  const chosen = plan ? validParty(s, plan.party) : [];
  return chosen.length ? chosen : defaultParty(s);
}
/** Supplies the plan pays for: only what the family can afford together. */
function plannedSupplies(s: GameState, plan?: GameState['deedPlan']): Supply[] {
  const out: Supply[] = []; let left = s.stats.wealth;
  for (const k of ['food', 'arms', 'gifts'] as Supply[]) if (plan?.[k] && supplyCost(s, k) <= left) { out.push(k); left -= supplyCost(s, k); }
  return out;
}
/** Outfit the journey: add or drop a traveller, or switch a supply. Impossible choices change nothing. */
export function setPlan(prev: GameState, ch: { who?: string; supply?: Supply }): GameState {
  if (prev.deed !== 'explore') return prev;
  const s = structuredClone(prev);
  const plan = s.deedPlan ?? { party: defaultParty(s).map((c) => c.id), food: false, arms: false, gifts: false };
  if (ch.who) {
    const has = plan.party.includes(ch.who);
    if (has) { if (plan.party.length <= 1) return prev; plan.party = plan.party.filter((id) => id !== ch.who); }
    else {
      if (plan.party.length >= MAX_PARTY) return prev;
      if (!validParty(s, [...plan.party, ch.who]).some((c) => c.id === ch.who)) return prev;
      plan.party = [...plan.party, ch.who];
    }
  }
  if (ch.supply) {
    if (plan[ch.supply]) plan[ch.supply] = false;
    else {
      const spent = (['food', 'arms', 'gifts'] as Supply[]).filter((k) => plan[k]).reduce((a, k) => a + supplyCost(s, k), 0);
      if (spent + supplyCost(s, ch.supply) > s.stats.wealth) return prev;
      plan[ch.supply] = true;
    }
  }
  s.deedPlan = plan;
  return s;
}
/** Teaching always finds someone: a teenager first, then the youngest who still can learn. */
const pupil = (s: GameState): Character | undefined => {
  const kids = living(s).filter((c) => c.blood && ageOf(s, c) >= 6 && ageOf(s, c) < 16).sort((a, b) => ageOf(s, b) - ageOf(s, a));
  return kids.find((c) => c.traits.length < 3) ?? living(s).filter((c) => ageOf(s, c) >= 16 && c.traits.length < 3).sort((a, b) => ageOf(s, a) - ageOf(s, b))[0] ?? kids[0] ?? living(s)[0];
};
export function deedStatus(s: GameState, k: DeedKind): { ok: boolean; why?: string; cost: string; name: string } {
  const c = deedCost(s, k);
  const cost = c.stat && c.n > 0 ? `−${c.n} ${STAT_NAMES[c.stat].toLowerCase()}` : 'бесплатно';
  const name = k === 'work' ? WORKS[s.era].steps[Math.min(WORK_STEPS - 1, workDone(s))][0] : DEED_NAMES[k][s.era];
  const u = unlockedStats(s);
  let why: string | undefined;
  if (k === 'explore') { if (s.turn < 1) why = 'Поход откроется чуть позже'; else if (!defaultParty(s).length && !partyOptions(s).some((o) => o.ok)) why = 'Главе одному нельзя: нужен ещё один взрослый'; else if (s.stats.wealth < c.n) why = `Нужно ${c.n} достатка на припасы${s.flags.explored_last ? '. Второй поход подряд стоит вдвое дороже' : ''}`; }
  if (k === 'build') { if (!u.wealth) why = 'Откроется с Достатком'; else if (houseLevel(s) >= 3) why = 'Дом уже лучший в эпохе'; else if (s.stats.wealth < c.n) why = `Нужно ${c.n} достатка`; }
  if (k === 'work') { if (!u.wealth || s.turn < 4) why = 'Начнётся чуть позже'; else if (workDone(s) >= WORK_STEPS) why = `«${WORKS[s.era].name}» завершено`; else if (living(s).filter((x) => ageOf(s, x) >= 14).length < 2) why = 'Одному не справиться: нужны двое взрослых'; else if (s.stats.wealth < c.n) why = `Нужно ${c.n} достатка`; }
  if (k === 'teach') { if (!u.knowledge) why = 'Откроется со Знаниями'; }
  // two deeds paid from the same stores must fit together
  if (!why && deedRoom(s) > 1 && s.deed && s.deed !== k) { const o = deedCost(s, s.deed); if (c.stat === 'wealth' && o.stat === 'wealth' && s.stats.wealth < c.n + o.n) why = `Нужно ${c.n + o.n} достатка`; }
  return { ok: !why, why, cost, name };
}
/** A year lived one at a time has room for two different deeds. */
export const deedRoom = (s: GameState) => (stepOf(s) === 1 ? 2 : 1);
/** Choose a deed, or take it back. A journey, when there is one, is always kept in `deed`. */
export function chooseDeed(prev: GameState, k: DeedKind | undefined): GameState {
  if (k && prev.deed === k) return { ...prev, deed: prev.deed2, deed2: undefined, deedPlan: undefined };
  if (k && prev.deed2 === k) return { ...prev, deed2: undefined };
  if (!k) return { ...prev, deed: undefined, deed2: undefined, deedPlan: undefined };
  if (!deedStatus(prev, k).ok) return prev;
  const plan = k === 'explore' ? { party: defaultParty(prev).map((c) => c.id), food: false, arms: false, gifts: false } : undefined;
  if (!prev.deed || deedRoom(prev) < 2) return { ...prev, deed: k, deed2: undefined, deedPlan: plan };
  if (k === 'explore') return { ...prev, deed: k, deed2: prev.deed, deedPlan: plan };
  return { ...prev, deed2: k };
}
function doDeed(s: GameState, k: DeedKind, lines: string[], plan?: GameState['deedPlan']) {
  const name = k === 'work' ? WORKS[s.era].name : DEED_NAMES[k][s.era];
  const c = deedCost(s, k);
  if (c.stat) addStat(s, c.stat, -c.n, `Дело: ${name}`);
  s.flags.explored_last = k === 'explore';
  const mul = 1 + s.era * 0.35;
  if (k === 'build') {
    s.house = { ...(s.house ?? {}), [s.era]: houseLevel(s) + 1 };
    addStat(s, 'unity', 3);
    const text = `Дом стал крепче (уровень ${houseLevel(s)} из 3): пропитание дешевле на ${8 * houseLevel(s)}%.`;
    lines.push(`${name}: ${text}`);
    s.lastDeed = { kind: k, name, text, ok: true, ids: [], year: s.year };
    return;
  }
  if (k === 'work') {
    const n = workDone(s) + 1, w = WORKS[s.era]; s.works = { ...(s.works ?? {}), [s.era]: n };
    const whole = n >= WORK_STEPS, text = whole ? w.done : w.steps[n - 1][1];
    addStat(s, 'honor', part(s, whole ? 14 : 5)); if (whole) addStat(s, 'unity', 8);
    lines.push(`${w.name}, шаг ${n} из ${WORK_STEPS}: ${text}`); if (whole) log(s, `Великое дело завершено: «${w.name}». ${w.done}`, 'era');
    s.queue.push({ kind: 'event', eventId: `work_${s.era}_${n}` });
    s.lastDeed = { kind: k, name, text, ok: true, ids: [], year: s.year };
    return;
  }
  if (k === 'teach') {
    const p = pupil(s)!;
    const options = (['curious', 'skilled', 'wise', 'kind', 'brave', 'strong'] as TraitId[]).filter((t) => !p.traits.includes(t));
    let text: string;
    if (options.length && p.traits.length < 3) {
      const t = pick(s, options); p.traits.push(t);
      text = `${p.name}: новая черта — «${TRAITS[t].name}».`;
    } else { addStat(s, 'knowledge', 4); text = `${p.name} учится легко: +4 знания.`; }
    p.loyalty = clamp(p.loyalty + 15, -100, 100);
    addStat(s, 'unity', 2);
    lines.push(`${name}: ${text}`);
    s.lastDeed = { kind: k, name, text, ok: true, ids: [p.id], year: s.year };
    return;
  }
  // explore: a journey with an uncertain end — a new land, a new weather and five new finds every time
  const party = explorers(s, plan);
  if (!party.length) return; // whoever was fit to go has grown too old over the decade
  const names = party.map((x) => x.name).join(', ').replace(/, ([^,]*)$/, ' и $1');
  const bought = plannedSupplies(s, plan);
  for (const k of bought) addStat(s, 'wealth', -supplyCost(s, k), `Припасы: ${SUPPLY[k].name.toLowerCase()}`);
  const sup = { food: bought.includes('food'), arms: bought.includes('arms'), gifts: bought.includes('gifts') };
  if (party.some((x) => x.id === s.headId)) {
    const stay = living(s).filter((x) => !party.includes(x) && ageOf(s, x) >= 16 && !x.trial).sort((x, y) => ageOf(s, y) - ageOf(s, x))[0];
    addStat(s, 'unity', -5);
    lines.push(`Глава в пути. За старшего ${stay ? stay.name : 'кто-то из родни'}: единство −5.`);
  }
  s.visit = { ...newVisit(s, party, sup), sign: s.sign }; s.trips = (s.trips ?? 0) + 1;
  const text = `${names}: ${LANDS[s.era][s.visit.land].name}.`;
  lines.push(`${name}: ${text}`);
  s.lastDeed = { kind: k, name, text, ok: true, ids: party.map((x) => x.id), year: s.year };
}

// ───────── Journeys ─────────
export { LANDS, FINDS, WEATHER };
type Visit = NonNullable<GameState['visit']>;
export const findOf = (v: Visit, id: string): Find | undefined => FIND.get(`${v.era}:${id}`);
/** How many finds the party can manage, and why: the traits of those who went decide. */
export function strengthOf(party: Character[], weather: Weather, sup?: { food: boolean }): { n: number; why: string } {
  const has = (t: TraitId) => party.find((c) => c.traits.includes(t));
  let n = 2; const why: string[] = [];
  const c = has('curious'), r = has('restless'), st = has('strong'), fr = has('frail');
  const f = (x: Character, m: string, w: string) => (x.sex === 'm' ? m : w);
  if (c) { n++; why.push(`${c.name} ${f(c, 'любознателен', 'любознательна')}: +1`); }
  else if (r) { n++; why.push(`${r.name} всю жизнь ${f(r, 'мечтал', 'мечтала')} о дороге: +1`); }
  else if (st) { n++; why.push(`${st.name} ${f(st, 'силён', 'сильна')}: +1`); }
  if (fr) { n--; why.push(`${fr.name} ${f(fr, 'слаб', 'слаба')} здоровьем: −1`); }
  if (party.length === 1) { n--; why.push('в одиночку тяжело: −1'); }
  if (WEATHER[weather].steps) { n += WEATHER[weather].steps; why.push(`${WEATHER[weather].name.toLowerCase()}: ${WEATHER[weather].steps > 0 ? '+1' : '−1'}`); }
  if (sup?.food && n < 3) { n++; why.push('еда с собой: +1'); }
  return { n: clamp(n, 1, 3), why: why.join(' · ') };
}
function newVisit(s: GameState, party: Character[], sup: { food: boolean; arms: boolean; gifts: boolean }): Visit {
  const lands = LANDS[s.era];
  const lastLand = s.lastLand;
  let land = Math.floor(rand(s) * lands.length);
  if (lastLand !== undefined && lastLand === land) land = (land + 1) % lands.length;
  s.lastLand = land;
  const w = rand(s);
  const weather: Weather = w < 0.5 ? 'clear' : w < 0.67 ? 'fog' : w < 0.83 ? 'storm' : 'fair';
  // finds not seen yet come first; the rest fill in when the era's dozen runs out
  const seen = s.placesSeen?.[s.era] ?? [];
  const order = FINDS[s.era].filter((f) => !f.live || !s.flags.nolive).map((f) => ({ id: f.id, live: !!f.live, k: rand(s) + (seen.includes(f.id) ? 1 : 0) })).sort((a, b) => a.k - b.k);
  // one or two moving finds in every land, the rest from the ordinary ones
  const moving = order.filter((x) => x.live).slice(0, rand(s) < 0.5 ? 1 : 2);
  const all = [...moving, ...order.filter((x) => !x.live).slice(0, 5 - moving.length)].sort((a, b) => a.k * 7 % 1 - b.k * 7 % 1).map((x) => x.id);
  s.placesSeen = { ...(s.placesSeen ?? {}), [s.era]: [...seen, ...all].slice(-12) };
  const { n, why } = strengthOf(party, weather, sup);
  // where a river runs through the land, two of the finds lie behind it, and they are the better ones
  const ford = lands[land].way === 'river' && all.length === 5 ? { far: [all[1], all[3]], done: false } : undefined;
  return { ford, era: s.era, land, weather, finds: all, done: [], party: party.map((x) => x.id), lead: party[0].id, supplies: sup, picks: n, max: n, why, pushed: false, seed: Math.floor(rand(s) * 1e6), log: [] };
}
/** The find lies on the other bank and the river is not crossed yet. */
export const beyond = (v: Visit, id: string) => !!v.ford && !v.ford.done && v.ford.far.includes(id);
export type FordWay = 'wade' | 'raft' | 'bridge';
export const FORD_BONUS = 1.5;
/** Three ways over the water: free but dangerous, paid, or slow. */
export function fordWays(s: GameState): { id: FordWay; label: string; desc: string; p: number; cost: number; strength: number; ok: boolean; why?: string }[] {
  const v = s.visit!; const t = FORD[voiceOf(v.era)]; const c = s.characters[v.lead];
  const p = clamp(0.38 * diff(s).risk * WEATHER[v.weather].risk * modOf(s, 'risk', v.sign) * (c?.traits.includes('strong') || c?.traits.includes('hardy') ? 0.6 : 1) * (c?.traits.includes('frail') ? 1.4 : 1) * (v.weather === 'storm' ? 1.3 : 1), 0.08, 0.85);
  const cost = Math.max(2, Math.round(6 * GAIN_BY_ERA[v.era] * flowOf(s)));
  return [
    { id: 'wade', label: t.wade[0], desc: 'Даром, но река может ранить и отнять силу', p, cost: 0, strength: 0, ok: true },
    { id: 'raft', label: t.raft[0], desc: 'Надёжно, но стоит достатка', p: 0, cost, strength: 0, ok: s.stats.wealth >= cost, why: `Нужно ${cost} достатка` },
    { id: 'bridge', label: t.bridge[0], desc: 'Надёжно, но уйдёт одна сила', p: 0, cost: 0, strength: 1, ok: v.picks >= 2, why: 'Нужны две силы' },
  ];
}
export function crossFord(prev: GameState, way: FordWay): GameState {
  const v0 = prev.visit; if (!v0?.ford || v0.ford.done || v0.picks <= 0) return prev; const w = fordWays(prev).find((x) => x.id === way)!; if (!w.ok) return prev;
  const s = structuredClone(prev), v = s.visit!; const who = s.characters[v.lead]; if (!who || who.status !== 'alive') return prev; const t = FORD[voiceOf(v.era)]; const before = { ...s.stats };
  let ok = true, text = t[way][1], hurt: string | undefined;
  if (w.cost) addStat(s, 'wealth', -w.cost, 'Поход: переправа'); v.picks -= w.strength;
  if (way === 'wade' && rand(s) < w.p) { ok = false; text = t.wade[2]; hurt = who.id; v.picks -= 1; if (!who.traits.includes('frail') && rand(s) < 0.6) { addTrait(who, 'frail'); text += ` ${who.name} ${who.sex === 'm' ? 'ранен' : 'ранена'}.`; } addStat(s, 'wealth', part(s, -4), 'Поход: унесла река'); }
  v.ford!.done = ok; if (ok) v.ford!.way = way; v.bet = undefined; if (v.picks <= 0) v.pushed = true;
  const d: Partial<Record<StatKey, number>> = {}; for (const k of ['wealth', 'knowledge', 'honor', 'unity'] as StatKey[]) if (s.stats[k] !== before[k]) d[k] = s.stats[k] - before[k];
  v.log.push({ spot: 'Река', label: w.label, text, ok, who: who.id, hurt, d, act: way === 'wade' ? 'sneak' : way === 'raft' ? 'work' : 'look' });
  log(s, `Переправа: ${text}`, 'event'); return s;
}
export function spotOpen(s: GameState, id: string) { const v = s.visit; return !!v && v.finds.includes(id) && !v.done.includes(id) && !beyond(v, id) && v.picks > 0 && v.party.some((x) => s.characters[x]?.status === 'alive'); }
export function setLead(prev: GameState, id: string): GameState {
  if (!prev.visit || !prev.visit.party.includes(id) || prev.characters[id]?.status !== 'alive' || prev.visit.lead === id) return prev;
  return { ...prev, visit: { ...prev.visit, lead: id } };
}
const GAIN_BY_ERA = [1, 1.3, 1.7, 2.1, 2.7, 3.4, 4.2];
const PLUS: Partial<Record<TraitId, StatKey>> = { skilled: 'wealth', wise: 'knowledge', curious: 'knowledge', kind: 'honor', strong: 'wealth' };
/** What a choice will really bring to this family, with this person sent and these supplies. */
export function findOdds(s: GameState, ch: FindChoice, leadId = s.visit?.lead, far = false): { eff: Partial<Record<StatKey, number>>; raw: Partial<Record<StatKey, number>>; cost: Partial<Record<StatKey, number>>; p: number; helps: string[] } {
  const v = s.visit!; const c = s.characters[leadId ?? ''];
  const k = GAIN_BY_ERA[v.era]; const helps: string[] = [];
  const scale = (o: Partial<Record<StatKey, number>> | undefined, cost = false, raw = false) => Object.fromEntries((Object.entries(o ?? {}) as [StatKey, number][]).map(([st, n]) => {
    let x = n * (st === 'unity' ? 1 : flowOf(s)) * (st === 'wealth' ? k : st === 'knowledge' ? (cost ? k : k * 0.65) : st === 'honor' ? 1 + v.era * 0.12 : 1);
    if (!cost && n > 0) {
      x *= modOf(s, 'loot', v.sign) * (far ? FORD_BONUS : 1);
      const t = c?.traits.find((q) => PLUS[q] === st);
      if (t) { x *= 1.3; helps.push(`${TRAITS[t].name}: больше`); }
      if (st === 'honor' && v.supplies?.gifts) { x *= 1.5; helps.push('Подарки: славы больше'); }
    }
    // the card promises exactly what will be received
    return [st, cost || raw ? Math.round(x) : Math.round(damp(s, st, Math.round(x)))];
  })) as Partial<Record<StatKey, number>>;
  let p = 0;
  if (ch.risk) {
    p = ch.risk.p * ERA_DANGER[v.era] * diff(s).risk * WEATHER[v.weather].risk * modOf(s, 'risk', v.sign) * (1 + 0.08 * v.done.length);
    const n = v.party.filter((x) => s.characters[x]?.status === 'alive').length;
    p *= n === 1 ? 1.25 : n >= 3 ? 0.8 : 1;
    const h = ch.risk.harm; if (h === 'death') p *= pace(s).deadly;
    if (h === 'wound' && v.supplies?.food) { p *= 0.6; helps.push('Еда: раны реже'); }
    if ((h === 'death' || h === 'wound') && v.supplies?.arms) { p *= 0.6; helps.push('Оружие: риск ниже'); }
    if ((h === 'death' || h === 'wound') && c?.traits.includes('brave')) { p *= 0.7; helps.push(`${TRAITS.brave.name}: риск ниже`); }
    if ((h === 'death' || h === 'wound') && c?.traits.includes('frail')) { p *= 1.35; helps.push(`${TRAITS.frail.name}: риск выше`); }
    if ((h === 'loss' || h === 'shame') && c?.traits.includes('wise')) { p *= 0.7; helps.push(`${TRAITS.wise.name}: риск ниже`); }
    p = clamp(p, 0.04, 0.9);
  }
  return { eff: scale(ch.eff), raw: scale(ch.eff, false, true), cost: scale(ch.cost, true), p, helps: [...new Set(helps)] };
}
/** The chosen person walks up to a find and does one of its three things. */
export function visitSpot(prev: GameState, findId: string, i: number): GameState {
  if (!spotOpen(prev, findId)) return prev;
  const f = findOf(prev.visit!, findId); const ch = f?.choices[i]; if (!f || !ch) return prev;
  const s = structuredClone(prev);
  const v = s.visit!;
  const alive = v.party.map((id) => s.characters[id]).filter((c) => c?.status === 'alive');
  const who = alive.find((c) => c.id === v.lead) ?? alive[0]; if (!who) return prev;
  v.lead = who.id;
  const odds = findOdds(s, ch, undefined, !!v.ford?.far.includes(findId));
  for (const [k, n] of Object.entries(odds.cost) as [StatKey, number][]) if (s.stats[k] < n) return prev;
  if (ch.stake && s.stats.wealth < part(s, 10)) return prev;
  const src = `Поход: ${f.name}`;
  const before = { ...s.stats };
  for (const [k, n] of Object.entries(odds.cost) as [StatKey, number][]) addStat(s, k, -n, src);
  let text = ch.result; let hurt: string | undefined; let died = false;
  const hit = !!ch.risk && rand(s) < odds.p;
  const m = who.sex === 'm';
  if (hit && ch.risk) {
    text = ch.risk.result;
    const h = ch.risk.harm;
    if (ch.stake) { addStat(s, 'wealth', -s.stats.wealth, `${src}: всё сгорело`); text += ' Весь достаток сгорел.'; }
    else if (h === 'loss') { const n = Math.min(s.stats.wealth, Math.max(3, Math.round((6 + s.stats.wealth * 0.12) * (1 + v.era * 0.2) * flowOf(s)))); addStat(s, 'wealth', -n, src); }
    if (h === 'shame') { addStat(s, 'honor', -Math.min(s.stats.honor, 5 + v.era)); addStat(s, 'unity', -3); }
    if (h === 'wound') { hurt = who.id; if (who.traits.includes('frail') && rand(s) < 0.35) died = true; else { if (!who.traits.includes('frail')) who.traits.push('frail'); text += ` ${who.name} ${m ? 'ранен' : 'ранена'}.`; if (!who.nick && rand(s) < 0.5) text += byname(who, 'scar', s.year); } }
    if (h === 'death') died = true;
    if (died) { hurt = who.id; text += ` ${who.name} не ${m ? 'вернётся' : 'вернётся'} домой.`; v.party = v.party.filter((id) => id !== who.id); killCharacter(s, who, `погиб${m ? '' : 'ла'} в пути: ${f.name.toLowerCase()}`); }
  } else {
    if (ch.stake) { const n = Math.round(s.stats.wealth * (ch.stake - 1)); s.stats.wealth += n; (s.ledger ??= []).push({ src: `${src}: ставка сыграла`, v: n }); }
    // chance has its say even where nothing threatens: a windfall, a poor catch, something unplanned on the way back
    const r = rand(s), top = ch.risk ? 0.15 : 0.1, low = ch.risk ? 0.05 : 0.17; const luck = ch.stake || !ch.eff ? 1 : r < top ? 2.5 : r > 1 - low ? 0.4 : 1;
    for (const [k, n] of Object.entries(odds.raw) as [StatKey, number][]) addStat(s, k, n > 0 ? Math.max(1, Math.round(n * luck)) : n, src);
    if (luck > 1) text += ` ${JACKPOT[v.era]}`; else if (luck < 1) text += ` ${MEAGRE[v.era]}`;
    else if (rand(s) < 0.24) { const [line, eff] = pick(s, TWIST[v.era]); text += ` ${line}`; for (const [k, n] of Object.entries(eff) as [StatKey, number][]) addStat(s, k, part(s, k === 'wealth' || k === 'knowledge' ? n * GAIN_BY_ERA[v.era] : n), src); }
    if (!who.nick && ch.risk && ch.risk.p >= 0.35 && ch.act) text += byname(who, ch.act, s.year);
    if (ch.relic) {
      const free = unownedRelics(s);
      if (free.length) { const rid = pick(s, free); s.heirlooms.push({ id: rid, year: s.year, era: s.era, by: who.name }); text += ` На полку рода: «${HEIRLOOMS[rid].name}».`; }
      else { const n = part(s, 10 * GAIN_BY_ERA[v.era]); addStat(s, 'wealth', n, src); text += ` Продали за ${n} достатка.`; }
    }
    if (ch.echo) (s.echoes ??= []).push({ due: s.turn + 2 + Math.floor(rand(s) * 3), year: s.year, who: who.name, title: f.name, label: ch.label, text: ch.echo.text, eff: Object.fromEntries((Object.entries(ch.echo.eff) as [StatKey, number][]).map(([k, n]) => [k, Math.round(n * (k === 'wealth' || k === 'knowledge' ? GAIN_BY_ERA[v.era] : 1))])) });
  }
  v.picks -= 1; if (v.picks <= 0) v.pushed = true; // every place costs a strength, and there is nothing after the last one
  v.done.push(findId);
  if (!v.party.some((id) => s.characters[id]?.status === 'alive')) { v.picks = 0; v.pushed = true; text += ' Больше некому идти дальше.'; }
  else if (died) v.lead = v.party[0];
  const d: Partial<Record<StatKey, number>> = {};
  for (const k of ['wealth', 'knowledge', 'honor', 'unity'] as StatKey[]) if (s.stats[k] !== before[k]) d[k] = s.stats[k] - before[k];
  const won = Object.fromEntries((Object.entries(d) as [StatKey, number][]).filter(([k, n]) => k !== 'unity' && n > 0));
  v.bet = !hit && !ch.stake && Object.values(won).reduce((a, n) => a + n, 0) >= 4 ? { n: 0, gain: won, who: who.id } : undefined;
  v.log.push({ spot: f.name, label: ch.label, text, ok: !hit, who: who.id, hurt, died, d, act: ch.act });
  s.decisions = [...(s.decisions ?? []), { year: s.year, era: s.era, title: `${LANDS[v.era][v.land].name}: ${f.name}`, label: ch.label, d, lost: died ? 1 : undefined }].slice(-60);
  log(s, `${LANDS[v.era][v.land].name}, ${f.name.toLowerCase()}: ${text}`, 'event');
  return s;
}
function byname(c: Character, act: keyof typeof NICK, y: number) { c.nick = NICK[act][c.sex === 'm' ? 0 : 1]; c.notes.push({ year: y, text: `Получил${c.sex === 'm' ? '' : 'а'} прозвище «${c.nick}».` }); return ` Теперь зовут так: ${c.name} ${c.nick}.`; }
/** The chance to double what was just found; it falls with every try. */
export function dareOdds(s: GameState): number { const b = s.visit?.bet; if (!b) return 0; const c = s.characters[b.who]; return clamp([0.58, 0.5, 0.42][b.n] + (c?.traits.includes('brave') ? 0.07 : 0) + (c?.traits.includes('cunning') ? 0.05 : 0), 0, 0.8); }
/** Double or nothing on the fresh find. */
export function dare(prev: GameState): GameState {
  if (!prev.visit?.bet || !prev.visit.log.length) return prev;
  const p = dareOdds(prev); const s = structuredClone(prev); const v = s.visit!, b = v.bet!, last = v.log[v.log.length - 1]; const who = s.characters[b.who];
  const win = rand(s) < p; const sign = win ? 1 : -1;
  for (const [k, n] of Object.entries(b.gain) as [StatKey, number][]) { const was = s.stats[k]; s.stats[k] = Math.max(0, was + sign * n); const x = s.stats[k] - was; last.d[k] = (last.d[k] ?? 0) + x; if (k === 'wealth' && x) (s.ledger ??= []).push({ src: `Поход: ${win ? 'удвоили' : 'проиграли'}`, v: x }); }
  last.text = DARE[v.era][win ? 1 : 2]; last.ok = win;
  if (win) v.bet = b.n < 2 ? { ...b, n: b.n + 1, gain: Object.fromEntries((Object.entries(b.gain) as [StatKey, number][]).map(([k, n]) => [k, n * 2])) } : undefined;
  else { v.bet = undefined; if (who.status === 'alive' && !who.traits.includes('frail') && rand(s) < 0.25) { who.traits.push('frail'); last.hurt = who.id; last.text += ` ${who.name} ${who.sex === 'm' ? 'ранен' : 'ранена'}.`; } }
  return s;
}
/** The three ways lie in a new order every time, so none of the places in the row means anything. */
export function choiceOrder(v: Visit, findId: string): number[] { let h = v.seed; for (const c of findId) h = Math.imul(h ^ c.charCodeAt(0), 16777619) >>> 0; return [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]][(h >>> 7) % 6]; }
export function nameIdeas(s: GameState, sex: 'm' | 'f'): string[] { const used = new Set(Object.values(s.characters).map((c) => c.name)); return NAMES[s.era][sex].filter((n) => !used.has(n)); }
/** The player's own name for a person; things signed by them follow. */
export function rename(prev: GameState, id: string, name: string): GameState {
  const to = name.trim().replace(/\s+/g, ' ').slice(0, 14); const c = prev.characters[id]; if (!c || !to || to === c.name) return prev;
  const s = structuredClone(prev); const was = c.name; s.characters[id].name = to;
  for (const x of [...s.heirlooms, ...(s.inventions ?? [])]) if (x.by === was) x.by = to;
  for (const e of s.echoes ?? []) if (e.who === was) e.who = to;
  return s;
}
export function endVisit(prev: GameState): GameState {
  if (!prev.visit) return prev;
  const s = structuredClone(prev);
  const v = s.visit!;
  if (s.lastDeed) s.lastDeed = { ...s.lastDeed, text: v.log.length ? v.log.map((x) => `${x.spot}: ${x.text}`).join(' ') : `${s.lastDeed.text} Вернулись, ничего не тронув.` };
  s.visit = undefined;
  return s;
}
// What people still say years later about a decision that helped or hurt, by what it touched most.
const ECHO: Record<StatKey, { up: [string, Partial<Record<StatKey, number>>][]; down: [string, Partial<Record<StatKey, number>>][] }> = {
  wealth: { up: [['Нажитое тогда не лежало без дела и выросло.', { wealth: 9 }], ['О тогдашней удаче узнали завистники. Часть унесли.', { wealth: -7 }], ['Соседи пришли просить в долг: помнят, что род тогда разбогател.', { honor: 5, wealth: -3 }]], down: [['Тогдашняя трата научила беречь. Запас сделали вовремя.', { wealth: 8, knowledge: 3 }], ['Дыру в запасах так и не залатали.', { wealth: -6 }], ['Те, кому тогда помогли, вернули сторицей.', { wealth: 11 }]] },
  knowledge: { up: [['Записи того года пригодились: решение нашлось за вечер.', { knowledge: 8 }], ['Ученик того времени вырос и вернулся с новостями.', { knowledge: 6, honor: 3 }]], down: [['Забытое тогда пришлось открывать заново.', { knowledge: -5 }]] },
  honor: { up: [['Об этом до сих пор рассказывают. Род зовут за почётный стол.', { honor: 6 }], ['Старая слава привела к дому гостей с дарами.', { wealth: 9 }], ['Старая слава разбудила старую зависть.', { honor: -5 }]], down: [['Обида соседей не остыла: в трудный час не пришёл никто.', { unity: -4 }], ['Прошлый позор смыли делом. Люди это заметили.', { honor: 7 }]] },
  unity: { up: [['То решение до сих пор держит семью вместе.', { unity: 6 }], ['Дети того года выросли дружными.', { unity: 5, honor: 2 }]], down: [['Старая ссора вспыхнула снова, за тем же столом.', { unity: -6 }], ['О той ссоре наконец поговорили. Обнялись.', { unity: 8 }]] },
};
function eventEcho(s: GameState, title: string, label: string, d: Partial<Record<StatKey, number>>, who: string) {
  const top = (Object.entries(d) as [StatKey, number][]).sort((a, b) => Math.abs(b[1]) - Math.abs(a[1]))[0];
  if (!top || Math.abs(top[1]) < 3 || (s.echoes ?? []).length > 6) return;
  const [text, eff] = pick(s, ECHO[top[0]][top[1] > 0 ? 'up' : 'down']);
  const u = unlockedStats(s);
  if ((Object.keys(eff) as StatKey[]).some((k) => !u[k])) return;
  (s.echoes ??= []).push({ due: s.turn + 2 + Math.floor(rand(s) * 4), year: s.year, who, title, label, text, eff: Object.fromEntries((Object.entries(eff) as [StatKey, number][]).map(([k, n]) => [k, k === 'wealth' || k === 'knowledge' ? Math.round(n * (1 + s.era * 0.3)) : n])) });
}
/** Old decisions come back: "remember, in the year 120…". One echo a decade at most. */
function echoes(s: GameState, lines: string[]) {
  const i = (s.echoes ?? []).findIndex((e) => e.due <= s.turn);
  if (i < 0) return;
  const [e] = s.echoes!.splice(i, 1);
  for (const k of Object.keys(e.eff) as StatKey[]) e.eff[k] = part(s, e.eff[k]!);
  for (const [k, n] of Object.entries(e.eff) as [StatKey, number][]) addStat(s, k, n, `Помнишь ${e.year} год?`);
  const text = `Помнишь ${e.year} год? ${e.who}: «${e.label}» (${e.title.toLowerCase()}). ${e.text}`;
  lines.push(text); log(s, text, 'event');
  s.lastEcho = { ...e, text: e.text, turn: s.turn };
}

/** After a nuclear fall the family remembers the old world: the climb back is quick. */
export function minTurnsFor(s: GameState) { return (s.collapses ?? 0) > 0 ? 2 : pace(s).min; }

// ───────── For trying the game out: many years in one press ─────────
/** How many turns a long press lives, and how many years that is. */
export const leapYears = (s: GameState, years: number) => Math.max(1, Math.round(years / stepOf(s))) * stepOf(s);
/** Settles what stands on the table in the calmest way. */
function settleTop(s: GameState): GameState {
  const q = s.queue[0];
  if (q.kind === 'marriage') return resolveMarriage(s, 0);
  if (q.kind === 'succession') { const h = successionCandidates(s)[0]; return h ? resolveSuccession(s, h.id, 'equal') : s; }
  if (q.kind !== 'event') return s;
  const d = EVENT_MAP[q.eventId], can = d.choices.map((c, i) => ({ c, i })).filter((x) => choiceAvailable(s, x.c, relaxed(s, d)).ok);
  const calm = can.find((x) => !x.c.risk && !x.c.effects.some((e) => e.t === 'death')) ?? can.sort((a, b) => riskP(s, a.c) - riskP(s, b.c))[0];
  return calm ? resolveEvent(s, calm.i) : s;
}
/** Test mode: lives many turns at once, feeds the family and moves its work on; the last turn's stories, a new age and the ending are left to the player. */
export function leap(prev: GameState, focus: FocusKind | undefined, years: number): GameState {
  const turns = Math.round(leapYears(prev, years) / stepOf(prev)); let s = prev;
  for (let i = 0; i < turns; i++) {
    for (let k = 0; k < 30 && s.queue.length; k++) { let n = settleTop(s); for (let q = 1; q < 12 && n.phase !== 'play'; q++) n = settleTop({ ...s, rng: s.rng + q * 7919 }); if (n === s) return s; if (n.phase !== 'play') { s = { ...s, queue: s.queue.slice(1) }; continue; } s = n; }
    if (s.phase !== 'play' || (i && s.eraReady)) return s;
    s = structuredClone(s); const u = unlockedStats(s), st = s.stats; if (u.wealth) st.wealth = Math.max(st.wealth, 60 + s.era * 22); st.unity = Math.max(st.unity, 60); if (u.honor) st.honor = Math.max(st.honor, 30);
    const d = INVENTIONS.filter((x) => x.era === s.era && !x.branch && x.id !== 'ai' && !hasInv(s, x.id)).sort((a, b) => Number(!!a.key) - Number(!!b.key)).find((x) => !x.needs?.some((n) => !hasInv(s, n)));
    if (d && u.knowledge) { const q = inventionStatus(s, d); st.knowledge = Math.min(100, st.knowledge + Math.ceil(q.full / 2)); st.wealth = Math.max(st.wealth, q.wealth + 30); const n = invent(s, d.id); if (n !== s) s = n; }
    if (!s.deed && deedStatus(s, 'work').ok) s = chooseDeed(s, 'work');
    // a test must not end because the line died out: another throw of fate is tried
    let n = advanceTurn(s, focus); for (let k = 1; k < 12 && n.phase !== 'play'; k++) n = advanceTurn({ ...s, rng: s.rng + k * 7919 }, focus); if (n === s) return s; s = n;
  }
  return s;
}
