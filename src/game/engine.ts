import type {
  Candidate, Character, Choice, Effect, FocusKind, GameEventDef, GameState, HeirloomId,
  Look, Pending, Sex, Stage, StatKey, TraitId, TraditionId,
} from './types';
import {
  ALL_TRAITS, ERAS, ERA_GOALS, FAMILY_NAMES, FIRST_DISCOVERY, familyTitleFor, surnameOf, FINALE_AFTER, FINAL_ERA, FOCUS_STAT, GOOD_TRAITS, HEIRLOOMS,
  MAX_TRADITIONS, MAX_TURNS_IN_ERA, MIN_TURNS_IN_ERA, NAMES, STAT_NAMES, TRADITIONS, TRAITS, YEARS_PER_TURN,
} from './data/core';
import { EVENTS, EVENT_MAP } from './data/events';
import { needsMet } from './needs';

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
export const familyTitle = (s: GameState) => familyTitleFor(s.familyName, s.era);
/** Name with surname once surnames exist (industrial era onwards). */
export const fullName = (s: GameState, c: Character) => (s.era >= 4 && (c.blood || c.spouseId) ? `${c.name} ${surnameOf(s.familyName, c.sex)}` : c.name);

export function fillText(s: GameState, text: string, actorId?: string, heirloom?: HeirloomId): string {
  const a = actorId ? s.characters[actorId] : undefined;
  const h = head(s);
  return text
    .replace(/\{a:([^|}]*)\|([^}]*)\}/g, (_m, m, f) => (a?.sex === 'f' ? f : m))
    .replace(/\{h:([^|}]*)\|([^}]*)\}/g, (_m, m, f) => (h?.sex === 'f' ? f : m))
    .replace(/\{actor\}/g, a?.name ?? 'Кто-то')
    .replace(/\{head\}/g, h?.name ?? '')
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
  const free = list.filter((n) => !used.has(n));
  const name = free.length ? pick(s, free) : pick(s, list) + ' ' + ['II', 'III', 'IV', 'V'][randInt(s, 0, 3)];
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
export function focusGain(s: GameState, focus: FocusKind): { stat: StatKey; amount: number; helpers: string[] } {
  const stat = FOCUS_STAT[focus];
  const adults = living(s).filter((c) => { const a = ageOf(s, c); return a >= 14; });
  const helpers: string[] = [];
  let bonus = 0;
  for (const c of adults) {
    const n = c.traits.filter((t) => TRAITS[t].focus === focus).length;
    if (n) { bonus += 2 * n; helpers.push(c.name); }
  }
  const base = stat === 'knowledge' ? 6 : 7;
  const workers = Math.min(adults.length, 6);
  const amount = Math.round((base + Math.min(bonus, 10) + (stat === 'wealth' ? Math.round(workers * 1.0) : 0)) * diff(s).gain);
  return { stat, amount, helpers };
}

const DIFF = {
  easy: { death: 0.7, upkeep: 0.8, gain: 1.2, risk: 0.6, crisis: 0.6, birth: 1.15, spread: 0.4, mercy: true },
  normal: { death: 1, upkeep: 1, gain: 1, risk: 1, crisis: 1, birth: 1, spread: 0.7, mercy: true },
  hard: { death: 1.2, upkeep: 1.3, gain: 0.9, risk: 1.25, crisis: 1.4, birth: 0.9, spread: 0.2, mercy: false },
} as const;
export const diff = (s: GameState) => DIFF[s.difficulty ?? 'normal'];

export function upkeep(s: GameState) {
  const n = living(s).length;
  return Math.round(n * 1.2 * diff(s).upkeep);
}

export function canAdvance(s: GameState) { return s.phase === 'play' && s.queue.length === 0; }

