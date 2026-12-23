import type { GameState } from '../game/types';
type V3 = [number, number, number];

// Things in the house appear because of what the family did: inventions, purchases, works and decisions.
export type Earned = { n: string; name: string; p: V3; h: number; r?: number; when: (g: GameState) => boolean; why: string };
const has = (id: string) => (g: GameState) => !!g.inventions?.some((i) => i.id === id);
const flag = (id: string) => (g: GameState) => !!g.flags[id];
const L = Math.PI / 2; // against the left wall
const e = (n: string, name: string, x: number, z: number, h: number, when: Earned['when'], why: string, r = 0, y = 0): Earned => ({ n, name, p: [x, y, z], h, r, when, why });

export const EARNED: Record<number, Earned[]> = {
  0: [
    e('axe_1handed', 'каменный топор', 4.35, -1.7, 0.75, has('knife'), 'кремнёвый нож', 0.5),
    e('quiver', 'колчан', 2.2, -4.2, 0.9, has('bow'), 'лук и стрелы', 0.3),
    e('arrow_bow_bundle', 'связка стрел', 2.7, -4.35, 0.75, has('bow'), 'лук и стрелы', 1),
    e('v_pots', 'горшки', -3.4, 3.9, 0.7, has('pot'), 'глиняный горшок', 0.6),
    e('v_mat', 'сшитая шкура', -3.3, -1.6, 0.16, has('needle'), 'костяная игла', 0.4),
    e('v_bale', 'первый сноп', 4.4, 0.4, 0.75, has('farming'), 'земледелие', 0.8),
    e('v_basket', 'корзина припасов', 3.9, -0.4, 0.6, (g) => !!g.boons?.winterStore || !!g.flags.bought_cache, 'тайник на зиму'),
    e('mug_full', 'чаша пира', -1.5, 1.5, 0.35, flag('bought_hunt_feast'), 'пир после охоты', 0, 0.42),
  ],
  1: [
    e('v_loom', 'ткацкий станок', 1.0, -4.75, 1.7, has('loom'), 'ткацкий станок'),
    e('v_pots', 'новые горшки', 4.4, -1.5, 0.75, has('wheel'), 'гончарный круг', 0.4),
    e('bucket_water', 'ведро воды', 4.4, -0.3, 0.5, has('irrigation'), 'орошение'),
    e('resource_stone', 'кирпичи', -4.0, -3.9, 0.55, has('brick'), 'кирпич-сырец', 0.5),
    e('map_rolled', 'таблички со знаками', -1.55, -3.95, 0.26, has('writing'), 'письменность', 0.7, 0.5),
    e('shovel', 'лопата', 2.2, -4.7, 1.2, (g) => !!g.flags.granary || !!g.flags.bought_granary_build, 'амбар', 0.3),
    e('v_basket', 'корзина с праздника', -1.7, 2.1, 0.6, flag('bought_harvest_fest'), 'праздник урожая'),
  ],
  2: [
    e('anvil', 'наковальня', 4.4, -1.35, 0.6, has('bronze'), 'бронзовый плуг', -0.6),
    e('v_stonefountain', 'фонтан', 3.6, 0.4, 1.0, has('aqueduct'), 'водопровод'),
    e('coin_stack_large', 'монеты', 3.33, -3.45, 0.4, has('coin'), 'монета', 0, 0.86),
    e('v_lever', 'весы-рычаг', 4.15, -3.75, 0.34, has('lever'), 'рычаг и блок', 0.3, 0.8),
    e('spellbook_open', 'летопись рода', -1.35, -3.6, 0.22, has('chronicle'), 'летопись рода', 0.5, 0.72),
    e('chest_gold', 'сундук купца', -3.9, 4.1, 0.7, flag('bought_trade_rights'), 'торговые права', 1.2),
    e('banner_patternA_red', 'знамя покровителя', 1.45, -4.78, 1.9, flag('bought_court'), 'покровитель при дворе', 0, 1.6),
  ],
  3: [
    e('box_large', 'ларь муки', -4.3, 2.2, 0.7, has('mill'), 'водяная мельница', 0.4),
    e('spellbook_open', 'раскрытая книга', -2.5, -3.45, 0.2, has('glasses'), 'очки', 0.4, 0.7),
    e('compass_base', 'компас', -3.05, 3.9, 0.12, has('compass'), 'компас', 0, 0.76),
    e('bottle_B_green', 'снадобья', 1.75, -4.45, 0.45, has('herbal'), 'травник', 0, 0.95),
    e('v_pendulum', 'маятник часов', -4.55, -1.7, 1.2, has('clock'), 'механические часы', L),
    e('anvil', 'наковальня', -0.3, 4.5, 0.6, flag('guild'), 'гильдия', 0.2),
    e('sword_shield_gold', 'герб рода', -4.8, 1.2, 1.1, (g) => g.stats.honor >= 60, 'слава рода', L, 2.95),
    e('v_guitar', 'лютня с пира', 2.0, 2.9, 0.9, (g) => g.traditions.length >= 2, 'традиции рода', 0.8),
  ],
  4: [
    e('watertower', 'паровой котёл', 4.35, -2.0, 1.7, has('steam'), 'паровая машина', 0.3),
    e('bottle_A_brown', 'лекарства', -0.9, -4.5, 0.36, has('vaccine'), 'прививка', 0, 1.05),
    e('v_wallphone', 'телеграф и телефон', 2.0, -4.85, 0.9, has('telegraph'), 'телеграф', 0, 1.35),
    e('blueprint_stacked', 'страховые бумаги', 3.1, -3.5, 0.09, has('insurance'), 'страхование', 0.9, 0.86),
    e('lamp_standing', 'электрический торшер', -3.0, 1.4, 1.8, has('electricity'), 'электричество'),
    e('armchair_pillows', 'кресло гимназиста', 3.8, 4.2, 1.0, flag('bought_gymnasium'), 'гимназия', -2.4),
    e('pictureframe_medium', 'портрет главы', 1.5, -4.86, 0.9, (g) => g.stats.honor >= 40, 'слава рода', 0, 2.5),
    e('v_piano', 'рояль', -2.9, 3.6, 1.35, (g) => g.stats.wealth >= 120, 'достаток рода', 2.2),
  ],
  5: [
    e('v_pc', 'первый компьютер', -2.5, -4.35, 0.5, has('computer'), 'компьютер', 0.2, 0.8),
    e('v_phone', 'телефон', 4.35, -2.3, 0.26, has('internet'), 'сеть', -0.6, 0.62),
    e('table_small', 'столик', 4.35, -2.3, 0.6, has('internet'), 'сеть'),
    e('bottle_C_brown', 'аптечка', 1.2, -4.5, 0.32, has('antibiotics'), 'антибиотики', 0, 1.0),
    e('box_A', 'посылка с завода', 4.3, 3.9, 0.6, has('conveyor'), 'конвейер', 0.4),
    e('cactus_medium_A', 'кактус из отпуска', 3.9, 2.6, 0.75, flag('bought_vacation'), 'семейный отпуск'),
    e('pictureframe_large_A', 'семейная фотография', -4.9, -2.6, 1.0, (g) => g.stats.unity >= 60, 'единство семьи', L, 1.9),
    e('v_guitar', 'гитара', -4.3, 4.6, 1.15, (g) => g.heirlooms.some((h) => h.id === 'guitar'), 'песни по ночам', 1.9),
    e('book_set', 'учебники', -3.4, 3.5, 0.32, flag('bought_university'), 'университет', L, 0.78),
  ],
  6: [
    e('v_vandegraaff', 'реактор', 4.4, -1.6, 1.5, has('fusion'), 'термоядерный реактор'),
    e('v_board', 'нейропорт', 3.3, -2.6, 0.22, has('neuro'), 'нейроинтерфейс', 0.4, 0.06),
    e('v_robot', 'помощник рода', 0.75, -4.1, 1.75, has('ai'), 'искусственный разум', 0.3),
    e('v_robotdog', 'робопёс', -2.9, 2.0, 0.75, (g) => g.stats.unity >= 65, 'единство семьи', 2.2),
    e('v_drone', 'дрон', 2.6, 3.4, 0.35, (g) => g.stats.wealth >= 120, 'достаток рода', 0.5, 2.2),
    e('v_satellite', 'макет спутника', -4.6, -2.8, 0.6, (g) => g.stats.honor >= 60, 'слава рода', L, 2.4),
    e('v_rocket', 'модель ковчега', -0.6, -4.5, 1.6, has('ark'), 'звёздный ковчег'),
  ],
};

