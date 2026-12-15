import type { FocusKind, HeirloomId, StatKey, TraditionId, TraitId } from '../types';

export interface EraDef {
  name: string;
  short: string;
  epoch: string;
  intro: string;
  focusNames: Record<FocusKind, string>;
  focusDesc: Record<FocusKind, string>;
  mortality: number;
  knowledgeToNext: number; // knowledge needed (cumulative) to advance to next era
}

export const ERAS: EraDef[] = [
  {
    name: 'Каменный век', short: 'Пещера', epoch: '≈ 12 000 лет до н. э.',
    intro: 'Небольшая семья нашла укрытие под скалой. Огонь, шкуры и охота — вот всё, что у неё есть. Но с этого костра начнётся целая история.',
    focusNames: { hearth: 'Костёр', craft: 'Охота и сбор', lore: 'Наскальные рисунки', community: 'Тотем племени' },
    focusDesc: {
      hearth: 'Сидеть вместе у огня, беречь друг друга.',
      craft: 'Добывать мясо, шкуры и коренья.',
      lore: 'Запоминать и рисовать на камне всё, что узнали.',
      community: 'Говорить с соседними кланами, заслужить уважение.',
    },
    mortality: 1.45, knowledgeToNext: 40,
  },
  {
    name: 'Первые поселения', short: 'Деревня', epoch: '≈ 6 000 лет до н. э.',
    intro: 'Род осел на земле. Глиняные стены, первое поле, зерно в кувшинах. Люди учатся жить рядом друг с другом.',
    focusNames: { hearth: 'Глиняный очаг', craft: 'Поле и гончарный круг', lore: 'Знаки на табличках', community: 'Совет деревни' },
    focusDesc: {
      hearth: 'Беречь дом и семейный лад.',
      craft: 'Сеять зерно, лепить посуду, растить запасы.',
      lore: 'Записывать счёт зерна и наблюдать за звёздами.',
      community: 'Участвовать в делах деревни.',
    },
    mortality: 1.3, knowledgeToNext: 90,
  },
  {
    name: 'Древний мир', short: 'Полис', epoch: '≈ V век до н. э.',
    intro: 'Над морем выросли города из белого камня. Бронза, письмо, философы и легионы — мир стал огромным.',
    focusNames: { hearth: 'Жаровня', craft: 'Мастерская и торговля', lore: 'Свитки', community: 'Агора' },
    focusDesc: {
      hearth: 'Чтить домашних богов и держаться вместе.',
      craft: 'Торговать маслом, вином и бронзой.',
      lore: 'Читать, считать, спорить с мудрецами.',
      community: 'Говорить на площади, служить городу.',
    },
    mortality: 1.2, knowledgeToNext: 145,
  },
  {
    name: 'Средневековье', short: 'Дом', epoch: '≈ XIII век',
    intro: 'Фахверковый дом с каменным камином. Сеньоры, монастыри, ярмарки и турниры. Имя рода теперь значит многое.',
    focusNames: { hearth: 'Камин', craft: 'Мастерская', lore: 'Книги', community: 'Ворота и гости' },
    focusDesc: {
      hearth: 'Собирать семью за общим столом.',
      craft: 'Ремесло, ярмарки, гильдии.',
      lore: 'Переписывать книги и учиться грамоте.',
      community: 'Принимать гостей, служить сеньору, держать слово.',
    },
    mortality: 1.1, knowledgeToNext: 205,
  },
  {
    name: 'Индустриальная эпоха', short: 'Город', epoch: '≈ XIX век',
    intro: 'Пар, железо и гудки фабрик. Город растёт с каждым годом, а часы отмеряют новое, быстрое время.',
    focusNames: { hearth: 'Печь', craft: 'Верстак', lore: 'Библиотека', community: 'Клуб и газета' },
    focusDesc: {
      hearth: 'Беречь семью среди городской суеты.',
      craft: 'Работать, изобретать, вкладывать капитал.',
      lore: 'Учиться в гимназиях и университетах.',
      community: 'Участвовать в общественной жизни города.',
    },
    mortality: 0.85, knowledgeToNext: 270,
  },
  {
    name: 'Новое время', short: 'Квартира', epoch: '≈ XXI век',
    intro: 'Свет экранов, большие окна и шум мегаполиса. Род разбросан по миру, но дом всё ещё хранит его память.',
    focusNames: { hearth: 'Семейный ужин', craft: 'Работа и бизнес', lore: 'Компьютер', community: 'Сообщество' },
    focusDesc: {
      hearth: 'Находить время друг для друга.',
      craft: 'Строить карьеру и своё дело.',
      lore: 'Учиться, исследовать, создавать.',
      community: 'Помогать людям и быть на виду.',
    },
    mortality: 0.6, knowledgeToNext: 340,
  },
  {
    name: 'Будущее', short: 'Сфера', epoch: '≈ XXIII век',
    intro: 'Голограммы, синтезаторы и звёзды за окном. Человечество стоит на пороге нового пути — и род вместе с ним.',
    focusNames: { hearth: 'Сад памяти', craft: 'Синтезатор', lore: 'Голоархив', community: 'Сеть колоний' },
    focusDesc: {
      hearth: 'Сохранять тепло среди машин.',
      craft: 'Создавать и обменивать ресурсы.',
      lore: 'Исследовать всё, что известно человечеству.',
      community: 'Объединять людей Земли и колоний.',
    },
    mortality: 0.45, knowledgeToNext: 9999,
  },
];

