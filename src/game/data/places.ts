// Journeys (deed "explore"). Every trip builds a new scene: one of the era's lands, a weather, and five finds
// drawn from the era's store. The party has only a few strengths, so it must choose what to approach.
import type { StatKey } from '../types';
import { OBJ_EARLY } from './places-early';
import { OBJ_LATE } from './places-late';
import { THIRD } from './places-third';
import { MEDIEVAL_FINDS } from './voice-high';
import { OBJ_LIVE } from './places-live';

type Stats = Partial<Record<StatKey, number>>;
export type Harm = 'wound' | 'death' | 'loss' | 'shame';
export type Act = 'dig' | 'take' | 'talk' | 'fight' | 'chop' | 'look' | 'work' | 'fish' | 'sneak' | 'cheer';
export interface FindChoice {
  label: string; result: string;
  /** Amounts in stone-age money: the engine scales them with the era. */
  eff?: Stats; cost?: Stats; relic?: boolean;
  /** Everything the family owns goes in: multiplied on success, gone on failure. */
  stake?: number;
  risk?: { p: number; harm: Harm; result: string };
  act?: Act;
  /** Comes back years later: a line in the chronicle and its effect. */
  echo?: { text: string; eff: Stats };
}
/** [model, height, x, z, turn] around the find's own centre; the first part is the find itself. */
export type Part = [string, number, number?, number?, number?];
export interface Find { id: string; name: string; parts: Part[]; text: string; choices: FindChoice[];
  /** Uses an animated model from the era's pack; left out when the pack could not be loaded. */
  live?: boolean }
export interface Land { name: string; intro: string; ground: string; sky: [string, string]; sun: string; far: string[]; trees: string[]; small: string[]; way?: 'river' | 'road' | 'asphalt' }
export type Weather = 'clear' | 'fog' | 'storm' | 'fair';

export const WEATHER: Record<Weather, { name: string; desc: string; risk: number; steps: number }> = {
  clear: { name: 'Ясно', desc: '', risk: 1, steps: 0 },
  fog: { name: 'Туман', desc: 'Не видно, где опасно', risk: 1.1, steps: 0 },
  storm: { name: 'Непогода', desc: 'Сил меньше, риск выше', risk: 1.25, steps: -1 },
  fair: { name: 'Лёгкая дорога', desc: 'Сил больше', risk: 0.9, steps: 1 },
};

