// Laws, signs and vows: what the player is told is exactly what happens.
import { describe, expect, it } from 'vitest';
import * as E from './engine';
import { EVENT_MAP } from './data/events';
import { LAWS, LAW_TRIOS, SIGNS, WILL_EVENTS } from './data/fate';
import { INVENTIONS } from './data/inventions';
import { NAMES } from './data/core';
import type { GameState } from './types';
const begin = (seed = 5): GameState => { const s = E.createGame(seed, 'С'); let g = E.chooseFounder(s, Object.keys(s.characters)[0]); g = E.resolveEvent(g, 0); g.characters[g.headId].birthYear = 35; return { ...g, queue: [], turn: 6, year: 60, flags: { ...g.flags, lore: true, community: true, noTutorial: true }, stats: { wealth: 80, knowledge: 20, honor: 20, unity: 55 } }; };
describe('законы, знамения, клятвы', () => {
  it('в каждой эпохе пять законов, у каждого есть и плюс, и минус', () => { for (const l of LAWS.flat()) { const h = E.effectHints({ label: '', result: '', effects: [{ t: 'law', id: `${LAWS.findIndex((x) => x.includes(l))}:${l.id}` }] }); expect(h.some((x) => x.good), l.name).toBe(true); expect(h.some((x) => !x.good), l.name).toBe(true); } expect(LAWS.every((x) => x.length === 5)).toBe(true); });
  it('закон меняет обещанное занятием и остаётся навсегда', () => {
    let s = begin(); const was = E.focusGain(s, 'craft').amount; const n = Array.from({ length: LAW_TRIOS }, (_, i) => i).find((i) => EVENT_MAP[`law_0_${i}`].choices[0].label === 'Зверь кормить')!;
    s = E.resolveEvent({ ...s, queue: [{ kind: 'event', eventId: `law_0_${n}` }] }, 0); expect(s.laws).toEqual(['0:hunt']); expect(E.focusGain(s, 'craft').amount).toBeGreaterThan(was); expect(E.lawList(s)[0].text).toContain('Достаток');
  });
  it('знамение видно заранее, входит в прогноз и длится один ход', () => {
    const s = { ...begin(), sign: 'plenty' }; expect(E.forecast(s).d.wealth).toBeGreaterThan(E.forecast({ ...s, sign: undefined }).d.wealth); const n = E.advanceTurn(s, 'craft'); expect(n.sign).not.toBe('plenty'); expect(E.signView(s)!.text).toContain('Достаток');
    for (const x of SIGNS) for (const e of [0, 2, 5]) { const v = E.signView({ ...s, era: e, sign: x.id })!; expect(v.name.length).toBeGreaterThan(2); expect(v.hints.length).toBeGreaterThan(0); }
  });
  it('клятва: исполнили — награда, не успели — расплата', () => {
    let s: GameState = { ...begin(), willOf: 'Дед', queue: [{ kind: 'event', eventId: 'will_trips_0' }] }; const hint = E.effectHints(EVENT_MAP.will_trips_0.choices[0], s).map((x) => x.text).join(' '); expect(hint).toContain('походы: 2'); expect(hint).toContain('40 лет');
    s = E.resolveEvent(s, 0); expect(E.vowView(s)).toMatchObject({ have: 0, need: 2, left: 4, done: false });
    const kept = E.advanceTurn({ ...s, trips: 2 }, 'craft'); expect(kept.vow).toBeUndefined(); expect(kept.vowsKept).toBe(1);
    const late = E.advanceTurn({ ...s, turn: s.vow!.due - 1 }, 'craft'); expect(late.vow).toBeUndefined(); expect(late.lastSummary!.lines.join(' ')).toContain('Клятва нарушена'); expect(late.stats.unity).toBeLessThan(kept.stats.unity);
  });
  it('в текстах нет незаполненных мест, имён хватает на долгий род', () => {
    const s = { ...begin(), willOf: 'Дед', willSex: 'f' as const }; for (const e of WILL_EVENTS) expect(E.fillText(s, e.text)).not.toMatch(/[{}|]/);
    for (const n of NAMES) for (const k of ['m', 'f'] as const) { expect(n[k].length).toBeGreaterThanOrEqual(28); expect(new Set(n[k]).size).toBe(n[k].length); }
  });
  it('место для жизни выбирают один раз, оно меняет правила и остаётся навсегда', () => {
    let s: GameState = { ...begin(), era: 1, queue: [{ kind: 'event', eventId: 'settle' }] }; for (const c of EVENT_MAP.settle.choices) { const h = E.effectHints(c, s); expect(h.some((x) => x.good)).toBe(true); expect(h.some((x) => !x.good)).toBe(true); }
    const was = E.focusGain(s, 'craft').amount; s = E.resolveEvent(s, 1); expect(s.home).toBe('plain'); expect(E.focusGain(s, 'craft').amount).toBeGreaterThan(was);
    const n = E.advanceTurn({ ...s, queue: [] }, 'craft'); expect(n.home).toBe('plain'); expect(n.queue.some((q) => q.kind === 'event' && q.eventId === 'settle')).toBe(false);
    expect(E.advanceTurn({ ...begin(), era: 2 }, 'craft').queue.some((q) => q.kind === 'event' && q.eventId === 'settle')).toBe(true);
  });
  it('река в походе: дальние находки ждут переправы, у каждого способа своя цена', () => {
    const at = (): GameState => ({ ...begin(), visit: { era: 0, land: 0, weather: 'clear', finds: E.FINDS[0].slice(0, 5).map((f) => f.id), done: [], party: [begin().headId], lead: begin().headId, picks: 3, max: 3, why: '', pushed: false, seed: 1, log: [], supplies: { food: false, arms: false, gifts: false } } as unknown as NonNullable<GameState['visit']> });
    const s = at(); const far = [s.visit!.finds[1], s.visit!.finds[3]]; s.visit!.ford = { far, done: false }; expect(E.spotOpen(s, far[0])).toBe(false); expect(E.visitSpot(s, far[0], 0)).toBe(s);
    const raft = E.crossFord(s, 'raft'); expect(raft.visit!.ford!.done).toBe(true); expect(raft.stats.wealth).toBe(s.stats.wealth - E.fordWays(s)[1].cost); expect(E.spotOpen(raft, far[0])).toBe(true); expect(raft.visit!.picks).toBe(3);
    expect(E.crossFord(s, 'bridge').visit!.picks).toBe(2);
    let ok = 0, bad = 0; for (let i = 0; i < 60; i++) { const w = E.crossFord({ ...s, rng: i * 7919 }, 'wade'); if (w.visit!.ford!.done) { ok++; expect(w.visit!.picks).toBe(3); } else { bad++; expect(w.visit!.picks).toBe(2); } } expect(ok).toBeGreaterThan(5); expect(bad).toBeGreaterThan(5);
  });
  it('богатство не лежит вечно, а одно и то же занятие утомляет', () => {
    const s = { ...begin(), era: 2, home: 'river' as const }; const rich = { ...s, stats: { ...s.stats, wealth: 400 } }; expect(E.spoil(rich)).toBeGreaterThan(20); expect(E.spoil({ ...s, stats: { ...s.stats, wealth: 20 } })).toBe(0);
    expect(E.tired({ ...s, lastFocus: 'craft', focusRow: 1 }, 'craft')).toBe(0); expect(E.tired({ ...s, lastFocus: 'craft', focusRow: 3 }, 'craft')).toBeGreaterThan(0.2); expect(E.tired({ ...s, lastFocus: 'craft', focusRow: 3 }, 'lore')).toBe(0);
  });
  it('темп: год, пять или десять лет за ход; чем короче ход, тем длиннее эпоха и меньше доход за ход', () => {
    let min = 99, cost = 0;
    for (const step of [1, 5, 10] as const) { const s = { ...begin(), step }; const n = E.advanceTurn(s, 'craft'); expect(n.year - s.year).toBe(step); expect(E.minTurnsFor(s)).toBeLessThan(min); min = E.minTurnsFor(s); const c = E.focusGain(s, 'craft').amount; expect(c).toBeGreaterThan(cost); cost = c; }
    expect([1, 2, 5, 10, 21, 11].map(E.yearsText)).toEqual(['1 год', '2 года', '5 лет', '10 лет', '21 год', '11 лет']);
  });
  it('никто не живёт дольше ста пяти лет', () => { let s = begin(3); const h = s.characters[s.headId]; s = { ...s, characters: { ...s.characters, old: { ...structuredClone(h), id: 'old', name: 'Старец', birthYear: s.year - 96, traits: ['hardy'] } } }; const n = E.advanceTurn(s, 'craft'); expect(n.characters.old.status).toBe('dead'); });
});

