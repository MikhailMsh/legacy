import type { GameEventDef, GameState } from './types';

const W = '(?:^|[^а-яё])';
const RX = {
  kids: new RegExp(W + '(дет(и|ей|ям|ьми|ях|ск)|ребён|ребен|малыш|колыбел|младенц|внук|внуч)', 'i'),
  offspring: new RegExp(W + '(сын|сыну|сыном|сыновь|доч(ь|ери|ерь))', 'i'),
  spouse: new RegExp(W + '(жен(а|ы|у|ой)(?![а-яё])|жён|муж(а|у|ем)?(?![а-яё])|супруг)', 'i'),
  elders: new RegExp(W + '(старик|старух|старейшин|стари?ки|бабк|дед(?![а-яё]))', 'i'),
  kin: new RegExp(W + '(родн(я|и|ю|ёй)(?![а-яё])|брат|сестр|братья|родичи|ссор)', 'i'),
};
export type Need = keyof typeof RX;

const cache = new Map<string, Need[]>();
// events whose wording mentions children of other people, or a coming baby
const OVERRIDE: Record<string, Need[]> = { fever: [], orphan: [], impostor: [], twins: ['spouse'] };
/** What the event's story assumes about the family (children, a spouse, old people…), read from its text. */
export function eventNeeds(e: GameEventDef): Need[] {
  let n = cache.get(e.id);
  if (!n && e.id in OVERRIDE) { n = OVERRIDE[e.id]; cache.set(e.id, n); }
  if (!n) {
    const t = `${e.title} ${e.text} ${e.choices.map((c) => c.label).join(' ')}`.replace(/\{[^}]*\}/g, ' ');
    n = (Object.keys(RX) as Need[]).filter((k) => RX[k].test(t));
    cache.set(e.id, n);
  }
  return n;
}

export function needsMet(s: GameState, e: GameEventDef, age: (c: GameState['characters'][string]) => number): boolean {
  const alive = Object.values(s.characters).filter((c) => c.status === 'alive');
  const head = s.characters[s.headId];
  for (const need of eventNeeds(e)) {
    if (need === 'kids' && !alive.some((c) => age(c) < 14)) return false;
    if (need === 'offspring' && !alive.some((c) => c.blood && head && c.generation > head.generation)) return false;
    if (need === 'spouse' && !alive.some((c) => c.spouseId && s.characters[c.spouseId]?.status === 'alive')) return false;
    if (need === 'elders' && !alive.some((c) => age(c) >= 55)) return false;
    if (need === 'kin' && alive.length < 3) return false;
  }
  return true;
}
