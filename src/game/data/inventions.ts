import type { FocusKind, StatKey } from '../types';

/** What a finished invention actually changes in the simulation. Every kind below is applied in engine.ts. */
export type InventionEffect =
  | { t: 'gain'; focus: FocusKind; v: number }      // +v to that activity's yield every turn
  | { t: 'upkeep'; mult: number }                    // household food & upkeep cost
  | { t: 'mortality'; mult: number }                 // chance of death from illness and age
  | { t: 'crisis'; mult: number }                    // chance of a disaster in a turn
  | { t: 'birth'; mult: number }                     // chance of children being born
  | { t: 'finale'; ending?: 'stars' | 'earth' | 'immortal' | 'upload' } // the family's last work
  | { t: 'timegate' };                               // throws the family back to the modern age

export interface InventionDef {
  id: string;
  era: number;
  name: string;
  icon: string;        // glyph on the shelf and in the list
  desc: string;
  cost: number;        // Knowledge spent once
  wealth?: number;     // materials, spent once
  effects: InventionEffect[];
  /** The era's key discovery: humanity needs it (found by anyone) before the next era can begin. */
  key?: boolean;
  /** Only exists on the road the family takes after refusing to launch the AI. */
  branch?: boolean;
  needs?: string[];    // other inventions required first
}

const g = (focus: FocusKind, v: number): InventionEffect => ({ t: 'gain', focus, v });

