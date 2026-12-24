// Laws, signs and vows: what the player is told is exactly what happens.
import { describe, expect, it } from 'vitest';
import * as E from './engine';
import { EVENT_MAP } from './data/events';
import { LAWS, LAW_TRIOS, SIGNS, WILL_EVENTS } from './data/fate';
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
  it('темп: год, пять или десять лет за ход; чем короче ход, тем длиннее эпоха и меньше доход за ход', () => {
    let min = 99, cost = 0;
    for (const step of [1, 5, 10] as const) { const s = { ...begin(), step }; const n = E.advanceTurn(s, 'craft'); expect(n.year - s.year).toBe(step); expect(E.minTurnsFor(s)).toBeLessThan(min); min = E.minTurnsFor(s); const c = E.focusGain(s, 'craft').amount; expect(c).toBeGreaterThan(cost); cost = c; }
    expect([1, 2, 5, 10, 21, 11].map(E.yearsText)).toEqual(['1 год', '2 года', '5 лет', '10 лет', '21 год', '11 лет']);
  });
  it('никто не живёт дольше ста пяти лет', () => { let s = begin(3); const h = s.characters[s.headId]; s = { ...s, characters: { ...s.characters, old: { ...structuredClone(h), id: 'old', name: 'Старец', birthYear: s.year - 96, traits: ['hardy'] } } }; const n = E.advanceTurn(s, 'craft'); expect(n.characters.old.status).toBe('dead'); });
});
