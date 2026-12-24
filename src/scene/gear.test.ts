// Clothes fit the age of the world and the age of the person.
import { describe, expect, it } from 'vitest';
import { WEAR, gearFor } from './gear';
import { RELIC_PROP } from './relic-props';
import ERA_PROPS from '../assets/era-props.json';
import SIZES from '../assets/prop-sizes.json';
describe('gear', () => {
  it('каждая вещь героя и реликвия лежит в каком-нибудь файле', () => {
    const map = ERA_PROPS as Record<string, number[]>; const lost = [...WEAR.flat().flatMap((s) => s.hand ?? []), ...Object.values(RELIC_PROP)].filter((n) => map[n]?.length === 0); expect(lost).toEqual([]);
  });
  it('вещи есть в игре, малыши без вещей, дети без оружия', () => {
    for (let era = 0; era < 7; era++) for (const set of WEAR[era]) for (const n of set.hand ?? []) expect(SIZES, n).toHaveProperty(n);
    for (let era = 0; era < 7; era++) for (let i = 1; i < 60; i++) { expect(gearFor('c' + i, 'm', 2, era, false)).toEqual({ dye: expect.any(Number) }); expect(gearFor('c' + i, 'f', 9, era, false).hand).toBeUndefined(); }
  });
  it('человек не меняет вещи без причины, а соседи не близнецы', () => {
    for (let era = 1; era < 7; era++) { expect(gearFor('c12', 'm', 40, era, false)).toEqual(gearFor('c12', 'm', 41, era, false)); expect(new Set([1, 2, 3, 4, 5, 6].map((i) => JSON.stringify(gearFor('c' + i, 'm', 35, era, false)))).size).toBeGreaterThan(4); }
  });
});