export const STAT_NAMES: Record<StatKey, string> = {
  wealth: 'Достаток', knowledge: 'Знания', honor: 'Слава', unity: 'Единство',
};
export const STAT_DESC: Record<StatKey, string> = {
  wealth: 'Запас еды, вещей и денег — копится без предела. Каждые 10 лет семья съедает часть. Тратится в «Влиянии рода» (монета вверху) и на материалы изобретений.',
  knowledge: 'Накопленная мудрость рода — копится без предела. Тратится на изобретения (лампа вверху).',
  honor: 'Имя рода среди людей — копится без предела, но чем больше, тем труднее прибавлять. Тратится в «Влиянии рода»: союзы, покровители, мир с врагами.',
  unity: 'Сплочённость семьи в процентах. Чем ниже, тем чаще ссоры, уходы из дома и дети в чужом роду; у самого дна семья распадается.',
};

export const FOCUS_STAT: Record<FocusKind, StatKey> = {
  hearth: 'unity', craft: 'wealth', lore: 'knowledge', community: 'honor',
};
export const FOCUS_ORDER: FocusKind[] = ['hearth', 'craft', 'lore', 'community'];

export interface TraitDef { name: string; desc: string; focus?: FocusKind; mortality?: number }
export const TRAITS: Record<TraitId, TraitDef> = {
  strong: { name: 'Сильный', desc: 'Помогает в труде и охоте.', focus: 'craft' },
  skilled: { name: 'Умелый', desc: 'Золотые руки: ремесло приносит больше.', focus: 'craft' },
  wise: { name: 'Мудрый', desc: 'Знания даются легче.', focus: 'lore' },
  curious: { name: 'Любознательный', desc: 'Всё хочет понять. Знания растут быстрее.', focus: 'lore' },
  kind: { name: 'Добрый', desc: 'Сближает семью.', focus: 'hearth' },
  pious: { name: 'Набожный', desc: 'Чтит традиции и предков.', focus: 'hearth' },
  brave: { name: 'Храбрый', desc: 'Не боится риска, уважаем людьми.', focus: 'community' },
  proud: { name: 'Гордый', desc: 'Прибавляет славы, но с ним трудно ладить.', focus: 'community' },
  cunning: { name: 'Хитрый', desc: 'Умеет договариваться и торговать.', focus: 'craft' },
  hardy: { name: 'Крепкий', desc: 'Редко болеет, живёт дольше.', mortality: 0.6 },
  frail: { name: 'Болезненный', desc: 'Слабое здоровье.', mortality: 1.7 },
  restless: { name: 'Непоседа', desc: 'Тянется к дальним краям, может покинуть дом.' },
};
export const ALL_TRAITS = Object.keys(TRAITS) as TraitId[];
export const GOOD_TRAITS: TraitId[] = ['strong', 'skilled', 'wise', 'curious', 'kind', 'pious', 'brave', 'cunning', 'hardy'];

export interface HeirloomDef { name: string; desc: string }
export const HEIRLOOMS: Record<HeirloomId, HeirloomDef> = {
  spear: { name: 'Копьё основателя', desc: 'Кремнёвый наконечник на ясеневом древке. С ним основатель рода впервые вышел на охоту.' },
  fang: { name: 'Клык пещерного льва', desc: 'Оберег на кожаном шнурке. Говорят, он отводит беду от детей рода.' },
  painting: { name: 'Каменная летопись', desc: 'Плита с рисунками охоты и лицами предков. Её переносили из дома в дом.' },
  idol: { name: 'Глиняная Праматерь', desc: 'Маленькая фигурка матери-земли, вылепленная в первом поселении.' },
  sword: { name: 'Бронзовый меч', desc: 'Меч работы городского мастера. Зелёная патина хранит следы старых битв.' },
  scroll: { name: 'Свиток родословной', desc: 'Имена всех предков, записанные тушью. Его дописывает каждое поколение.' },
  banner: { name: 'Знамя с гербом', desc: 'Алое полотнище с гербом рода, дарованное за верную службу.' },
  chalice: { name: 'Серебряная чаша', desc: 'Из неё пьют на свадьбах и поминках рода.' },
  watch: { name: 'Карманные часы', desc: 'Латунные часы с гравировкой. Отсчитывают время рода уже много лет.' },
  photo: { name: 'Семейная фотография', desc: 'Первый снимок всей семьи. Лица строгие, но глаза улыбаются.' },
  guitar: { name: 'Старая гитара', desc: 'На ней играли песни, которые помнит весь род.' },
  crystal: { name: 'Кристалл памяти', desc: 'В нём хранятся голоса, лица и истории всех поколений рода.' },
};

