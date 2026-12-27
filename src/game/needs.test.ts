import { describe, expect, it } from 'vitest';
import { EVENTS, eventDef } from './data/events';
import { eventNeeds, needsMet } from './needs';
import { chooseFounder, createGame, ageOf } from './engine';

describe('события не противоречат семье', () => {
  it('у одинокого основателя не бывает событий про детей, супругу или стариков', () => {
    let s = createGame(3); s = chooseFounder(s, Object.keys(s.characters)[0]);
    const bad = EVENTS.filter((e) => { const era = e.eras?.[0] ?? 0, x = { ...s, era }; return eventNeeds(e, era).length && needsMet(x, e, (c) => ageOf(s, c)); });
    expect(bad.map((e) => e.id)).toEqual([]);
  });
  it('одному человеку не говорят «всем вместе»', () => {
    for (const id of ['winter', 'q_favorite', 'illness', 'quarrel']) expect(eventNeeds(EVENTS.find((e) => e.id === id)!), id).toContain('crowd');
  });
  it('в первых поселениях род уже живёт в доме', () => {
    for (const e of EVENTS) if (!e.eras || e.eras.includes(1)) expect(JSON.stringify(eventDef(e.id, 1)), e.id).not.toMatch(/пещер/i);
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