export const INVENTIONS: InventionDef[] = [
  // 0 — Stone age
  { id: 'fire', era: 0, name: 'Огонь', icon: '🔥', cost: 0, desc: 'Основатель принёс в пещеру огонь и научился его беречь. С этого начинается история рода.', effects: [g('hearth', 1)] },
  { id: 'knife', era: 0, name: 'Кремнёвый нож', icon: '🔪', cost: 14, desc: 'Острый скол кремня в костяной рукояти: им режут мясо, шкуры и жилы.', effects: [g('craft', 2)] },
  { id: 'bow', era: 0, name: 'Лук и стрелы', icon: '🏹', cost: 22, wealth: 4, desc: 'Бить зверя издалека, не подходя к клыкам и рогам.', effects: [g('craft', 2), { t: 'mortality', mult: 0.94 }], needs: ['knife'] },
  { id: 'pot', era: 0, name: 'Глиняный горшок', icon: '🏺', cost: 20, desc: 'Обожжённая глина хранит зерно и воду. Еды хватает надольше.', effects: [{ t: 'upkeep', mult: 0.88 }] },
  { id: 'needle', era: 0, name: 'Костяная игла', icon: '🧵', cost: 18, desc: 'Сшитые шкуры греют лучше накинутых. Дети меньше болеют зимой.', effects: [{ t: 'mortality', mult: 0.9 }] },
  { id: 'farming', era: 0, name: 'Земледелие', icon: '🌾', cost: 40, key: true, desc: 'Зерно, брошенное в землю, возвращается колосом. Больше не нужно идти за стадом.', effects: [g('craft', 3)] },

  // 1 — First settlements
  { id: 'loom', era: 1, name: 'Ткацкий станок', icon: '🧶', cost: 30, wealth: 6, desc: 'Ткань вместо шкур. На ней можно торговать с соседями.', effects: [g('community', 2)] },
  { id: 'wheel', era: 1, name: 'Гончарный круг', icon: '⚱️', cost: 32, desc: 'Ровные сосуды за час вместо дня. Запасы хранятся дольше.', effects: [{ t: 'upkeep', mult: 0.9 }] },
  { id: 'irrigation', era: 1, name: 'Орошение', icon: '💧', cost: 42, wealth: 10, desc: 'Канавы от реки к полю. Засуха больше не губит урожай целиком.', effects: [g('craft', 3), { t: 'crisis', mult: 0.88 }], needs: ['wheel'] },
  { id: 'brick', era: 1, name: 'Кирпич-сырец', icon: '🧱', cost: 36, desc: 'Стены из обожжённых кирпичей держат и холод, и огонь.', effects: [{ t: 'mortality', mult: 0.9 }] },
  { id: 'writing', era: 1, name: 'Письменность', icon: '📜', cost: 55, key: true, desc: 'Знаки на глине помнят то, что забывают люди.', effects: [g('lore', 3)] },

  // 2 — Ancient world
  { id: 'bronze', era: 2, name: 'Бронзовый плуг', icon: '⚒️', cost: 48, wealth: 12, desc: 'Металл режет землю глубже дерева. Поле кормит больше людей.', effects: [g('craft', 3)] },
  { id: 'aqueduct', era: 2, name: 'Водопровод', icon: '⛲', cost: 58, wealth: 14, desc: 'Чистая вода по трубам. Мор приходит реже.', effects: [{ t: 'mortality', mult: 0.86 }] },
  { id: 'coin', era: 2, name: 'Монета', icon: '🪙', cost: 46, desc: 'Чеканный металл вместо мешков с зерном. Торговать проще и честнее.', effects: [g('community', 2), { t: 'upkeep', mult: 0.94 }] },
  { id: 'lever', era: 2, name: 'Рычаг и блок', icon: '🏗️', cost: 52, desc: 'Один человек поднимает то, что раньше поднимали пятеро.', effects: [g('craft', 2), g('hearth', 1)] },
  { id: 'chronicle', era: 2, name: 'Летопись рода', icon: '📖', cost: 72, key: true, desc: 'История семьи записана и будет переписываться каждым поколением.', effects: [g('lore', 2), g('hearth', 1)] },

  // 3 — Middle ages
  { id: 'mill', era: 3, name: 'Водяная мельница', icon: '🌀', cost: 64, wealth: 16, desc: 'Река мелет зерно, пока люди заняты другим делом.', effects: [g('craft', 4)] },
  { id: 'glasses', era: 3, name: 'Очки', icon: '👓', cost: 58, desc: 'Старики снова читают. Их знание не уходит раньше времени.', effects: [g('lore', 2)] },
  { id: 'compass', era: 3, name: 'Компас', icon: '🧭', cost: 62, desc: 'Караваны и корабли доходят до цели. Имя рода известно в дальних землях.', effects: [g('community', 3)] },
  { id: 'herbal', era: 3, name: 'Травник', icon: '🌿', cost: 56, desc: 'Книга трав и снадобий передаётся от матери к дочери.', effects: [{ t: 'mortality', mult: 0.9 }, { t: 'birth', mult: 1.08 }] },
  { id: 'clock', era: 3, name: 'Механические часы', icon: '🕰️', cost: 96, wealth: 10, key: true, desc: 'Шестерни отмеряют время. Механизм может работать за человека.', effects: [g('craft', 2), g('lore', 1)] },

  // 4 — Industrial era
  { id: 'steam', era: 4, name: 'Паровая машина', icon: '🚂', cost: 84, wealth: 20, desc: 'Пар крутит станки и колёса. Мастерская становится фабрикой.', effects: [g('craft', 4)] },
  { id: 'vaccine', era: 4, name: 'Прививка', icon: '💉', cost: 90, desc: 'Оспа больше не косит детей.', effects: [{ t: 'mortality', mult: 0.82 }] },
  { id: 'telegraph', era: 4, name: 'Телеграф', icon: '📡', cost: 80, wealth: 10, desc: 'Весть летит по проводу быстрее коня. Связи рода растут.', effects: [g('community', 3)] },
  { id: 'insurance', era: 4, name: 'Страхование', icon: '📑', cost: 76, desc: 'Пожар или крах больше не разоряют семью до нитки.', effects: [{ t: 'crisis', mult: 0.85 }] },
  { id: 'electricity', era: 4, name: 'Электричество', icon: '💡', cost: 124, wealth: 14, key: true, desc: 'Свет без огня и сила без пара. Мир меняется за одно поколение.', effects: [g('lore', 2), g('craft', 2)] },

  // 5 — Modern times
  { id: 'antibiotics', era: 5, name: 'Антибиотики', icon: '💊', cost: 104, desc: 'Раны и воспаления, что раньше убивали, лечатся за неделю.', effects: [{ t: 'mortality', mult: 0.85 }] },
  { id: 'conveyor', era: 5, name: 'Конвейер', icon: '⚙️', cost: 100, wealth: 24, desc: 'Работа разбита на простые шаги. Семейное дело производит вдвое больше.', effects: [g('craft', 4)] },
  { id: 'internet', era: 5, name: 'Сеть', icon: '🌐', cost: 110, desc: 'Ветви рода в разных городах снова говорят каждый день.', effects: [g('hearth', 2), g('community', 2)] },
  { id: 'computer', era: 5, name: 'Компьютер', icon: '💻', cost: 150, wealth: 20, key: true, desc: 'Машина, которая считает, помнит и учится.', effects: [g('lore', 4)] },

  // 6 — Future
  { id: 'fusion', era: 6, name: 'Термоядерный реактор', icon: '⚛️', cost: 140, wealth: 30, desc: 'Энергии хватает на всех. Дом почти ничего не стоит содержать.', effects: [{ t: 'upkeep', mult: 0.75 }] },
  { id: 'neuro', era: 6, name: 'Нейроинтерфейс', icon: '🧠', cost: 135, desc: 'Знание передаётся напрямую, от старших к младшим.', effects: [g('lore', 4)] },
  { id: 'ai', era: 6, name: 'Искусственный разум', icon: '🤖', cost: 160, key: true, desc: 'Разум, собранный из памяти всех поколений рода.', effects: [{ t: 'finale' }] },
  // Futures beyond the AI: open only if the family decides not to launch it
  { id: 'ark', era: 6, branch: true, name: 'Звёздный ковчег', icon: '🚀', cost: 170, wealth: 60, desc: 'Корабль поколений: семья, семена и полка реликвий летят к другой звезде.', effects: [{ t: 'finale', ending: 'stars' }] },
  { id: 'immortality', era: 6, branch: true, name: 'Ген бессмертия', icon: '🧬', cost: 160, wealth: 40, desc: 'Старость побеждена. Род больше не сменяет поколений — но что станет с наследием?', effects: [{ t: 'finale', ending: 'immortal' }] },
  { id: 'upload', era: 6, branch: true, name: 'Цифровое бессмертие', icon: '💾', cost: 150, desc: 'Сознания всех живых родичей переносятся в общий цифровой дом.', effects: [{ t: 'finale', ending: 'upload' }] },
  { id: 'gaia', era: 6, branch: true, name: 'Сад Земли', icon: '🌍', cost: 140, wealth: 30, desc: 'Машины отпущены, города зарастают садами. Род выбирает тихую жизнь на исцелённой планете.', effects: [{ t: 'finale', ending: 'earth' }] },
  { id: 'timegate', era: 6, branch: true, name: 'Машина времени', icon: '⏳', cost: 120, wealth: 30, desc: 'Опыт с временем. Говорят, им можно вернуться назад и прожить век иначе.', effects: [{ t: 'timegate' }] },
];