function deathChance(s: GameState, c: Character): number {
  const a = ageOf(s, c);
  let p: number;
  if (a < 5) p = 0.04; else if (a < 35) p = 0.015; else if (a < 45) p = 0.04; else if (a < 55) p = 0.09;
  else if (a < 62) p = 0.18; else if (a < 70) p = 0.32; else if (a < 78) p = 0.5; else p = 0.7;
  p *= ERAS[s.era].mortality;
  if (c.id === s.headId && s.turn * YEARS_PER_TURN <= 30) p = 0; // the founder gets twenty years to start a family
  if (a >= 85) p = 1;
  if (a >= 58 && s.era >= 5 && a < 85) p *= 0.8; // medicine
  for (const t of c.traits) p *= TRAITS[t].mortality ?? 1;
  if (s.stats.wealth < 10) p *= 1.7;
  p *= diff(s).death;
  if (s.boons?.healer) p *= 0.5;
  if (diff(s).mercy && c.blood && livingBlood(s).length <= 2 && a < 60) p *= 0.5; // fate spares the last of the line, a little
  p = clamp(p, 0, 1);
  return 1 - (1 - p) ** (YEARS_PER_TURN / 6); // odds were tuned per 5 years; slightly gentler per year
}

const DEATH_CAUSES = ['ушёл к предкам во сне', 'умер от лихорадки', 'умер от старых ран', 'тихо угас на рассвете'];
const DEATH_CAUSES_F = ['ушла к предкам во сне', 'умерла от лихорадки', 'умерла от старой болезни', 'тихо угасла на рассвете'];

export function killCharacter(s: GameState, c: Character, cause: string) {
  if (c.status !== 'alive') return;
  c.status = 'dead';
  c.deathYear = s.year;
  c.deathCause = cause;
  c.notes.push({ year: s.year, text: cause[0].toUpperCase() + cause.slice(1) + '.' });
  log(s, `${c.name} (${ageOf(s, c)}) — ${cause}.`, 'death');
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
  if (livingBlood(s).filter((x) => x.id !== c.id && ageOf(s, x) >= 0).length < 2) {
    c.notes.push({ year: s.year, text: 'Хотел' + (c.sex === 'm' ? '' : 'а') + ' уйти, но остал' + (c.sex === 'm' ? 'ся' : 'ась') + ': роду нужны руки.' });
    log(s, `${c.name} ${c.sex === 'm' ? 'остался' : 'осталась'} дома: род слишком мал, чтобы расходиться.`, 'info');
    return;
  }
  const group = [c];
  if (c.spouseId) { const sp = s.characters[c.spouseId]; if (sp?.status === 'alive' && sp.id !== s.headId) group.push(sp); }
  // young children leave with parents
  for (const k of living(s)) {
    if ((k.fatherId === c.id || k.motherId === c.id) && ageOf(s, k) < 16 && k.id !== s.headId) group.push(k);
  }
  for (const g of group) { g.status = 'left'; g.leftYear = s.year; }
  c.notes.push({ year: s.year, text: why });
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
    name: eraName(s, sex), sex, birthYear: s.year - randInt(s, 0, YEARS_PER_TURN - 2), generation: gen,
    fatherId: father?.id, motherId: mother.id, traits, blood, loyalty: 45, look: randomLook(s, sex, parents),
  });
  c.notes.push({ year: c.birthYear, text: 'Родил' + (sex === 'm' ? 'ся' : 'ась') + ` в эпоху «${ERAS[s.era].name}».` });
  const line = `У ${mother.name}${father ? ' и ' + father.name : ''} ${sex === 'm' ? 'родился сын' : 'родилась дочь'} — ${c.name}.`;
  lines.push(line);
  log(s, line, 'birth');
  return c;
}

function fertileCouples(s: GameState) {
  return living(s).filter((c) => c.sex === 'f' && c.spouseId && s.characters[c.spouseId]?.status === 'alive' && ageOf(s, c) >= 17 && ageOf(s, c) <= 44 && (c.blood || s.characters[c.spouseId!].blood));
}

function applyTraditions(s: GameState) {
  for (const t of s.traditions) for (const [k, v] of Object.entries(TRADITIONS[t].perTurn)) addStat(s, k as StatKey, v!);
}

