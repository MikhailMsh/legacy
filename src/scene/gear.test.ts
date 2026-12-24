// Clothes fit the age of the world and the age of the person.
import { describe, expect, it } from 'vitest';
import { THING, WEAR, gearFor, wearing } from './gear';
import { RELIC_PROP } from './relic-props';
import ERA_PROPS from '../assets/era-props.json';
import SIZES from '../assets/prop-sizes.json';
describe('gear', () => {
  const things = WEAR.flatMap((s) => Object.values(s).flat()), who = (o: object, id = 'c1') => ({ id, ...o });
  it('каждая вещь героя и реликвия лежит в каком-нибудь файле и имеет имя', () => {
    const map = ERA_PROPS as Record<string, number[]>; const lost = [...things.map(([, n]) => n), ...Object.values(RELIC_PROP)].filter((n) => map[n]?.length === 0); expect(lost).toEqual([]);
    for (const [, n] of things) expect(THING, n).toHaveProperty(n); for (const s of WEAR) for (const [, n] of s.hand ?? []) expect(SIZES, n).toHaveProperty(n);
  });
  it('без причины вещей нет, и дети без оружия', () => {
    for (let era = 0; era < 7; era++) { expect(gearFor(who({ traits: [] }), 30, era, false)).toEqual({ dye: expect.any(Number) }); const kid = gearFor(who({ traits: ['brave', 'proud'] }), 9, era, false); expect(kid.hand ?? kid.hat).toBeUndefined(); }
  });
  it('вещь приходит от черты, раны или прозвища', () => {
    expect(gearFor(who({ nick: 'Меченый' }), 30, 2, false).eyes).toBe('patch'); expect(gearFor(who({ nick: 'Бесстрашная' }), 30, 3, false).hand).toBe('sword_1handed'); expect(gearFor(who({ traits: ['proud'] }), 40, 4, false).hat).toBe('tophat'); expect(gearFor(who({ traits: ['proud'] }), 40, 4, true).hat).toBeUndefined();
    const c = who({ traits: ['proud'] }); expect(wearing(c, 40, 4, gearFor(c, 40, 4, false))).toEqual(['Цилиндр: из гордости']);
  });
});
