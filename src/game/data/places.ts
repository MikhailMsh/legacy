// One place beyond the house per era, reached by a journey (deed "explore").
// The party arrives in a small diorama of its own and may look at two of its three spots.
import type { StatKey } from '../types';

type Stats = Partial<Record<StatKey, number>>;
export interface SpotChoice {
  label: string; result: string;
  eff?: Stats; cost?: Stats; relic?: boolean;
  risk?: { p: number; result: string; harm: 'wound' | 'death' | 'fine'; fine?: number };
}
export interface PlaceSpot { id: string; name: string; icon: string; p: [number, number]; text: string; choices: SpotChoice[] }
export interface PlaceProp { n: string; p: [number, number, number]; h: number; r?: number }
export interface Place { name: string; intro: string; ground: string; water?: [number, number, number, number]; props: PlaceProp[]; spots: PlaceSpot[] }

export const PLACES: Place[] = [
  { name: 'Мамонтова река', intro: 'Три дня идти. Река. Кости. Чужой дым.', ground: '#55663a', water: [-1, 3.4, 12, 2.2],
    props: [
      { n: 'bone_A', p: [-2.6, 0, -1.2], h: 0.5, r: 0.4 }, { n: 'bone_B', p: [-2.0, 0, -0.6], h: 0.5, r: 1.6 }, { n: 'skull', p: [-2.3, 0, -1.8], h: 0.7, r: 0.9 }, { n: 'bone_C', p: [-3.1, 0, -0.4], h: 0.4 },
      { n: 'torch', p: [2.4, 0, -1.6], h: 0.9 }, { n: 'rocks_A', p: [2.9, 0, -2.2], h: 0.5 }, { n: 'knife', p: [2.0, 0, -1.2], h: 0.25, r: 1 },
      { n: 'rock_3_c', p: [0.4, 0, -4.2], h: 2.6 }, { n: 'rock_3_h', p: [-1.4, 0, -4.6], h: 2.2 }, { n: 'rock_1_e', p: [1.9, 0, -4.4], h: 1.6 },
      { n: 'tree_bare_1_a', p: [-4.4, 0, 1.2], h: 2.6 }, { n: 'bush_1_a', p: [4.2, 0, 0.4], h: 0.8 }, { n: 'grass_2_b', p: [-0.6, 0, 1.4], h: 0.4 }, { n: 'tree_2_a', p: [4.4, 0, -3.4], h: 3 },
    ],
    spots: [
      { id: 'bones', name: 'Кости мамонта', icon: '🦴', p: [-2.4, -1.0], text: 'Кости. Много. Большой зверь умирать тут давно.', choices: [
        { label: 'Взять кость-оберег', result: 'Кость — оберег рода. Стоять на полке.', relic: true },
        { label: 'Строить из костей', result: 'Кости — крепкий каркас. Род знать новое.', eff: { wealth: 12, knowledge: 4 } },
      ] },
      { id: 'camp', name: 'Чужое кострище', icon: '🔥', p: [2.4, -1.4], text: 'Угли тёплые. Рядом — тонкие каменные ножи.', choices: [
        { label: 'Забрать ножи', result: 'Ножи острые. Хорошо резать.', eff: { wealth: 9 }, risk: { p: 0.35, result: 'Хозяева вернуться! Драка у костра.', harm: 'wound' } },
        { label: 'Смотреть, как сделано', result: 'Понять: бить камень надо тонко, под углом.', eff: { knowledge: 10 } },
      ] },
      { id: 'cave', name: 'Пещера с рисунками', icon: '🖐️', p: [0.6, -3.3], text: 'Чужие рисунки: олени, люди, звёзды.', choices: [
        { label: 'Оставить свой знак', result: 'Ладонь рода на камне. Все знать: мы были тут.', eff: { honor: 6, unity: 3 } },
        { label: 'Идти вглубь', result: 'В глубине — рисунок луны и счёт дней.', eff: { knowledge: 14 }, risk: { p: 0.3, result: 'В темноте — медведь!', harm: 'death' } },
      ] },
    ] },
  { name: 'Деревня у брода', intro: 'Чужая деревня. Дома из глины. Люди менять товар.', ground: '#6a7a40', water: [3.6, 0, 2, 12],
    props: [
      { n: 'building_home_A_red', p: [-2.8, 0, -2.6], h: 2.0, r: 0.4 }, { n: 'building_home_B_yellow', p: [0.2, 0, -3.6], h: 2.1, r: -0.2 }, { n: 'building_grain', p: [-3.6, 0, 0.6], h: 0.45, r: 1.2 },
      { n: 'building_well_yellow', p: [1.6, 0, 1.0], h: 1.4 }, { n: 'barrel_large', p: [-0.6, 0, 0.2], h: 0.7 }, { n: 'crates_stacked', p: [-1.2, 0, 0.6], h: 0.8, r: 0.5 },
      { n: 'plate_food_A', p: [-0.8, 0.7, 0.2], h: 0.15 }, { n: 'tree_1_a', p: [2.4, 0, -3.8], h: 2.8 }, { n: 'bush_2_b', p: [-4.4, 0, -2.4], h: 0.8 },
    ],
    spots: [
      { id: 'market', name: 'Торжище', icon: '🧺', p: [-0.9, 0.9], text: 'Менять соль, горшки, ткань. Шумно.', choices: [
        { label: 'Менять зерно на соль', result: 'Соль — еда жить дольше. Женщины учить новое.', cost: { wealth: 10 }, eff: { knowledge: 6, unity: 3 } },
        { label: 'Продать шкуры', result: 'Шкуры уйти. Мешок зерна прийти.', eff: { wealth: 16 } },
      ] },
      { id: 'elder', name: 'Старейшина', icon: '🧓', p: [-2.6, -1.4], text: 'Старый человек у огня. Знать всех в округе.', choices: [
        { label: 'Подарить подарок', result: 'Старейшина говорить про род хорошо. Везде.', cost: { wealth: 8 }, eff: { honor: 10 } },
        { label: 'Спросить совет', result: 'Старейшина учить считать луны. Сеять вовремя.', eff: { knowledge: 8 } },
      ] },
      { id: 'well', name: 'Колодец', icon: '💧', p: [1.6, 1.9], text: 'Глубокая яма. Вода чистая, холодная.', choices: [
        { label: 'Пить, набрать воды', result: 'Вода вкусная. Все довольные.', eff: { unity: 4 }, risk: { p: 0.25, result: 'Вода больная. Живот болеть долго.', harm: 'wound' } },
        { label: 'Смотреть, как копать', result: 'Род уметь копать колодец сам.', eff: { knowledge: 9 } },
      ] },
    ] },
  { name: 'Гавань', intro: 'И пришли они к морю, где корабли с пурпуром и стеклом.', ground: '#8a7a50', water: [0, 3.8, 14, 3],
    props: [
      { n: 'building_market_yellow', p: [-2.8, 0, -1.8], h: 1.4, r: 0.5 }, { n: 'building_tower_A_blue', p: [3.4, 0, -2.4], h: 3.4 }, { n: 'building_church_blue', p: [-0.4, 0, -3.8], h: 2.8, r: -0.1 },
      { n: 'barrel_small_stack', p: [1.2, 0, 1.6], h: 0.8 }, { n: 'cargo_A_stacked', p: [-1.6, 0, 1.6], h: 0.8, r: 0.3 }, { n: 'rope_bundle_a', p: [0.2, 0, 2.0], h: 0.3 },
    ],
    spots: [
      { id: 'ship', name: 'Корабль купца', icon: '⛵', p: [0.2, 2.4], text: 'У причала — корабль из дальних земель, полон стекла и пурпура.', choices: [
        { label: 'Купить стеклянный сосуд', result: 'Сосуд, прозрачный как вода, встал на полку рода.', cost: { wealth: 18 }, relic: true },
        { label: 'Наняться гребцом', result: 'Год в море — и кошель серебра.', eff: { wealth: 22 }, risk: { p: 0.25, result: 'Буря настигла корабль в открытом море.', harm: 'death' } },
      ] },
      { id: 'temple', name: 'Храм', icon: '🏛️', p: [-0.4, -2.2], text: 'Жрецы хранят свитки предков.', choices: [
        { label: 'Принести дар', result: 'Имя рода вписали на стене храма.', cost: { wealth: 12 }, eff: { honor: 12 } },
        { label: 'Читать свитки', result: 'Свитки открыли тайны чисел и звёзд.', eff: { knowledge: 14 } },
      ] },
      { id: 'lighthouse', name: 'Маяк', icon: '🗼', p: [3.0, -1.0], text: 'Огонь на башне ведёт корабли сквозь ночь.', choices: [
        { label: 'Подняться на башню', result: 'С высоты мир огромен. Род долго об этом говорил.', eff: { unity: 6 } },
        { label: 'Узнать, как горит огонь', result: 'Зеркало, масло и фитиль — простая мудрость.', eff: { knowledge: 10 } },
      ] },
    ] },
  { name: 'Ярмарка у замка', intro: 'И пришли ходоки к замку сеньора, где о Петров день ярмарка.', ground: '#4f6a36',
    props: [
      { n: 'building_castle_blue', p: [-1.2, 0, -3.6], h: 3.4 }, { n: 'building_tavern_green', p: [3.2, 0, -1.6], h: 2.2, r: -0.6 }, { n: 'building_church_blue', p: [-3.8, 0, 0.2], h: 2.6, r: 1.0 },
      { n: 'building_market_yellow', p: [1.2, 0, 2.2], h: 1.2, r: 2.6 }, { n: 'barrel_large', p: [2.2, 0, 0.4], h: 0.7 }, { n: 'lantern', p: [0.2, 0, 0.2], h: 0.5 }, { n: 'tree_4_a', p: [4.2, 0, 2.6], h: 2.6 },
    ],
    spots: [
      { id: 'castle', name: 'Замок сеньора', icon: '🏰', p: [-1.0, -1.6], text: 'Сеньор ныне принимает челобитные.', choices: [
        { label: 'Бить челом о милости', result: 'Сеньор милостив: род отныне под его рукою.', eff: { honor: 12 }, risk: { p: 0.3, result: 'Сеньор разгневался и наложил пеню.', harm: 'fine', fine: 15 } },
        { label: 'Предложить службу', result: 'Один из рода взят на службу. Жалованье щедро.', eff: { wealth: 18, honor: 4 } },
      ] },
      { id: 'tavern', name: 'Корчма', icon: '🍺', p: [2.2, -0.6], text: 'Пиво, песни, вести со всех земель.', choices: [
        { label: 'Слушать вести', result: 'Узнали, где ныне дорог хлеб и где дёшев.', eff: { knowledge: 10, wealth: 4 } },
        { label: 'Сыграть в кости', result: 'Удача! Кошель вдвое тяжелее.', eff: { wealth: 20 }, risk: { p: 0.5, result: 'Проиграли всё, что везли.', harm: 'fine', fine: 20 } },
      ] },
      { id: 'abbey', name: 'Обитель', icon: '📖', p: [-2.6, 1.2], text: 'Монахи переписывают книги при свечах.', choices: [
        { label: 'Пожертвовать', result: 'Всю зиму монахи молились за род.', cost: { wealth: 10 }, eff: { unity: 6, honor: 4 } },
        { label: 'Купить книгу', result: 'Тяжёлая книга в окладе легла на полку рода.', cost: { wealth: 16 }, relic: true },
      ] },
    ] },
  { name: 'Фабричный город', intro: 'Поезд привёз семью в город труб и гудков. Здесь делают будущее.', ground: '#5a564e',
    props: [
      { n: 'building_blacksmith_red', p: [-2.8, 0, -2.6], h: 1.8, r: 0.4 }, { n: 'watertower', p: [3.0, 0, -3.2], h: 3.4 }, { n: 'building_lumbermill_green', p: [0.4, 0, -3.8], h: 2.2 },
      { n: 'containers_A', p: [3.4, 0, 0.8], h: 0.35, r: 1.4 }, { n: 'crates_stacked', p: [-3.6, 0, 1.0], h: 0.9 }, { n: 'streetlight', p: [0.8, 0, 1.4], h: 2.2 },
      { n: 'road_straight', p: [-1, 0.01, 2.6], h: 0.05, r: Math.PI / 2 }, { n: 'road_straight', p: [1, 0.01, 2.6], h: 0.05, r: Math.PI / 2 },
    ],
    spots: [
      { id: 'factory', name: 'Фабрика', icon: '🏭', p: [-2.2, -1.0], text: 'Цеха, станки, смены по двенадцать часов.', choices: [
        { label: 'Наняться на смену', result: 'Год у станка — и сбережения в банке.', eff: { wealth: 20 }, risk: { p: 0.3, result: 'Несчастный случай у станка.', harm: 'wound' } },
        { label: 'Купить акции', result: 'Акции выросли. Род получил дивиденды.', cost: { wealth: 15 }, eff: { wealth: 32 }, risk: { p: 0.4, result: 'Акции обвалились. Вложение пропало.', harm: 'fine', fine: 0 } },
      ] },
      { id: 'station', name: 'Вокзал', icon: '🚂', p: [1.0, 2.2], text: 'Поезда во все концы страны.', choices: [
        { label: 'Съездить в столицу', result: 'Столица впечатлила. Новые знакомства.', cost: { wealth: 6 }, eff: { honor: 10, knowledge: 6 } },
        { label: 'Отправить письма родне', result: 'Дальняя родня ответила тёплыми письмами.', eff: { unity: 8 } },
      ] },
      { id: 'expo', name: 'Выставка изобретений', icon: '💡', p: [2.6, -1.6], text: 'Электричество, телефон, фонограф.', choices: [
        { label: 'Осмотреть всё', result: 'Голова кругом от новинок.', eff: { knowledge: 16 } },
        { label: 'Купить диковину', result: 'Диковина с выставки — на полке рода.', cost: { wealth: 20 }, relic: true },
      ] },
    ] },
  { name: 'Мегаполис', intro: 'Выходные в большом городе. Все вместе, без дел.', ground: '#4a524e',
    props: [
      { n: 'building_A_withoutBase', p: [-3.2, 0, -3.2], h: 2.4 }, { n: 'building_C_withoutBase', p: [-0.2, 0, -4.2], h: 2.8 }, { n: 'building_F_withoutBase', p: [3.4, 0, -3.0], h: 2.2 },
      { n: 'car_taxi', p: [-1.4, 0, 1.6], h: 0.7, r: Math.PI / 2 }, { n: 'trafficlight_A', p: [1.6, 0, 1.0], h: 1.8 }, { n: 'streetlight', p: [-3.6, 0, 1.2], h: 2.2 },
      { n: 'road_straight', p: [-1, 0.01, 1.6], h: 0.05, r: Math.PI / 2 }, { n: 'road_straight', p: [1, 0.01, 1.6], h: 0.05, r: Math.PI / 2 }, { n: 'tree_single_A', p: [3.8, 0, 2.6], h: 2.2 }, { n: 'tree_single_B', p: [2.8, 0, 3.4], h: 1.8 },
    ],
    spots: [
      { id: 'museum', name: 'Музей', icon: '🖼️', p: [-2.6, -1.2], text: 'Тут есть зал про старые времена.', choices: [
        { label: 'Найти свою эпоху', result: 'Нашли вещь, похожую на нашу реликвию. Мурашки.', eff: { unity: 8 } },
        { label: 'Сходить на лекцию', result: 'Лекция была огонь. Записали всё.', eff: { knowledge: 14 } },
      ] },
      { id: 'hub', name: 'Стартап-хаб', icon: '🚀', p: [0.4, -1.8], text: 'Ребята ищут инвесторов.', choices: [
        { label: 'Вложиться', result: 'Выстрелило! Доля выросла в разы.', cost: { wealth: 20 }, eff: { wealth: 45 }, risk: { p: 0.5, result: 'Стартап закрылся через полгода.', harm: 'fine', fine: 0 } },
        { label: 'Пойти на стажировку', result: 'Стажировка — и полезные знакомства.', eff: { knowledge: 8, honor: 6 } },
      ] },
      { id: 'park', name: 'Парк', icon: '🌳', p: [3.0, 2.2], text: 'Пикник, музыка, никаких экранов.', choices: [
        { label: 'Пикник всей семьёй', result: 'Впервые за годы смеялись все вместе.', eff: { unity: 10 } },
        { label: 'Сходить на концерт', result: 'Фото с артистом разлетелось по сети.', eff: { honor: 6, unity: 2 } },
      ] },
    ] },
  { name: 'Лунная база', intro: 'Стыковка завершена. Добро пожаловать на базу «Селена».', ground: '#7a7a80',
    props: [
      { n: 'basemodule_A', p: [-2.6, 0, -2.6], h: 2.0, r: 0.5 }, { n: 'lander_A', p: [2.8, 0, -1.8], h: 2.2, r: -0.4 }, { n: 'drill_structure', p: [0.2, 0, -3.8], h: 2.8 },
      { n: 'solarpanel', p: [-3.8, 0, 1.0], h: 1.0, r: 1.2 }, { n: 'solarpanel', p: [-3.0, 0, 2.2], h: 1.0, r: 1.2 }, { n: 'structure_low', p: [2.0, 0, 2.0], h: 1.2 }, { n: 'lights', p: [0.6, 0, 1.2], h: 1.4 },
      { n: 'rock_single_A', p: [4.2, 0, 1.0], h: 0.6 }, { n: 'rock_single_C', p: [-1.4, 0, 3.6], h: 0.5 },
    ],
    spots: [
      { id: 'lander', name: 'Посадочный модуль', icon: '🛸', p: [2.4, -0.4], text: 'Доступ к модулю открыт.', choices: [
        { label: 'Скачать данные', result: 'Данные скачаны: 4 терабайта истории полётов.', eff: { knowledge: 18 } },
        { label: 'Взять образец грунта', result: 'Образец лунного грунта — на полке рода.', relic: true },
      ] },
      { id: 'drill', name: 'Буровая', icon: '⛏️', p: [0.2, -2.0], text: 'Добыча гелия-3. Нужны вкладчики и вахтовики.', choices: [
        { label: 'Вложиться в добычу', result: 'Скважина богатая. Доход зачислен.', cost: { wealth: 25 }, eff: { wealth: 50 }, risk: { p: 0.35, result: 'Скважина пуста. Вложение списано.', harm: 'fine', fine: 0 } },
        { label: 'Работать вахтой', result: 'Вахта окончена. Оплата зачислена.', eff: { wealth: 24 }, risk: { p: 0.25, result: 'Разгерметизация скафандра. Пострадавший эвакуирован.', harm: 'wound' } },
      ] },
      { id: 'dome', name: 'Купол-сад', icon: '🌱', p: [-2.2, 0.6], text: 'Оранжерея под куполом. Земные яблони.', choices: [
        { label: 'Посадить дерево рода', result: 'Дерево рода растёт на Луне. Статус: принялось.', eff: { unity: 10, honor: 6 } },
        { label: 'Изучить системы', result: 'Схемы жизнеобеспечения записаны.', eff: { knowledge: 14 } },
      ] },
    ] },
];
