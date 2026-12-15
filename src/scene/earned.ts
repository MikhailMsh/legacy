import type { GameState } from '../game/types';
type V3 = [number, number, number];

// Things in the house appear because of what the family did: inventions, purchases and decisions.
export type Earned = { n: string; name: string; p: V3; h: number; r?: number; when: (g: GameState) => boolean; why: string };
const has = (id: string) => (g: GameState) => !!g.inventions?.some((i) => i.id === id);
const flag = (id: string) => (g: GameState) => !!g.flags[id];
export const EARNED: Record<number, Earned[]> = {
  0: [{ n: 'axe', name: 'топор', p: [3.9, 0, -2.3], h: 0.7, r: 0.5, when: has('knife'), why: 'кремнёвый нож' }, { n: 'rope_bundle_A', name: 'моток верёвки', p: [2.3, 0, -3.8], h: 0.3, r: 1.2, when: has('bow'), why: 'лук и стрелы' }],
  1: [{ n: 'bucket_metal', name: 'ведро', p: [4.0, 0, -1.6], h: 0.45, when: has('irrigation'), why: 'орошение' }, { n: 'shovel', name: 'лопата', p: [4.2, 0, -2.4], h: 1.1, r: 0.3, when: (g) => !!g.flags.granary || !!g.flags.bought_granary_build, why: 'амбар' }, { n: 'axe', name: 'топор', p: [2.5, 0, -4.1], h: 0.7, r: 1.9, when: has('brick'), why: 'кирпич-сырец' }],
  2: [{ n: 'anvil', name: 'наковальня', p: [4.1, 0, -2.4], h: 0.55, r: -0.6, when: has('bronze'), why: 'бронзовый плуг' }, { n: 'hammer', name: 'молот', p: [2.4, 0, -4.2], h: 0.45, r: 0.8, when: has('lever'), why: 'рычаг и блок' }, { n: 'map_rolled', name: 'карта торговых путей', p: [-1.0, 0, -3.6], h: 0.35, r: 1.3, when: flag('bought_trade_rights'), why: 'торговые права' }],
  3: [{ n: 'grindstone', name: 'точильный круг', p: [-3.3, 0, 4.3], h: 0.9, r: 0.6, when: has('mill'), why: 'водяная мельница' }, { n: 'anvil', name: 'наковальня', p: [-1.2, 0, 4.4], h: 0.55, r: 0.2, when: flag('guild'), why: 'гильдия' }, { n: 'journal_open', name: 'раскрытый журнал', p: [-2.5, 0, -3.4], h: 0.3, r: 0.4, when: has('glasses'), why: 'очки' }, { n: 'lantern', name: 'фонарь', p: [-4.3, 0, -3.0], h: 0.55, when: has('compass'), why: 'компас' }],
  4: [{ n: 'wrench_A', name: 'гаечный ключ', p: [4.1, 0, -2.2], h: 0.4, r: 0.3, when: has('steam'), why: 'паровая машина' }, { n: 'blueprint_stacked', name: 'чертежи', p: [2.4, 0, -4.3], h: 0.3, r: 0.9, when: has('telegraph'), why: 'телеграф' }, { n: 'drafting_compass', name: 'циркуль', p: [-2.5, 0, -3.2], h: 0.4, r: 0.3, when: has('electricity'), why: 'электричество' },
      { n: 'armchair', name: 'кресло', p: [3.6, 0, 3.6], h: 1.0, r: -2.4, when: flag('bought_gymnasium'), why: 'гимназия' }, { n: 'pictureframe_medium', name: 'портрет главы', p: [1.5, 2.4, -4.95], h: 0.7, when: (g) => g.stats.honor >= 40, why: 'слава рода' }],
  5: [{ n: 'cactus_medium_A', name: 'кактус из отпуска', p: [3.9, 0, 4.3], h: 0.8, when: flag('bought_vacation'), why: 'семейный отпуск' }, { n: 'pictureframe_large_A', name: 'семейная фотография', p: [-4.95, 2.3, 4.0], h: 0.9, r: Math.PI / 2, when: (g) => g.stats.unity >= 60, why: 'единство семьи' },
      { n: 'shelf_B_large_decorated', name: 'стеллаж с вещами', p: [-0.6, 0, -4.6], h: 2.0, when: has('internet'), why: 'сеть' }, { n: 'lamp_table', name: 'настольная лампа', p: [-2.2, 0.8, -4.3], h: 0.5, when: flag('bought_university'), why: 'университет' }],
  6: [{ n: 'lights', name: 'световые столбы', p: [-3.8, 0, 3.8], h: 1.4, when: has('fusion'), why: 'термоядерный реактор' }],
};

/** Décor that a change of state has just brought into the house. */
export function newlyEarned(before: GameState, after: GameState): Earned[] {
  if (before.era !== after.era) return [];
  return (EARNED[after.era] ?? []).filter((e) => e.when(after) && !e.when(before));
}