const KAY_T = ['tree_1_a', 'tree_2_a', 'tree_3_a', 'tree_4_a', 'tree_1_b'];
export const LANDS: Land[][] = [
  [
    { name: 'Мамонтова река', intro: 'Три дня идти. Река. Кости. Чужой дым.', ground: '#7f9a4a', sky: ['#bfe0ee', '#eaf3dc'], sun: '#fff0cf', far: ['mountain_A_grass_trees', 'mountain_B', 'hills_A_trees', 'mountain_B_grass_trees'], trees: ['tree_4_a', 'tree_4_b', 'tree_bare_1_a'], small: ['rock_1_a', 'rock_2_b', 'grass_2_d', 'bush_4_a'], way: 'river' },
    { name: 'Холодный перевал', intro: 'Ветер кусать. Камень скользкий. Следы большие.', ground: '#a9b3b0', sky: ['#c3d3e4', '#eef2f4'], sun: '#eaf2ff', far: ['mountain_B', 'mountain_C', 'mountain_A'], trees: ['tree_bare_2_a', 'tree_bare_2_c', 'tree_dead_medium'], small: ['rock_1_e', 'rock_1_j', 'rock_2_e', 'rock_3_a'] },
    { name: 'Рыжий лес', intro: 'Лист красный, жёлтый. Тихо. Кто-то смотреть.', ground: '#b58a45', sky: ['#f4c890', '#fbe9c8'], sun: '#ffd9a0', far: ['hills_A_trees', 'mountain_A', 'hills_B_trees'], trees: ['tree_pine_orange_large', 'tree_pine_yellow_large', 'tree_pine_orange_medium'], small: ['rock_1_p', 'pumpkin_orange', 'grass_1_c', 'rock_2_h'] },
  ],
  [
    { name: 'Деревня у брода', intro: 'Чужая деревня. Дома из глины. Люди менять товар.', ground: '#93a64a', sky: ['#b9dcf0', '#f3efd4'], sun: '#fff0cc', far: ['hills_A_trees', 'hills_C_trees', 'mountain_A_grass_trees'], trees: KAY_T, small: ['grass_2_d', 'bush_1_a', 'rock_1_a', 'v_flowers'], way: 'river' },
    { name: 'Сухая долина', intro: 'Земля жёлтая. Пить хотеть. Вдали пальма.', ground: '#d8b56a', sky: ['#f2cf95', '#fbeccb'], sun: '#ffe0a8', far: ['mountain_B', 'hill_single_A', 'mountain_C'], trees: ['tree_3_a', 'tree_3_c', 'tree_bare_1_a'], small: ['rock_1_e', 'cactus_medium_A', 'rock_2_b', 'grass_1_c'], way: 'road' },
    { name: 'Болотный край', intro: 'Вода стоять. Лягушка кричать. Тропа узкая.', ground: '#6f8a56', sky: ['#a9c4b4', '#dfe8cf'], sun: '#e8f0d0', far: ['hills_B_trees', 'hills_C_trees', 'hill_single_B'], trees: ['tree_2_e', 'tree_dead_large', 'tree_4_c'], small: ['waterplant_A', 'waterplant_B', 'grass_2_d', 'rock_2_e'], way: 'river' },
  ],
  [
    { name: 'Гавань', intro: 'И пришли они к морю, где корабли с пурпуром и стеклом.', ground: '#d3ba78', sky: ['#9fd3ef', '#f6ecd0'], sun: '#fff2d2', far: ['mountain_A_grass_trees', 'hill_single_A', 'mountain_C'], trees: ['tree_3_a', 'tree_3_c', 'tree_single_B'], small: ['rock_1_a', 'bush_3_a', 'grass_1_c'], way: 'river' },
    { name: 'Город на холмах', intro: 'И увидели они стены белые и дым над алтарями.', ground: '#a8ad5c', sky: ['#bcdcf2', '#fbf1d8'], sun: '#fff1cf', far: ['mountain_A_grass_trees', 'mountain_B_grass_trees', 'hills_A_trees'], trees: ['tree_single_A', 'tree_single_B', 'tree_3_a'], small: ['bush_1_a', 'rock_2_b', 'v_flowers'], way: 'road' },
    { name: 'Земля песков', intro: 'И шли они сорок дней, и солнце стояло над ними.', ground: '#e0b866', sky: ['#f5c07a', '#ffe9bd'], sun: '#ffd795', far: ['mountain_C', 'mountain_B', 'hill_single_B'], trees: ['tree_3_c', 'tree_bare_1_a', 'tree_bare_2_c'], small: ['cactus_medium_A', 'rock_1_e', 'cactus_medium_B', 'rock_3_a'] },
  ],
  [
    { name: 'Ярмарка у замка', intro: 'И пришли ходоки к замку сеньора, где о Петров день ярмарка.', ground: '#7ca14b', sky: ['#aed6f0', '#eef3d8'], sun: '#fff0cc', far: ['mountain_A_grass_trees', 'mountain_B_grass_trees', 'hills_A_trees'], trees: ['tree_single_A', 'tree_1_a', 'tree_4_a'], small: ['grass_2_d', 'bush_2_b', 'v_flowers', 'rock_1_a'], way: 'road' },
    { name: 'Чумная дорога', intro: 'В то лето мор прошёл здесь, и сёла стояли пусты.', ground: '#87895a', sky: ['#a6a9b4', '#d8d6c4'], sun: '#e4dcc8', far: ['mountain_B', 'hills_C_trees', 'mountain_C'], trees: ['tree_dead_large', 'tree_dead_medium', 'tree_bare_2_a'], small: ['gravestone', 'rock_2_e', 'grass_1_c', 'rubble_half'], way: 'road' },
    { name: 'Осенний тракт', intro: 'По осени шли обозы, и лес стоял в золоте.', ground: '#a98f45', sky: ['#f0c98f', '#faeccd'], sun: '#ffdca4', far: ['hills_B_trees', 'mountain_A', 'hills_A_trees'], trees: ['tree_pine_yellow_large', 'tree_pine_orange_large', 'tree_pine_yellow_medium'], small: ['pumpkin_yellow', 'pumpkin_orange', 'rock_1_j', 'trunk_small_B'], way: 'river' },
  ],
  [
    { name: 'Фабричный город', intro: 'Поезд привёз семью в город труб и гудков.', ground: '#8f8a72', sky: ['#c2bfb8', '#e9e2cf'], sun: '#ffe8c6', far: ['building_C_withoutBase', 'watertower', 'building_H_withoutBase', 'building_D_withoutBase'], trees: ['tree_single_B', 'tree_2_a'], small: ['box_A', 'barrel_small', 'rock_2_b', 'trash_A'], way: 'road' },
    { name: 'Рудничный край', intro: 'Газеты пишут: в горах нашли серебро. Едут все.', ground: '#a5854f', sky: ['#e0b98a', '#f5e6c8'], sun: '#ffdcae', far: ['mountain_B', 'mountain_C', 'mountain_A'], trees: ['tree_4_b', 'tree_bare_2_a', 'tree_4_a'], small: ['rock_3_a', 'resource_stone', 'rock_1_e', 'resource_lumber'], way: 'road' },
    { name: 'Порт эмигрантов', intro: 'Тысячи чемоданов. Пароход отходит в полдень.', ground: '#8d9a86', sky: ['#a9c6d8', '#e6ebe0'], sun: '#f4efdc', far: ['building_A_withoutBase', 'watertower', 'building_E_withoutBase'], trees: ['tree_single_A', 'tree_1_b'], small: ['box_A', 'pallet', 'crate_open', 'rock_1_a'], way: 'river' },
  ],
  [
    { name: 'Мегаполис', intro: 'Выходные в большом городе. Все вместе, без дел.', ground: '#7d9a62', sky: ['#a8d4f2', '#f2efe0'], sun: '#fff2d8', far: ['building_G_withoutBase', 'building_C_withoutBase', 'building_E_withoutBase', 'building_H_withoutBase'], trees: ['tree_1_b', 'tree_2_a', 'tree_2_c'], small: ['bush', 'grass_2_d', 'bush_2_b', 'v_flowers'], way: 'asphalt' },
    { name: 'Побережье', intro: 'Билеты по скидке. Море, песок и сомнительный отель.', ground: '#e6cb8a', sky: ['#8fd4f0', '#fff0cf'], sun: '#fff0c8', far: ['mountain_A_grass_trees', 'building_F_withoutBase', 'hills_A_trees'], trees: ['tree_3_a', 'tree_3_c', 'tree_1_b'], small: ['rock_1_a', 'cactus_small_A', 'bush_3_a'], way: 'river' },
    { name: 'Глухая глубинка', intro: 'Связи нет. Навигатор сдался час назад.', ground: '#86a052', sky: ['#c4dcec', '#f0f0da'], sun: '#fff0d0', far: ['hills_A_trees', 'mountain_B_grass_trees', 'hills_C_trees'], trees: KAY_T, small: ['v_bale', 'grass_2_d', 'rock_2_h', 'v_flowers'], way: 'asphalt' },
  ],
  [
    { name: 'Лунная база', intro: 'Стыковка завершена. Добро пожаловать на базу «Селена».', ground: '#9b9da6', sky: ['#0a1030', '#2a3566'], sun: '#eef2ff', far: ['mountain_A', 'mountain_B', 'mountain_C'], trees: ['rock_A', 'rock_B', 'structure_tall'], small: ['rocks_A', 'rocks_B', 'rock_single_A', 'rock_single_C'] },
    { name: 'Марс, сектор 7', intro: 'Пылевой фронт в 40 км. Рекомендация: поторопиться.', ground: '#c8703c', sky: ['#d98a5a', '#f2c79a'], sun: '#ffd0a4', far: ['mountain_C', 'mountain_B', 'mountain_A'], trees: ['rock_B', 'structure_low', 'rock_A'], small: ['rocks_B', 'rocks_A', 'rock_single_B', 'rock_single_E'] },
    { name: 'Экополис', intro: 'Город-сад 2,1 млн жителей. Шум: 0 дБ.', ground: '#5fae7a', sky: ['#8fe0ea', '#e6fbf0'], sun: '#f2fff4', far: ['windturbine_tall', 'basemodule_E', 'mountain_A_grass_trees', 'windturbine_low'], trees: ['tree_1_a', 'tree_2_e', 'tree_1_b'], small: ['bush_1_a', 'v_flowers', 'bush_2_b'], way: 'river' },
  ],
];

/** Everything that can be met: the era's dozen and the moving finds, three ways each. */
export const FINDS: Find[][] = [...OBJ_EARLY, ...OBJ_LATE].map((list, era) => [...list.map((f) => ({ ...f, choices: [...f.choices, THIRD[era][f.id]] })), ...OBJ_LIVE[era]].map((f) => {
  const v = era === 3 ? MEDIEVAL_FINDS[f.id] : undefined; if (!v) return f;
  return { ...f, name: v.t ?? f.name, text: v.x, choices: f.choices.map((c, i) => ({ ...c, label: v.c[i][0], result: v.c[i][1], ...(c.risk ? { risk: { ...c.risk, result: v.c[i][2] ?? c.risk.result } } : {}) })) };
}));
export const FIND = new Map(FINDS.flatMap((list, era) => list.map((f) => [`${era}:${f.id}`, f] as const)));
/** How dangerous the world is by era: the older, the wilder. */
export const ERA_DANGER = [1.4, 1.3, 1.2, 1.15, 1.05, 0.85, 0.95];
