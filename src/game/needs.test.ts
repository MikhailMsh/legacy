import { describe, expect, it } from 'vitest';
import { EVENTS } from './data/events';
import { eventNeeds, needsMet } from './needs';
import { chooseFounder, createGame, ageOf } from './engine';

describe('события не противоречат семье', () => {
  it('у одинокого основателя не бывает событий про детей, супругу или стариков', () => {
    let s = createGame(3); s = chooseFounder(s, Object.keys(s.characters)[0]);
    const bad = EVENTS.filter((e) => eventNeeds(e).length && needsMet(s, e, (c) => ageOf(s, c)));
    expect(bad.map((e) => e.id)).toEqual([]);
  });
  it('события про бурю и волков требуют детей', () => {
    expect(eventNeeds(EVENTS.find((e) => e.id === 'storm')!)).toContain('kids');
    expect(eventNeeds(EVENTS.find((e) => e.id === 'wolves')!)).toContain('kids');
  });
  it('в текстах результатов нет детей там, где их может не быть', () => {
    const rx = /(^|[^а-яё])(дет(и|ей|ям)|ребён)/i;
    const flagged = EVENTS.filter((e) => !eventNeeds(e).includes('kids') && !['fever', 'orphan', 'twins', 'first_fire'].includes(e.id) && e.choices.some((c) => rx.test(c.result ?? '')));
    expect(flagged.map((e) => e.id)).toEqual([]);
  });
});