describe('bynames', () => {
  it('прозвище остаётся в рассказах, летописи и после смерти', () => {
    let s = E.createGame(7); s = E.chooseFounder(s, Object.keys(s.characters)[0]); const c = s.characters[s.headId]; c.nick = 'Бесстрашный';
    expect(E.fillText(s, '{actor} встал. {actor} пошёл.', c.id)).toBe(`${c.name} Бесстрашный встал. ${c.name} пошёл.`);
    const t = E.migrate(structuredClone(s)); expect(t.characters[c.id].nick).toBe('Бесстрашный');
    E.killCharacter(s, c, 'старость'); expect(s.chronicle.slice(-3).map((x) => x.text).join()).toContain(`${c.name} Бесстрашный`);
  });
});
describe('испытания эпохи', () => {
  const gate = (era = 1) => { const s = begin(); return { ...s, era, turnsInEra: 40, works: { [era]: 3 }, eraReady: true, inventions: INVENTIONS.filter((d) => d.era === era).map((d) => ({ id: d.id, year: 0, era, by: 'x', gen: 0 })), queue: [{ kind: 'era', from: era, to: era + 1 }] } as GameState; };
  it('берут по желанию, несут всю эпоху и получают реликвию', () => {
    const s = gate(), ids = E.oathOffer(s, 2).map((o) => o.id); expect(new Set(ids).size).toBe(3);
    expect(E.resolveEra(s).oath).toBeUndefined(); expect(E.resolveEra(s, 'чужое').oath).toBeUndefined();
    const a = E.resolveEra(s, ids[0]); expect(a.era).toBe(2); expect(a.oath).toEqual({ id: ids[0], era: 2 });
    const b = E.resolveEra({ ...gate(2), oath: a.oath }); expect(b.era).toBe(3); expect(b.oath).toBeUndefined(); expect(b.oathsKept).toBe(1);
    expect(b.heirlooms.length).toBe(s.heirlooms.length + 1); expect(b.stats.honor).toBeGreaterThan(20);
  });
  it('каждое испытание правда мешает', () => {
    const s = { ...begin(), era: 3 }; expect(E.modOf({ ...s, oath: { id: 'table', era: 3 } }, 'upkeep')).toBeCloseTo(E.modOf(s, 'upkeep') * 1.25); expect(E.modOf({ ...s, oath: { id: 'storm', era: 3 } }, 'crisis')).toBeCloseTo(E.modOf(s, 'crisis') * 1.4);
    const rich = { ...s, stats: { wealth: 999, knowledge: 99, honor: 999, unity: 60 } }, it0 = E.SHOP.find((i) => !E.canBuy(rich, i))!; expect(E.canBuy({ ...rich, oath: { id: 'purse', era: 3 } }, it0)).toBeTruthy();
  });
});
describe('затеи и дары предков', () => {
  const home = () => { let s: GameState = { ...begin(), era: 3, stats: { wealth: 60, knowledge: 30, honor: 30, unity: 60 } }; s = structuredClone(s); const h = s.characters[s.headId];
    const add = (id: string, trait: string, dead: boolean) => { s.characters[id] = { ...structuredClone(h), id, name: id, traits: [trait as never], wasHead: dead, status: dead ? 'dead' : 'alive', deathYear: dead ? s.year : undefined, birthYear: s.year - 30, nick: undefined, notes: [{ year: 1, text: 'А.' }, { year: 2, text: 'Б.' }, { year: 3, text: 'В.' }] }; };
    add('d1', 'brave', true); add('d2', 'strong', true); add('d3', 'frail', true); add('a1', 'curious', false); return s; };
  it('двое предков дают общий дар, новый глава выбирает заново', () => {
    const s = home(); expect(E.ancestors(s).map((a) => a.c.id)).toEqual(['d1', 'd2']); expect(E.ancestors(s)[0].more).toBe(1); expect(E.chooseGifts(s, ['d1', 'd1'])).toBe(s);
    const a = E.chooseGifts(s, ['d1', 'd2']); expect(E.giftView(a)!.name).toBe('Щит рода'); expect(E.modOf(a, 'crisis')).toBeCloseTo(E.modOf(s, 'crisis') * 0.8); expect(E.giftOpen(a)).toBe(false); expect(E.giftOpen({ ...a, headId: 'a1' })).toBe(true);
    expect(E.advanceTurn({ ...a, queue: [] }).giftYears!.d1).toBe(E.stepOf(a));
  });
  it('затею можно решить, а забытая обижает', () => {
    const s = { ...home(), wish: { who: 'a1', id: 'tame' } }; const o = E.openWish(s); expect(o.wish).toBeUndefined(); expect(o.queue[0]).toMatchObject({ eventId: 'wish_tame_1', actorId: 'a1' }); expect(E.resolveEvent(o, 2).characters.a1.loyalty).toBeLessThan(s.characters.a1.loyalty);
    expect(E.advanceTurn(s).lastSummary!.lines.join()).toContain('в обиде');
  });
  it('каждый рот стоит одну единицу', () => { const s = { ...home(), era: 0, step: 5 as const }; const t = structuredClone(s); t.characters.x = { ...structuredClone(t.characters.a1), id: 'x' }; expect(E.upkeep(t) - E.upkeep(s)).toBe(1); });
});
describe('Великое дело и длинная игра', () => {
  const rich = () => { let s = begin(5); s = { ...s, queue: [], turn: 30, turnsInEra: 60, era: 2, home: 'river', inventions: INVENTIONS.filter((d) => d.era <= 2).map((d) => ({ id: d.id, year: 0, era: d.era, by: 'x', gen: 0 })), stats: { wealth: 400, knowledge: 50, honor: 30, unity: 70 }, flags: { ...s.flags, lore: true, community: true, hunt: true, did_craft: true } } as GameState; const h = s.characters[s.headId]; s.characters.k = { ...structuredClone(h), id: 'k', name: 'Брат' }; return s; };
  it('без него новая эпоха не откроется, три шага ведут к трём решениям', () => {
    let s = rich(); expect(E.eraStatus(s).ready).toBe(false);
    for (let n = 1; n <= 3; n++) { s = { ...E.advanceTurn(E.chooseDeed({ ...s, queue: [], phase: 'play', stats: { ...s.stats, wealth: 400, unity: 80 } }, 'work'), 'craft') }; expect(E.workDone(s)).toBe(n); expect(s.queue.some((q) => q.kind === 'event' && q.eventId === `work_2_${n}`)).toBe(true); }
    expect(E.eraStatus({ ...s, queue: [] }).ready).toBe(true); expect(E.deedStatus({ ...s, queue: [] }, 'work').ok).toBe(false);
  });
  it('режим проверки проживает много лет и не обрывает род', () => {
    for (const seed of [1, 2, 3]) { let s: GameState = { ...begin(seed), queue: [], step: 5 }; for (let i = 0; i < 12; i++) { const n = E.leap(s, 'craft', 50); if (n === s) break; s = n; if (s.eraReady) s = E.resolveEra(E.proposeEra({ ...s, queue: [] })); } expect(s.phase).toBe('play'); expect(s.year).toBeGreaterThan(200); expect(s.era).toBeGreaterThan(0); }
  }, 60000);
});