export function addStat(s: GameState, k: StatKey, v: number) {
  s.stats[k] = k === 'knowledge' ? Math.max(0, s.stats[k] + v) : clamp(s.stats[k] + v, 0, 100);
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
  s.turn++; s.year += YEARS_PER_TURN; s.turnsInEra++; s.eraTurns[s.era]++;
  s.interactedThisTurn = false;
  s.bought = [];
  if (s.boons) s.boons.healer = false;
  s.lastResult = undefined;
  const lines: string[] = [];

  // 1. Work
  s.flags['did_' + s.focus] = true;
  const g = focusGain(s, s.focus);
  addStat(s, g.stat, g.amount);
  if (unlockedFocus(s).lore) addStat(s, 'knowledge', 2); // once the family records things, time itself teaches
  addStat(s, 'wealth', -upkeep(s));
  applyTraditions(s);
  if (s.focus === 'hearth') for (const c of living(s)) c.loyalty = clamp(c.loyalty + 6, -100, 100);
  lines.push(`${ERAS[s.era].focusNames[s.focus]}: +${g.amount} ${STAT_NAMES[g.stat].toLowerCase()}.`);

  // 2. Hardship
  if (s.stats.wealth <= 8) {
    addStat(s, 'unity', -8);
    addStat(s, 'honor', -3);
    lines.push('ГОЛОД: запасы иссякли. Болезни косят слабых, в доме раздор.');
  }
  // grudges come due: deeply offended relatives leave and take a share
  for (const c of living(s)) {
    if (c.id === s.headId || c.loyalty > -30 || ageOf(s, c) < 16 || livingBlood(s).length < 3) continue;
    if (rand(s) < 0.3) {
      addStat(s, 'wealth', -8);
      lines.push(`${c.name} не простил${c.sex === 'm' ? '' : 'а'} обиды и ушл${c.sex === 'm' ? 'ёл' : 'а'}, забрав часть запасов.`);
      makeLeave(s, c, 'Ушёл в обиде, забрав часть запасов.');
    }
  }

  // 3. Deaths
  for (const c of living(s)) {
    if (s.phase !== 'play') break;
    if (rand(s) < deathChance(s, c)) {
      const cause = c.sex === 'm' ? pick(s, DEATH_CAUSES) : pick(s, DEATH_CAUSES_F);
      lines.push(`${c.name} ${cause} (${ageOf(s, c)}).`);
      killCharacter(s, c, cause);
    }
  }
  if (s.phase !== 'play') { s.lastSummary = { year: s.year, lines }; return s; }

  // 4. Births
  const crowd = living(s).length;
  for (const m of fertileCouples(s)) {
    let p = 0.62 * (0.7 + s.stats.unity / 200) * diff(s).birth;
    if (livingBlood(s).length <= 3) p *= 1.4;
    if (livingBlood(s).length <= 1) p = Math.max(p, 0.85); // the founder's line must get its chance
    if (crowd >= 10) p *= 0.5;
    if (crowd >= 13) p = 0;
    // one roll per five years, so families grow as fast as before
    for (let k = 0; k < YEARS_PER_TURN / 5; k++) if (rand(s) < p * (k ? 0.8 : 1)) bornChild(s, m, s.characters[m.spouseId!], lines);
  }

  // 5. Branches leave naturally when house is crowded / low unity
  const others = living(s).filter((c) => c.blood && c.id !== s.headId && ageOf(s, c) >= 22 && ageOf(s, c) < 55);
  for (const c of others) {
    if (livingBlood(s).length <= 4) break;
    const crowded = living(s).length > 9;
    const grumpy = s.stats.unity < 25 && c.loyalty < 0;
    const restless = c.traits.includes('restless') ? 0.08 : 0;
    const p = (crowded && c.spouseId ? 0.22 : 0) + (grumpy ? 0.35 : 0) + restless;
    if (p > 0 && rand(s) < p) {
      lines.push(`${c.name} ${c.sex === 'm' ? 'ушёл' : 'ушла'} строить собственный дом.`);
      makeLeave(s, c, grumpy ? 'Ушёл из дома после раздоров.' : 'Основал собственный дом.');
    }
  }

  // 6. Era check / finale / events
  s.lastSummary = { year: s.year, lines };
  if (s.phase !== 'play') return s;
  if (s.era === FINAL_ERA && s.turnsInEra >= FINALE_AFTER) {
    s.queue.push({ kind: 'finale' });
    return s;
  }
  // stone-age story beats that open new activities
  if (s.era === 0 && !s.flags.lore && s.turn >= 2 && s.turn % 2 === 0) { s.queue.push({ kind: 'event', eventId: 'charcoal', actorId: pick(s, living(s)).id }); }
  else if (s.era === 0 && s.flags.lore && !s.flags.community && s.turn >= 4 && s.turn % 2 === 1) { s.queue.push({ kind: 'event', eventId: 'tribe' }); }
  const crisis = s.queue.length ? null : pickCrisis(s);
  if (crisis) s.queue.push(crisis);
  const ev = crisis && rand(s) < 0.5 ? null : pickEvent(s);
  if (ev) s.queue.push(ev);
  for (let k = 0; k < YEARS_PER_TURN / 5; k++) { const mar = pickMarriage(s); if (mar) s.queue.push(mar); }
  if (s.era < FINAL_ERA) {
    const enough = s.stats.knowledge >= ERAS[s.era].knowledgeToNext && s.turnsInEra >= MIN_TURNS_IN_ERA;
    if (enough || s.turnsInEra >= MAX_TURNS_IN_ERA) s.queue.push({ kind: 'era', from: s.era, to: s.era + 1 });
  }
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
    case 'spouse': return notHead.filter((c) => !c.blood);
    default: return [];
  }
}
const singles = (s: GameState) => living(s).filter((c) => c.blood && !(c.spouseId && s.characters[c.spouseId]?.status === 'alive') && ageOf(s, c) >= 16 && ageOf(s, c) <= 45);