// Knowledge prices tuned by play-testing: a family that splits its time between activities finishes
// two or three inventions per era; one that studies hard finishes the whole era's list.
for (const d of INVENTIONS) d.cost = Math.round(d.cost * 0.55);
// The era's key discovery always comes last: it needs every other invention of its era first.
for (const d of INVENTIONS) if (d.key) d.needs = INVENTIONS.filter((x) => x.era === d.era && !x.key && !x.branch && x.cost > 0).map((x) => x.id);

export const INV = Object.fromEntries(INVENTIONS.map((i) => [i.id, i])) as Record<string, InventionDef>;
export const KEY_INVENTION = (era: number) => INVENTIONS.find((i) => i.era === era && i.key)!;

/** How many of an era's own inventions the family must finish before it is ready for the next era. */
export const PREP_INVENTIONS = 2; // kept for old saves; the key invention now implies the whole era's list

/** Words for the shelf and the inspector. */
export function effectText(e: InventionEffect, focusName: (f: FocusKind) => string, stat: (k: StatKey) => string, focusStat: Record<FocusKind, StatKey>): string {
  switch (e.t) {
    case 'gain': return `+${e.v} к «${focusName(e.focus)}» (${stat(focusStat[e.focus]).toLowerCase()}) каждые 10 лет`;
    case 'upkeep': return `пропитание дешевле на ${Math.round((1 - e.mult) * 100)}%`;
    case 'mortality': return `смертность ниже на ${Math.round((1 - e.mult) * 100)}%`;
    case 'crisis': return `беды случаются реже на ${Math.round((1 - e.mult) * 100)}%`;
    case 'birth': return `детей рождается больше на ${Math.round((e.mult - 1) * 100)}%`;
    case 'finale': return 'завершает историю рода';
    case 'timegate': return 'отправит семью назад, в Новое время';
  }
}