/** Décor that a change of state has just brought into the house. */
export function newlyEarned(before: GameState, after: GameState): Earned[] {
  if (before.era !== after.era) return [];
  return (EARNED[after.era] ?? []).filter((x) => x.when(after) && !x.when(before));
}

/** What each stage of building adds to the house, by era (three stages). */
export const BUILD: Record<number, { n: string; p: V3; h: number; r?: number }[]> = {
  0: [{ n: 'bed_floor', p: [-3.6, 0, -3.2], h: 0.36, r: 0.2 }, { n: 'v_tiki', p: [4.6, 0, 4.4], h: 2.1 }, { n: 'barrel_small', p: [-4.3, 0, 4.7], h: 0.7 }],
  1: [{ n: 'barrel_large', p: [-4.2, 0, 4.4], h: 0.95 }, { n: 'bench', p: [1.6, 0, 4.2], h: 0.45, r: 0.1 }, { n: 'keg', p: [4.3, 0, 4.3], h: 0.7, r: -0.8 }],
  2: [{ n: 'trunk_medium_A', p: [-4.2, 0, -1.9], h: 0.7, r: L }, { n: 'bench', p: [1.4, 0, 4.2], h: 0.5, r: 0.1 }, { n: 'v_pots', p: [4.4, 0, 4.4], h: 0.9, r: -0.7 }],
  3: [{ n: 'cabinet_small_decorated', p: [-4.4, 0, 4.5], h: 1.0, r: L }, { n: 'keg_decorated', p: [4.15, 0, 4.25], h: 0.95, r: -1.2 }, { n: 'shield_round', p: [1.85, 2.6, -4.85], h: 0.8 }],
  4: [{ n: 'cabinet_medium_decorated', p: [-4.4, 0, -2.0], h: 1.1, r: L }, { n: 'cactus_medium_B', p: [2.1, 0, 4.3], h: 0.7 }, { n: 'rug_oval_A', p: [0.4, 0.07, 3.4], h: 0.06 }],
  5: [{ n: 'v_planter', p: [1.8, 0, 4.5], h: 0.6 }, { n: 'cactus_medium_B', p: [0.0, 0, 4.4], h: 0.7 }, { n: 'armchair', p: [4.1, 0, 0.9], h: 0.85, r: -L }],
  6: [{ n: 'v_planter', p: [0.8, 0, 4.4], h: 0.65 }, { n: 'cargo_B_stacked', p: [4.3, 0, 4.5], h: 0.9 }, { n: 'cactus_small_A', p: [-3.3, 0, 4.6], h: 0.6 }],
};