function eventEligible(s: GameState, e: GameEventDef): boolean {
  if (e.eras && !e.eras.includes(s.era)) return false;
  if (e.once && s.seenEvents.includes(e.id)) return false;
  if (e.cond && !e.cond(s)) return false;
  if (e.needsHeirloom && s.heirlooms.length === 0) return false;
  if (e.actor && actorsFor(s, e.actor).length === 0) return false;
  if (!needsMet(s, e, (c) => ageOf(s, c))) return false;
  return true;
}

function pickCrisis(s: GameState): Pending | null {
  if (s.turn < 3) return null;
  const weak = (['wealth', 'honor', 'unity'] as StatKey[]).filter((k) => s.stats[k] < 22).length;
  const p = (0.24 + weak * 0.14 + Math.min(s.era, 4) * 0.02) * diff(s).crisis;
  if (rand(s) > p) return null;
  if (s.boons?.patron) { s.boons.patron = false; log(s, 'Беда прошла стороной: покровитель рода заступился за семью.', 'event'); return null; }
  const recent = s.seenEvents.slice(-6);
  const pool = EVENTS.filter((e) => e.crisis && eventEligible(s, e) && !recent.includes(e.id));
  if (!pool.length) return null;
  const weights = pool.map((e) => e.weight ?? 1);
  let r = rand(s) * weights.reduce((a, b) => a + b, 0);
  let chosen = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { chosen = pool[i]; break; } }
  s.seenEvents.push(chosen.id);
  const actor = chosen.actor ? pick(s, actorsFor(s, chosen.actor)) : undefined;
  const heirloom = chosen.needsHeirloom ? pick(s, s.heirlooms).id : undefined;
  return { kind: 'event', eventId: chosen.id, actorId: actor?.id, heirloom };
}

function pickEvent(s: GameState): Pending | null {
  const recent = s.seenEvents.slice(-4);
  const pool = EVENTS.filter((e) => !e.crisis && eventEligible(s, e) && !recent.includes(e.id));
  if (!pool.length) return null;
  // era-specific events are favoured
  const weights = pool.map((e) => (e.weight ?? 1) * (e.eras ? 3 : 1));
  let r = rand(s) * weights.reduce((a, b) => a + b, 0);
  let chosen = pool[0];
  for (let i = 0; i < pool.length; i++) { r -= weights[i]; if (r <= 0) { chosen = pool[i]; break; } }
  s.seenEvents.push(chosen.id);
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
  if (s.queue.filter((q) => q.kind === 'marriage').length >= YEARS_PER_TURN / 5) return null;
  const queued = new Set(s.queue.map((q) => q.kind === 'marriage' && q.actorId));
  const cand = singles(s).filter((c) => ageOf(s, c) >= 18 && !queued.has(c.id));
  if (!cand.length) return null;
  if (livingBlood(s).length >= 6 && s.turn % 2 === 1 && rand(s) < 0.5 && cand.every((c) => c.id !== s.headId)) return null;
  // head first if widowed & young, otherwise oldest single
  cand.sort((a, b) => (a.id === s.headId ? -1 : b.id === s.headId ? 1 : ageOf(s, b) - ageOf(s, a)));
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
  if (r?.stat && s.stats[r.stat[0]] < r.stat[1]) return { ok: false, why: `Нужно: ${STAT_NAMES[r.stat[0]]} ${r.stat[1]}+` };
  if (r?.flag && !s.flags[r.flag]) return { ok: false, why: 'Недоступно' };
  if (r?.elder && actorsFor(s, 'elder').length === 0) return { ok: false, why: 'Нужен старейшина' };
  if (r?.single && singles(s).length === 0) return { ok: false, why: 'Нет свободных женихов и невест' };
  if (ch.effects.some((e) => e.t === 'leave') && livingBlood(s).length < 3) return { ok: false, why: 'Род слишком мал, чтобы расходиться' };
  // auto-guard costly choices
  if (!crisis) for (const e of ch.effects) if (e.t === 'stat' && e.k === 'wealth' && e.v < -7 && s.stats.wealth < -e.v && !r?.stat) return { ok: false, why: `Нужно: Достаток ${-e.v}+` };
  return { ok: true };
}