export interface TraditionDef { name: string; desc: string; perTurn: Partial<Record<StatKey, number>> }
export const TRADITIONS: Record<TraditionId, TraditionDef> = {
  ancestors: { name: 'Почитание предков', desc: '+1 Единство и +1 Знания каждый ход.', perTurn: { unity: 1, knowledge: 1 } },
  feast: { name: 'Праздник урожая', desc: '+3 Единство, −1 Достаток каждый ход.', perTurn: { unity: 3, wealth: -1 } },
  hospitality: { name: 'Гостеприимство', desc: '+2 Слава каждый ход.', perTurn: { honor: 2 } },
  learning: { name: 'Грамотность', desc: '+3 Знания каждый ход.', perTurn: { knowledge: 3 } },
  craft: { name: 'Семейное ремесло', desc: '+3 Достаток каждый ход.', perTurn: { wealth: 3 } },
  valor: { name: 'Воинская доблесть', desc: '+2 Слава, +1 Достаток каждый ход.', perTurn: { honor: 2, wealth: 1 } },
  stories: { name: 'Сказители', desc: '+1 Знания, +2 Единство каждый ход.', perTurn: { knowledge: 1, unity: 2 } },
  mercy: { name: 'Милосердие', desc: '+3 Слава, −1 Достаток каждый ход.', perTurn: { honor: 3, wealth: -1 } },
  hearthkeepers: { name: 'Хранители очага', desc: '+2 Единство каждый ход.', perTurn: { unity: 2 } },
};

export const MAX_TRADITIONS = 4;
export const YEARS_PER_TURN = 10;
export const MIN_TURNS_IN_ERA = 6;
export const MAX_TURNS_IN_ERA = 9;
export const FINAL_ERA = 6;
export const FINALE_AFTER = 5;

export const FAMILY_NAMES = ['Сокола', 'Волка', 'Медведя', 'Ворона', 'Оленя', 'Огня', 'Дуба', 'Реки', 'Рыси', 'Камня'];

export const NAMES: { m: string[]; f: string[] }[] = [
  { m: ['Тарн', 'Ург', 'Корр', 'Брай', 'Гарм', 'Олек', 'Дран', 'Хорт', 'Вар', 'Кай', 'Ротт', 'Бэрк', 'Шон', 'Тур', 'Арг'], f: ['Ая', 'Ила', 'Нэя', 'Рена', 'Сайя', 'Тала', 'Мира', 'Вея', 'Уна', 'Лита', 'Кая', 'Эла', 'Шира', 'Дана', 'Оя'] },
  { m: ['Энки', 'Ашур', 'Беро', 'Нарам', 'Иддин', 'Урук', 'Тамир', 'Зимри', 'Габал', 'Эмеш', 'Лугаль', 'Шамаш'], f: ['Нинли', 'Шала', 'Ишта', 'Энна', 'Либа', 'Азу', 'Кира', 'Ниса', 'Тиамат', 'Белит', 'Иштар', 'Сабу'] },
  { m: ['Леонид', 'Филон', 'Дорион', 'Никий', 'Кассий', 'Ликург', 'Аристон', 'Тимон', 'Клеон', 'Евдокс', 'Мирон', 'Фемистокл'], f: ['Ксения', 'Дафна', 'Ирена', 'Феба', 'Хлоя', 'Лидия', 'Таис', 'Елена', 'Мелина', 'Каллиста', 'Аглая', 'Деметра'] },
  { m: ['Ярослав', 'Всеволод', 'Ратибор', 'Глеб', 'Остромир', 'Святогор', 'Добрыня', 'Владимир', 'Мстислав', 'Изяслав', 'Борис', 'Тихомир'], f: ['Мирослава', 'Ольга', 'Белослава', 'Агния', 'Злата', 'Любава', 'Ефросинья', 'Ярина', 'Забава', 'Василиса', 'Милана', 'Рогнеда'] },
  { m: ['Пётр', 'Николай', 'Фёдор', 'Аркадий', 'Савелий', 'Лев', 'Григорий', 'Илья', 'Константин', 'Матвей', 'Степан', 'Павел'], f: ['Анна', 'Варвара', 'Софья', 'Елизавета', 'Надежда', 'Вера', 'Лидия', 'Татьяна', 'Екатерина', 'Ольга', 'Мария', 'Наталья'] },
  { m: ['Максим', 'Артём', 'Тимур', 'Даниил', 'Егор', 'Марк', 'Кирилл', 'Никита', 'Роман', 'Денис', 'Глеб', 'Арсений'], f: ['Алиса', 'Полина', 'Ева', 'Дарья', 'Майя', 'Вероника', 'Ксения', 'Злата', 'Арина', 'София', 'Ульяна', 'Виктория'] },
  { m: ['Лиор', 'Орион', 'Север', 'Элиан', 'Ноэль', 'Арсен', 'Зенон', 'Кассиан', 'Таймир', 'Риан', 'Эон', 'Вирт'], f: ['Астра', 'Ника', 'Лея', 'Селена', 'Вега', 'Айра', 'Лиа', 'Нова', 'Ирида', 'Сайра', 'Элара', 'Юна'] },
];