/** Short consequence hints shown under each option. */
export function effectHints(ch: Choice): { text: string; good: boolean }[] {
  const out: { text: string; good: boolean }[] = [];
  const arrow = (v: number) => (Math.abs(v) >= 10 ? (v > 0 ? '▲▲' : '▼▼') : v > 0 ? '▲' : '▼');
  for (const e of ch.effects) {
    if (e.t === 'stat') out.push({ text: `${arrow(e.v)} ${STAT_NAMES[e.k]}`, good: e.v > 0 });
    else if (e.t === 'heirloom') out.push({ text: 'Реликвия', good: true });
    else if (e.t === 'tradition') out.push({ text: 'Традиция', good: true });
    else if (e.t === 'trait') out.push({ text: `Черта: ${TRAITS[e.id].name}`, good: e.id !== 'frail' });
    else if (e.t === 'loyalty' && Math.abs(e.v) >= 8) out.push({ text: e.v > 0 ? 'Доверие' : 'Обида', good: e.v > 0 });
    else if (e.t === 'leave') out.push({ text: 'Кто-то уйдёт', good: false });
    else if (e.t === 'loseHeirloom') out.push({ text: 'Потеря реликвии', good: false });
    else if (e.t === 'adopt' || e.t === 'birth') out.push({ text: 'Новый член семьи', good: true });
  }
  if (ch.risk) out.push({ text: 'Есть риск', good: false });
  return out;
}