/** The family's chain of discoveries. ERA_GOALS[e] is achieved when era e ends (it opens era e+1). */
export interface GoalDef { name: string; m: string; f: string; hint: string }
export const FIRST_DISCOVERY = 'Огонь';
export const ERA_GOALS: GoalDef[] = [
  { name: 'Земледелие', m: 'посадил первое зерно', f: 'посадила первое зерно', hint: 'род научится выращивать хлеб и осядет на земле' },
  { name: 'Письменность', m: 'начертил первые знаки', f: 'начертила первые знаки', hint: 'род научится записывать слова и счёт' },
  { name: 'Летопись рода', m: 'записал историю рода в книгу', f: 'записала историю рода в книгу', hint: 'история рода будет сохранена для потомков' },
  { name: 'Механизм', m: 'собрал первую машину', f: 'собрала первую машину', hint: 'род войдёт в век пара и железа' },
  { name: 'Электричество', m: 'зажёг первую электрическую лампу', f: 'зажгла первую электрическую лампу', hint: 'в доме появится свет без огня' },
  { name: 'Компьютер', m: 'собрал первый компьютер', f: 'собрала первый компьютер', hint: 'знания рода станут цифровыми' },
  { name: 'Искусственный разум', m: 'создал искусственный разум', f: 'создала искусственный разум', hint: 'последняя глава: создать разум, который расскажет историю рода' },
];

export const SURNAMES: Record<string, string> = { 'Сокола': 'Соколовы', 'Волка': 'Волковы', 'Медведя': 'Медведевы', 'Ворона': 'Вороновы', 'Оленя': 'Оленевы', 'Огня': 'Огнёвы', 'Дуба': 'Дубовы', 'Камня': 'Каменевы' };
/** Surnames earned by what the family was known for, when the clan name does not turn into one. */
export const DEED_SURNAMES: Record<string, [string, string]> = {
  craft: ['Кузнецовы', 'за славу лучших кузнецов и мастеров округи'], lore: ['Писаревы', 'за то, что в роду всегда были писари и книжники'],
  community: ['Головины', 'за то, что род всегда держал голову в общине'], hearth: ['Домовитовы', 'за крепкий и гостеприимный дом'],
};
export const genPlural = (p: string) => (p.endsWith('ые') ? p.slice(0, -2) + 'ых' : p.slice(0, -1) + 'ых');
export function surnameFromPlural(p: string, sex: 'm' | 'f') { return p.endsWith('ые') ? p.slice(0, -2) + (sex === 'm' ? 'ой' : 'ая') : sex === 'm' ? p.slice(0, -1) : p.slice(0, -1) + 'а'; }
/** «Сокола» → «Соколовы»: the clan name slowly becomes a family surname. */
export function surnamePlural(name: string): string {
  if (SURNAMES[name]) return SURNAMES[name];
  const n = name.trim();
  if (/[яь]$/.test(n)) return n.slice(0, -1) + 'евы';
  if (/[аоуыи]$/.test(n)) return n.slice(0, -1) + 'овы';
  return n + 'овы';
}
export function surnameOf(name: string, sex: 'm' | 'f'): string {
  const p = surnamePlural(name);
  if (p.endsWith('ые')) return p.slice(0, -2) + (sex === 'm' ? 'ой' : 'ая');
  return sex === 'm' ? p.slice(0, -1) : p.slice(0, -1) + 'а';
}
/** Title of the family in a given era. */
export function familyTitleFor(name: string, era: number): string {
  if (era <= 2) return `Род ${name}`;
  if (era === 3) return `Дом ${name}`;
  const p = surnamePlural(name);
  return `Семья ${p.endsWith('ые') ? p.slice(0, -2) + 'ых' : p.slice(0, -1) + 'ых'}`;
}