function applyEffects(s: GameState, effects: Effect[], actorId?: string, heirloom?: HeirloomId) {
  const actor = actorId ? s.characters[actorId] : undefined;
  for (const e of effects) {
    if (s.phase !== 'play') return;
    switch (e.t) {
      case 'stat': { const sp = diff(s).spread; const v = Math.round(e.v * (1 - sp / 2 + rand(s) * sp)) || Math.sign(e.v); addStat(s, e.k, v); break; }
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
      case 'death': {
        let victim: Character | undefined;
        if (e.who === 'actor') victim = actor;
        else if (e.who === 'head') victim = head(s);
        else { const pool = living(s).filter((c) => c.id !== s.headId); victim = pool.length ? pick(s, pool) : s.year > 20 ? head(s) : undefined; }
        if (victim) { s.lastVictim = victim.name; killCharacter(s, victim, e.cause); }
        break;
      }
      case 'leave': if (actor) makeLeave(s, actor, 'Покинул' + (actor.sex === 'm' ? '' : 'а') + ' дом и основал' + (actor.sex === 'm' ? '' : 'а') + ' новую ветвь.'); break;
      case 'adopt': {
        const sex: Sex = rand(s) < 0.5 ? 'm' : 'f';
        const h = head(s);
        const c = newChar(s, { name: eraName(s, sex), sex, birthYear: s.year - randInt(s, 4, 8), generation: h.generation + 1, traits: randomTraits(s, 1), loyalty: 60 });
        c.notes.push({ year: s.year, text: 'Принят' + (sex === 'm' ? '' : 'а') + ' в род сиротой.' });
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
  const def = EVENT_MAP[top.eventId];
  const ch = def.choices[choiceIndex];
  if (!ch || !choiceAvailable(prev, ch, relaxed(prev, def)).ok) return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  const actor = top.actorId ? s.characters[top.actorId] : undefined;
  // texts must be filled before possible death/leave
  let resultText = fillText(s, ch.result, top.actorId, top.heirloom);
  const actorAlive = !actor || actor.status === 'alive';
  if (!actorAlive) { s.lastResult = { title: def.title, text: 'Время ушло — решать стало некому.' }; return s; }
  applyEffects(s, ch.effects, top.actorId, top.heirloom);
  if (ch.risk && s.phase === 'play' && rand(s) < ch.risk.p * diff(s).risk) {
    s.lastVictim = undefined;
    const pre = fillText(s, ch.risk.result, top.actorId, top.heirloom);
    applyEffects(s, ch.risk.effects, top.actorId, top.heirloom);
    resultText = s.lastVictim && ch.risk.effects.some((e) => e.t === 'death' && e.who === 'random') ? `${pre} Это был${s.lastVictim ? ': ' + s.lastVictim : ''}.` : pre;
  }
  if (actor) actor.notes.push({ year: s.year, text: `${def.title}: ${ch.label.replace('{actor}', actor.name)}.` });
  log(s, `${def.title}. ${resultText}`, 'event');
  s.lastResult = { title: def.title, text: resultText };
  return s;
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
  addStat(s, 'unity', 3);
  addStat(s, 'wealth', -3);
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
  return livingBlood(s).sort((a, b) => {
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
  // knowledge inheritance: heir learns one trait from the old head if they were close
  const learned = old?.traits.find((t) => !heir.traits.includes(t) && t !== 'frail' && t !== 'restless');
  if (learned && heir.loyalty >= 40) addTrait(heir, learned);
  if (testament === 'heir') { addStat(s, 'unity', -8); for (const c of living(s)) if (c.id !== heir.id) c.loyalty = clamp(c.loyalty - 10, -100, 100); }
  if (testament === 'equal') { addStat(s, 'wealth', -10); addStat(s, 'unity', 8); }
  if (testament === 'community') { addStat(s, 'wealth', -8); addStat(s, 'honor', 10); }
  heir.loyalty = clamp(heir.loyalty + 20, -100, 100);
  const tname = TESTAMENTS.find((t) => t.id === testament)!.name.toLowerCase();
  heir.notes.push({ year: s.year, text: `Стал${heir.sex === 'm' ? '' : 'а'} главой рода.` });
  log(s, `${heir.name} ${heir.sex === 'm' ? 'стал' : 'стала'} новым главой рода. Завет: ${tname}.${learned && heir.traits.includes(learned) ? ` От предшественника перешла черта «${TRAITS[learned].name}».` : ''}`, 'head');
  s.lastResult = { title: 'Новый глава рода', text: `${heir.name} принимает наследие. Реликвии рода (${s.heirlooms.length}) переходят под ${heir.sex === 'm' ? 'его' : 'её'} опеку.` };
  return s;
}

export function resolveEra(prev: GameState): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'era') return prev;
  const s = structuredClone(prev);
  s.queue.shift();
  const goal = ERA_GOALS[top.from];
  const h = head(s);
  s.discoveries.push({ name: goal.name, by: h.name, year: s.year, era: top.from });
  log(s, `Открытие рода: «${goal.name}». ${h.name} ${h.sex === 'm' ? goal.m : goal.f} и ${h.sex === 'm' ? 'передал' : 'передала'} это знание детям.`, 'era');
  s.era = top.to;
  s.turnsInEra = 0;
  addStat(s, 'wealth', 6);
  log(s, `Минули века. Наступила новая эпоха: «${ERAS[s.era].name}». Дом рода изменился вместе с миром.`, 'era');
  if (s.era === 3) log(s, `Имя рода стало именем дома: теперь это ${familyTitle(s)}.`, 'era');
  if (s.era === 4) log(s, `Имя рода стало фамилией: теперь это ${familyTitle(s).toLowerCase()}.`, 'era');
  return s;
}

export type FinaleChoice = 'ai' | 'stars' | 'earth' | 'memory';
export const FINALE_CHOICES: { id: FinaleChoice; label: string; desc: string }[] = [
  { id: 'ai', label: 'Создать ИИ и рассказать историю рода', desc: 'Главный путь. Потомки создадут разум, который превратит всю летопись рода в живую игру.' },
  { id: 'stars', label: 'Лететь к звёздам', desc: 'Род поднимется на борт ковчега и понесёт свою историю к новым мирам.' },
  { id: 'earth', label: 'Остаться и хранить Землю', desc: 'Род останется там, где всё началось, и станет хранителем родного мира.' },
  { id: 'memory', label: 'Открыть память рода миру', desc: 'История рода станет частью общей памяти человечества.' },
];

export function resolveFinale(prev: GameState, choice: FinaleChoice): GameState {
  const top = prev.queue[0];
  if (!top || top.kind !== 'finale') return prev;
  const s = structuredClone(prev);
  s.queue = [];
  s.phase = 'ending';
  s.ending = { kind: 'complete', choice, era: s.era, year: s.year };
  if (choice === 'ai') s.discoveries.push({ name: ERA_GOALS[6].name, by: head(s).name, year: s.year, era: 6 });
  log(s, `Последняя глава: ${FINALE_CHOICES.find((c) => c.id === choice)!.label.toLowerCase()}.`, 'era');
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
  if (s.era >= FINAL_ERA) return { value: Math.min(s.turnsInEra / FINALE_AFTER, 1), label: `Финал через ${Math.max(FINALE_AFTER - s.turnsInEra, 0)} ход.` };
  const prevNeed = s.era === 0 ? 0 : ERAS[s.era - 1].knowledgeToNext;
  const need = ERAS[s.era].knowledgeToNext;
  const v = clamp((s.stats.knowledge - prevNeed) / (need - prevNeed), 0, 1);
  return { value: v, label: `К новой эпохе: знания ${s.stats.knowledge}/${need}, не раньше ${MIN_TURNS_IN_ERA}-го хода (сейчас ${s.turnsInEra}); через ${MAX_TURNS_IN_ERA} ходов эпоха сменится в любом случае.` };
}

export { relationTo };

export interface Advice { text: string; focus?: FocusKind }
/** One clear next step for the player. */
export function advice(s: GameState): Advice {
  const h = head(s);
  const era = ERAS[s.era];
  const hasSpouse = !!(h.spouseId && s.characters[h.spouseId]?.status === 'alive');
  const kids = livingBlood(s).filter((c) => c.id !== h.id).length;
  if (s.queue.length) return { text: 'Примите решение в открытом событии.' };
  if (s.stats.wealth <= 12) return { text: `Запасы на исходе! Выберите «${era.focusNames.craft}», иначе начнутся голод и болезни.`, focus: 'craft' };
  if (!hasSpouse && kids === 0) return { text: `${h.name} пока ${h.sex === 'm' ? 'один' : 'одна'}. Нажмите «Прожить ${YEARS_PER_TURN} лет»: скоро придёт сватовство, без детей род угаснет.` };
  if (kids === 0) return { text: `Детей пока нет. «${era.focusNames.hearth}» поднимает Единство — а с ним и шанс рождения.`, focus: 'hearth' };
  if (s.stats.unity < 25) return { text: `Семья ссорится, родные могут уйти. Выберите «${era.focusNames.hearth}».`, focus: 'hearth' };
  if (s.era < 6) {
    const need = ERAS[s.era].knowledgeToNext;
    if (s.stats.knowledge < need && !unlockedFocus(s).lore) return { text: `Цель эпохи — «${ERA_GOALS[s.era].name}». Знания пока копятся сами, понемногу. Живите, растите детей — новое занятие скоро откроется.` };
    if (s.stats.knowledge < need) return { text: `Цель эпохи — «${ERA_GOALS[s.era].name}»: нужно ${need - s.stats.knowledge} знаний. Выберите «${era.focusNames.lore}».`, focus: 'lore' };
    return { text: `Знаний хватает для открытия «${ERA_GOALS[s.era].name}». Проживите ещё ход — эпоха сменится.` };
  }
  return { text: 'Последняя глава близко: проживите оставшиеся годы и решите судьбу рода.' };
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
export interface ShopItem { id: string; stat: 'wealth' | 'honor'; cost: number; name: string; desc: string; need?: (s: GameState) => string | null }
export const SHOP: ShopItem[] = [
  { id: 'feast', stat: 'wealth', cost: 20, name: 'Устроить пир', desc: '+Единство, родня теплеет к главе.' },
  { id: 'healer', stat: 'wealth', cost: 25, name: 'Позвать лекаря', desc: 'Следующие 10 лет смертей вдвое меньше.' },
  { id: 'teacher', stat: 'wealth', cost: 30, name: 'Нанять учителя', desc: '+Знания для детей рода.', need: (s) => (s.flags.lore ? null : 'Сначала род должен научиться копить знания') },
  { id: 'relic', stat: 'wealth', cost: 70, name: 'Заказать реликвию', desc: 'Мастер сделает вещь, что переживёт поколения.', need: (s) => (s.era < 1 ? 'Мастеров ещё нет' : unownedRelics(s).length ? null : 'Все реликвии уже у рода') },
  { id: 'reconcile', stat: 'honor', cost: 15, name: 'Помирить родню', desc: 'Слово главы весомо: обиды забыты.' },
  { id: 'trade', stat: 'honor', cost: 18, name: 'Связи и торговля', desc: 'Имя рода открывает двери: +Достаток.' },
  { id: 'noble', stat: 'honor', cost: 20, name: 'Знатное сватовство', desc: 'Следующая партия — из знатной семьи.', need: (s) => (s.boons?.noble ? 'Сваты уже в пути' : null) },
  { id: 'patron', stat: 'honor', cost: 25, name: 'Найти покровителя', desc: 'Отведёт следующую беду от рода.', need: (s) => (s.boons?.patron ? 'Покровитель уже есть' : null) },
];

function unownedRelics(s: GameState): HeirloomId[] {
  const have = new Set([...s.heirlooms, ...s.lostHeirlooms].map((h) => h.id));
  return (Object.keys(HEIRLOOMS) as HeirloomId[]).filter((id) => !have.has(id));
}

export function canBuy(s: GameState, it: ShopItem): string | null {
  if (s.phase !== 'play') return 'Сейчас не время';
  if (!unlockedStats(s)[it.stat]) return `«${STAT_NAMES[it.stat]}» ещё не открыт`;
  if (s.bought?.includes(it.id)) return 'Уже сделано в эти годы';
  if (s.stats[it.stat] < it.cost) return `Нужно ${it.cost} (${STAT_NAMES[it.stat].toLowerCase()})`;
  return it.need?.(s) ?? null;
}

export function buy(prev: GameState, id: string): GameState {
  const it = SHOP.find((x) => x.id === id);
  if (!it || canBuy(prev, it)) return prev;
  const s = structuredClone(prev);
  s.bought = [...(s.bought ?? []), id];
  s.boons = s.boons ?? {};
  s.stats[it.stat] -= it.cost;
  const h = s.characters[s.headId];
  let text = '';
  switch (id) {
    case 'feast': addStat(s, 'unity', 12); for (const c of living(s)) c.loyalty = clamp(c.loyalty + 10, -100, 100); text = `${h.name} устроил${h.sex === 'f' ? 'а' : ''} пир для всей родни.`; break;
    case 'healer': s.boons.healer = true; text = 'В доме поселился лекарь.'; break;
    case 'teacher': addStat(s, 'knowledge', 14); text = 'Учитель занялся детьми рода.'; break;
    case 'relic': { const rid = pick(s, unownedRelics(s)); s.heirlooms.push({ id: rid, year: s.year, era: s.era, by: h.name }); text = `Мастер закончил работу: «${HEIRLOOMS[rid].name}».`; break; }
    case 'reconcile': for (const c of living(s)) c.loyalty = clamp(c.loyalty + 25, -100, 100); addStat(s, 'unity', 5); text = 'Старые обиды забыты.'; break;
    case 'trade': addStat(s, 'wealth', 25); text = 'Имя рода принесло выгодную сделку.'; break;
    case 'noble': s.boons.noble = true; text = 'Сваты поехали к знатной семье.'; break;
    case 'patron': s.boons.patron = true; text = 'У рода появился влиятельный покровитель.'; break;
  }
  log(s, `${it.name}. ${text}`, 'event');
  s.lastResult = { title: it.name, text };
  return s;
}

// ── Relics on the shelf ───────────────────────────────────────────────────
export const relicPrice = (s: GameState) => 30 + s.era * 6;
export function relicAction(prev: GameState, id: HeirloomId, act: 'sell' | 'gift' | 'honor'): GameState {
  const idx = prev.heirlooms.findIndex((h) => h.id === id);
  if (idx < 0 || prev.phase !== 'play') return prev;
  if (act === 'honor' && prev.bought?.includes('honor_relic')) return prev;
  const s = structuredClone(prev);
  const name = HEIRLOOMS[id].name;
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
