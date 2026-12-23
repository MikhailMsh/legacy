// Finds of the last three eras: industrial, modern, future.
import type { Find } from './places';

export const OBJ_LATE: Find[][] = [
  // ───────── 4. Индустриальная эпоха: газетно ─────────
  [
    { id: 'factory', name: 'Фабрика', parts: [['building_D_withoutBase', 3.6], ['barrel_small_stack', 0.8, 1.8, 0.9], ['box_A', 0.6, -1.6, 0.9]], text: 'Требуются рабочие! Смена двенадцать часов.', choices: [
      { label: 'Наняться на смену', result: 'Год у станка — и сбережения в банке.', eff: { wealth: 14 }, act: 'work', risk: { p: 0.35, harm: 'wound', result: 'Несчастный случай у станка.' } },
      { label: 'Поднять забастовку', result: 'Восьмичасовой день! О роде пишут газеты.', eff: { honor: 14 }, act: 'cheer', risk: { p: 0.4, harm: 'wound', result: 'Полиция разогнала толпу дубинками.' } }] },
    { id: 'bank', name: 'Банк', parts: [['building_G_withoutBase', 4], ['coin_stack_medium', 0.5, 1.6, 0.8]], text: 'Акции железной дороги! Только сегодня!', choices: [
      { label: 'Вложить всё в акции', result: 'Биржа ликует! Капитал вырос вдвое.', stake: 2.1, act: 'talk', risk: { p: 0.45, harm: 'loss', result: 'Чёрный вторник. Акции — обои.' } },
      { label: 'Открыть вклад', result: 'Скромно, но под процент.', cost: { wealth: 10 }, eff: { knowledge: 2 }, act: 'talk', echo: { text: 'Старый вклад в банке вырос. Нашли сберкнижку.', eff: { wealth: 20 } } }] },
    { id: 'station', name: 'Вокзал', parts: [['v_signalbox', 2.8], ['v_semaphore', 2.6, 1.9, 0.2]], text: 'Экспресс до столицы. Стоянка три минуты.', choices: [
      { label: 'Ехать в столицу', result: 'Столица впечатлила. Новые знакомства.', cost: { wealth: 5 }, eff: { honor: 9, knowledge: 6 }, act: 'look', risk: { p: 0.15, harm: 'loss', result: 'В толпе срезали кошелёк.' } },
      { label: 'Перевести стрелку', result: 'Предотвратили крушение! Награда от дороги.', eff: { honor: 12, wealth: 6 }, act: 'work', risk: { p: 0.35, harm: 'death', result: 'Поезд шёл быстрее расписания.' } }] },
    { id: 'expo', name: 'Выставка изобретений', parts: [['v_vandegraaff', 1.9], ['v_circuit', 0.4, 1.4, 0.7], ['v_wallphone', 1.2, -1.4, 0.4]], text: 'Электричество, телефон, фонограф. Просят не трогать.', choices: [
      { label: 'Потрогать', result: 'Волосы дыбом, зато всё понятно!', eff: { knowledge: 14 }, act: 'work', risk: { p: 0.3, harm: 'wound', result: 'Тысяча вольт. Просили же.' } },
      { label: 'Купить диковину', result: 'Диковина с выставки — на полке рода.', cost: { wealth: 14 }, relic: true, act: 'take' }] },
    { id: 'crane', name: 'Портовый кран', parts: [['v_crane', 4.4], ['pallet', 0.25, 1.4, 0.9], ['crate_open', 0.6, 1.4, 0.7]], text: 'Груз без хозяина висит третий день.', choices: [
      { label: 'Снять груз', result: 'Чай! Полтонны чая!', eff: { wealth: 18 }, act: 'work', risk: { p: 0.35, harm: 'wound', result: 'Трос лопнул.' } },
      { label: 'Сообщить в контору', result: 'Премия и рукопожатие директора.', eff: { honor: 7, wealth: 5 }, act: 'talk' }] },
    { id: 'steamer', name: 'Пароход', parts: [['v_fishingboat', 2.6], ['v_jetty', 0.6, 0, 1.7]], text: 'Непотопляемый, пишут газеты.', choices: [
      { label: 'Взять билет за океан', result: 'Письма с новой земли и первые доллары.', cost: { wealth: 8 }, eff: { wealth: 22, knowledge: 4 }, act: 'cheer', risk: { p: 0.3, harm: 'death', result: 'Газеты ошиблись.' } },
      { label: 'Проводить соседей', result: 'Обещали писать. Пишут!', eff: { unity: 6 }, act: 'cheer', echo: { text: 'Соседи, уплывшие за океан, прислали посылку.', eff: { wealth: 13, unity: 3 } } }] },
    { id: 'silver', name: 'Серебряный рудник', parts: [['building_mine_yellow', 2.5], ['wheelbarrow', 0.8, 1.6, 0.8], ['resource_stone', 0.6, -1.5, 0.7]], text: 'Участок свободен. Прежний владелец не вернулся.', choices: [
      { label: 'Застолбить', result: 'Жила! Про род пишут на первой полосе.', eff: { wealth: 22 }, act: 'dig', risk: { p: 0.4, harm: 'death', result: 'Рудничный газ. Канарейка молчала.' } },
      { label: 'Продавать лопаты', result: 'Богатеет тот, кто продаёт лопаты.', cost: { wealth: 6 }, eff: { wealth: 17 }, act: 'talk' }] },
    { id: 'barn', name: 'Ферма в долгах', parts: [['v_barn', 2.8], ['v_cow', 1.3, 2.0, 0.6], ['v_bale', 0.8, -1.8, 0.7]], text: 'Объявление: продаётся с молотка.', choices: [
      { label: 'Купить за бесценок', result: 'Хорошая земля. И чужие слёзы.', cost: { wealth: 10 }, eff: { wealth: 22, unity: -3 }, act: 'talk', echo: { text: 'Сын разорённого фермера вырос и не простил. Поджог сарая.', eff: { wealth: -12 } } },
      { label: 'Заплатить их долг', result: 'Фермер плакал и жал руки всем.', cost: { wealth: 9 }, eff: { honor: 12, unity: 3 }, act: 'talk', echo: { text: 'Фермер, спасённый от торгов, назвал сына в честь рода. И прислал урожай.', eff: { wealth: 16, honor: 4 } } }] },
    { id: 'oil', name: 'Нефтяное поле', parts: [['v_oildrum', 0.9], ['v_oildrum', 0.9, 0.9, 0.4], ['drill_structure', 3.2, -1.4, -0.7]], text: 'Земля пахнет керосином и деньгами.', choices: [
      { label: 'Бурить на всё', result: 'Фонтан! Чёрный, блестящий, наш.', stake: 2.3, act: 'dig', risk: { p: 0.55, harm: 'loss', result: 'Сухая скважина. И пустой счёт.' } },
      { label: 'Продать участок', result: 'Покупатель улыбался слишком широко.', eff: { wealth: 11 }, act: 'talk' }] },
    { id: 'hospital', name: 'Больница', parts: [['building_B_withoutBase', 3.4], ['bench', 0.6, 1.7, 0.9]], text: 'Доктор испытывает новую вакцину. Нужны добровольцы.', choices: [
      { label: 'Вызваться', result: 'Сработало! Доктор на обложке, мы — рядом.', eff: { knowledge: 10, honor: 7 }, act: 'talk', risk: { p: 0.35, harm: 'wound', result: 'Побочное действие.' } },
      { label: 'Читать у койки', result: 'Больные ждут каждую субботу.', eff: { unity: 5, honor: 4 }, act: 'talk' }] },
    { id: 'races', name: 'Ипподром', parts: [['v_horse', 1.8], ['fence_wood_straight', 0.7, 0, 1.0], ['flag_green', 1.6, 1.6, 0.4]], text: 'Фаворит — Буран. Но жокей подмигнул.', choices: [
      { label: 'Поставить всё на Бурана', result: 'Буран первый! Касса не верит глазам.', stake: 1.9, act: 'cheer', risk: { p: 0.45, harm: 'loss', result: 'Буран пришёл третьим.' } },
      { label: 'Записать в полицию жокея', result: 'Сговор раскрыт. Благодарность в газете.', eff: { honor: 8 }, act: 'talk', risk: { p: 0.25, harm: 'wound', result: 'Жокеи умеют бить.' } }] },
    { id: 'piano', name: 'Уличный концерт', parts: [['v_piano', 1.5], ['chair_stool_wood', 0.5, 0.9, 0.9]], text: 'Рояль посреди площади. Пианист пьян.', choices: [
      { label: 'Сыграть самим', result: 'Площадь пела до ночи.', eff: { unity: 8, honor: 4 }, act: 'work', risk: { p: 0.25, harm: 'shame', result: 'Публика требовала вернуть пьяного.' } },
      { label: 'Собирать в шляпу', result: 'Шляпа полна.', eff: { wealth: 10 }, act: 'cheer' }] },
  ],
  // ───────── 5. Новое время: разговорно ─────────
  [
    { id: 'museum', name: 'Музей', parts: [['building_A_withoutBase', 3.6], ['column', 1.6, 1.8, 0.9]], text: 'Тут есть зал про старые времена. И подозрительно знакомое копьё.', choices: [
      { label: 'Сказать, что копьё наше', result: 'Проверили — правда наше! Табличка с фамилией.', eff: { honor: 12, unity: 4 }, act: 'talk', risk: { p: 0.35, harm: 'shame', result: 'Охрана вывела под ручки. Видео уже в сети.' } },
      { label: 'Сходить на лекцию', result: 'Лекция была огонь. Записали всё.', eff: { knowledge: 12 }, act: 'look' }] },
    { id: 'hub', name: 'Стартап-хаб', parts: [['building_H_withoutBase', 4.2], ['v_desk', 0.8, 1.8, 0.9]], text: 'Ребята в худи ищут инвестора. Очень горят глаза.', choices: [
      { label: 'Вложить всё', result: 'Выстрелило! Доля выросла в разы.', stake: 2.5, act: 'talk', risk: { p: 0.55, harm: 'loss', result: 'Закрылись через полгода. Деньги сгорели.' } },
      { label: 'Пойти на стажировку', result: 'Кофе, созвоны и полезные знакомства.', eff: { knowledge: 9, honor: 4 }, act: 'work' }] },
    { id: 'taxi', name: 'Странное такси', parts: [['car_taxi', 1.2]], text: 'Водитель: «Знаю место, туристов туда не возят».', choices: [
      { label: 'Поехали', result: 'Лучший ужин в жизни. За копейки.', eff: { unity: 8, knowledge: 3 }, act: 'cheer', risk: { p: 0.35, harm: 'loss', result: 'И правда не возят. Телефоны и деньги забрали.' } },
      { label: 'Вызвать обычное', result: 'Скучно, зато доехали.', cost: { wealth: 3 }, eff: { unity: 4 }, act: 'talk' }] },
    { id: 'police', name: 'Полицейский кордон', parts: [['car_police', 1.2], ['box_A', 0.6, 1.8, 0.5]], text: 'Улицу перекрыли. Кто-то кричит из окна.', choices: [
      { label: 'Помочь', result: 'Вынесли соседку с котом. Медаль!', eff: { honor: 14 }, act: 'fight', risk: { p: 0.35, harm: 'wound', result: 'Обрушился балкон.' } },
      { label: 'Снимать на телефон', result: 'Два миллиона просмотров. Осадочек остался.', eff: { wealth: 10, honor: -3 }, act: 'look' }] },
    { id: 'food', name: 'Уличная еда', parts: [['v_stall', 2.2], ['trash_A', 0.8, 1.6, 0.6]], text: 'Очередь на полквартала. Запах — космос.', choices: [
      { label: 'Взять всё меню', result: 'Объелись и счастливы.', cost: { wealth: 4 }, eff: { unity: 9 }, act: 'take', risk: { p: 0.3, harm: 'wound', result: 'Шаурма победила.' } },
      { label: 'Купить франшизу', result: 'Теперь это наша очередь.', cost: { wealth: 14 }, eff: { knowledge: 2 }, act: 'talk', echo: { text: 'Франшиза с уличной едой раскрутилась. Капает каждый месяц.', eff: { wealth: 24 } } }] },
    { id: 'dig', name: 'Стройка', parts: [['v_excavator', 2.2], ['rubble_half', 0.6, 1.8, 0.7]], text: 'Экскаватор встал: в яме старинный клад.', choices: [
      { label: 'Прыгнуть в яму первыми', result: 'Успели! Реликвия вернулась в род.', relic: true, act: 'dig', risk: { p: 0.35, harm: 'wound', result: 'Стенка ямы поползла.' } },
      { label: 'Позвонить археологам', result: 'Четверть клада — нашедшим, по закону.', eff: { wealth: 11, honor: 5 }, act: 'talk' }] },
    { id: 'dish', name: 'Обсерватория', parts: [['v_telescope', 2.8]], text: 'Ночь открытых дверей. Телескоп поймал сигнал.', choices: [
      { label: 'Записать сигнал', result: 'Это спутник. Но подход к науке — класс.', eff: { knowledge: 14 }, act: 'work' },
      { label: 'Рассказать в эфире', result: 'Пришельцы! Рейтинги взлетели.', eff: { honor: 9 }, act: 'talk', risk: { p: 0.45, harm: 'shame', result: 'Это была микроволновка. Мемы на месяц.' } }] },
    { id: 'yacht', name: 'Яхта', parts: [['v_sailboat', 4.4], ['v_dock', 0.7, 0, 1.6]], text: 'Капитан без рубашки: «Шторм? Какой шторм?»', choices: [
      { label: 'Выйти в море', result: 'Дельфины, закат, общий чат лопнул от фото.', cost: { wealth: 5 }, eff: { unity: 12 }, act: 'cheer', risk: { p: 0.3, harm: 'death', result: 'Вот какой.' } },
      { label: 'Рыбачить с пирса', result: 'Поймали ужин и сгоревшие носы.', eff: { unity: 5, wealth: 3 }, act: 'fish' }] },
    { id: 'guitar', name: 'Музыкант в переходе', parts: [['v_guitar', 1.2], ['v_basket', 0.4, 0.9, 0.7]], text: 'Играет песню, которую пела прабабушка.', choices: [
      { label: 'Подпеть всей семьёй', result: 'Весь переход хлопал. Мурашки.', eff: { unity: 10 }, act: 'cheer' },
      { label: 'Стать его продюсером', result: 'Песня рода — в топе чартов!', cost: { wealth: 10 }, eff: { wealth: 24, honor: 6 }, act: 'talk', risk: { p: 0.45, harm: 'loss', result: 'Ушёл в монастырь с авансом.' } }] },
    { id: 'house', name: 'Заброшенная дача', parts: [['building_destroyed', 2.2], ['fence_broken', 0.9, 1.7, 0.7]], text: 'Дача прадеда. Крыши почти нет, чердак цел.', choices: [
      { label: 'Лезть на чердак', result: 'Письма, ордена и коробка фотографий!', eff: { unity: 7, honor: 5 }, relic: true, act: 'sneak', risk: { p: 0.35, harm: 'wound', result: 'Чердак был цел до нас.' } },
      { label: 'Продать участок', result: 'Там построят коттеджи.', eff: { wealth: 15, unity: -4 }, act: 'talk', echo: { text: 'На месте прадедовой дачи — чужой забор. Внуки спросили почему.', eff: { unity: -5 } } }] },
    { id: 'pc', name: 'Блошиный рынок', parts: [['v_pc', 0.9], ['v_tv', 0.8, 1.2, 0.3], ['v_typewriter', 0.4, -1.1, 0.6]], text: 'Старый компьютер с неизвестным кошельком внутри.', choices: [
      { label: 'Взломать кошелёк', result: 'Пароль — «12345». Там монеты!', cost: { wealth: 4 }, eff: { wealth: 25 }, act: 'work', risk: { p: 0.6, harm: 'loss', result: 'Пароль не «12345». Попытки кончились.' } },
      { label: 'Отреставрировать', result: 'Включился! Дети в восторге от пикселей.', eff: { knowledge: 8, unity: 4 }, act: 'work' }] },
    { id: 'deerroad', name: 'Олень на трассе', parts: [['v_deer', 1.9], ['car_hatchback', 1.2, 2.2, 0.5, 1]], text: 'Стоит в свете фар. Не уходит. За ним — ещё кто-то.', choices: [
      { label: 'Выйти и посмотреть', result: 'Оленёнок в канаве. Вытащили!', eff: { unity: 7, honor: 4 }, act: 'look', risk: { p: 0.28, harm: 'wound', result: 'Встречная не успела затормозить.' } },
      { label: 'Объехать', result: 'Все молчали до самого дома.', eff: { unity: -2, wealth: 3 }, act: 'sneak' }] },
  ],
  // ───────── 6. Будущее: системные сообщения ─────────
  [
    { id: 'lander', name: 'Посадочный модуль', parts: [['lander_A', 2.6], ['landingpad_large', 0.15, 0, 0]], text: 'Экипаж не отвечает. Шлюз открыт.', choices: [
      { label: 'Войти', result: 'Экипаж спал. Журнал полёта скопирован.', eff: { knowledge: 15 }, act: 'sneak', risk: { p: 0.35, harm: 'wound', result: 'Протокол защиты активирован.' } },
      { label: 'Снять топливо', result: 'Дейтерий: 40 кг. Право спасателя.', eff: { wealth: 18 }, act: 'work', risk: { p: 0.25, harm: 'shame', result: 'Право спасателя не подтверждено.' } }] },
    { id: 'drill', name: 'Буровая', parts: [['drill_structure', 3.4], ['cargo_A_stacked', 0.9, 1.7, 0.8]], text: 'Гелий-3. Требуются вкладчики и вахтовики.', choices: [
      { label: 'Вложить весь счёт', result: 'Скважина богатая. Баланс обновлён.', stake: 2.2, act: 'work', risk: { p: 0.45, harm: 'loss', result: 'Скважина пуста. Баланс: 0.' } },
      { label: 'Отработать вахту', result: 'Вахта окончена. Оплата зачислена.', eff: { wealth: 15 }, act: 'work', risk: { p: 0.25, harm: 'wound', result: 'Разгерметизация скафандра.' } }] },
    { id: 'dome', name: 'Купол-сад', parts: [['basemodule_E', 2.4], ['v_planter', 0.6, 2.0, 0.7]], text: 'Оранжерея. Земные яблони. Влажность 60%.', choices: [
      { label: 'Посадить дерево рода', result: 'Статус: принялось.', eff: { unity: 9, honor: 4 }, act: 'dig', echo: { text: 'Дерево рода под куполом дало первые яблоки.', eff: { unity: 7 } } },
      { label: 'Скопировать геном', result: 'Урожайность +300%. Лицензия: спорная.', eff: { knowledge: 9, wealth: 7 }, act: 'work', risk: { p: 0.25, harm: 'loss', result: 'Иск корпорации удовлетворён.' } }] },
    { id: 'rover', name: 'Старый марсоход', parts: [['v_rover', 1.6]], text: 'Модель 2021 года. Последнее сообщение: «Батарея садится, темнеет».', choices: [
      { label: 'Зарядить', result: 'Марсоход моргнул и поехал следом.', cost: { wealth: 5 }, eff: { unity: 7, knowledge: 5 }, act: 'work', echo: { text: 'Марсоход, которого зарядили, нашёл воду. Координаты — роду.', eff: { wealth: 18, knowledge: 6 } } },
      { label: 'Разобрать на детали', result: 'Антиквариат. Коллекционеры в очереди.', eff: { wealth: 16, unity: -3 }, act: 'work' }] },
    { id: 'dish', name: 'Радиотелескоп', parts: [['v_telescope', 3]], text: 'Входящий сигнал. Источник: не установлен.', choices: [
      { label: 'Ответить', result: 'Ответ принят. Они тоже семья.', eff: { knowledge: 12, honor: 9 }, act: 'talk', risk: { p: 0.35, harm: 'loss', result: 'Это был вирус. Счета обнулены на треть.' } },
      { label: 'Записать и молчать', result: 'Архив засекречен. Любопытство: 100%.', eff: { knowledge: 9 }, act: 'look' }] },
    { id: 'capsule', name: 'Капсула времени', parts: [['v_capsule', 1.8], ['rocks_A', 0.4, 1.4, 0.6]], text: 'Маркировка: «Открыть потомкам». Фамилия совпадает.', choices: [
      { label: 'Открыть', result: 'Голос прадеда: «Привет. Как вы там?»', eff: { unity: 11 }, relic: true, act: 'take', risk: { p: 0.25, harm: 'wound', result: 'Капсула была под давлением.' } },
      { label: 'Добавить своё послание', result: 'Срок хранения: 1000 лет.', eff: { honor: 6, unity: 5 }, act: 'talk' }] },
    { id: 'ufo', name: 'Неопознанный объект', parts: [['v_ufo', 1.4], ['v_crystals', 0.6, 1.7, 0.6]], text: 'Классификация: отсутствует. Дверь: приоткрыта.', choices: [
      { label: 'Зайти', result: 'Технология не земная. Чертежи — наши.', eff: { knowledge: 20 }, act: 'sneak', risk: { p: 0.45, harm: 'death', result: 'Объект улетел. С посетителем.' } },
      { label: 'Продать координаты', result: 'Три ведомства перебивали цену.', eff: { wealth: 17 }, act: 'talk' }] },
    { id: 'robot', name: 'Робот без хозяина', parts: [['v_robot', 1.8]], text: '«Я ищу семью. Обновления не требуются».', choices: [
      { label: 'Взять домой', result: 'Подключён к семейной сети. Шутит.', eff: { unity: 8, wealth: 6 }, act: 'talk', risk: { p: 0.25, harm: 'loss', result: 'Подключился и вывел средства.' }, echo: { text: 'Робот, которого взяли домой, ночью вынес ребёнка из дыма.', eff: { unity: 9 } } },
      { label: 'Сдать в центр', result: 'Вознаграждение начислено. Он махал рукой.', eff: { wealth: 11, unity: -3 }, act: 'talk' }] },
    { id: 'dog', name: 'Робопёс', parts: [['v_robotdog', 1.1], ['v_drone', 0.4, 1.3, 0.5]], text: 'Охраняет пустой склад 14 лет.', choices: [
      { label: 'Дать команду «свой»', result: 'Склад открыт. Хвост: активен.', eff: { wealth: 16 }, act: 'talk', risk: { p: 0.35, harm: 'wound', result: 'Команда не распознана.' } },
      { label: 'Снять с дежурства', result: '«Спасибо за службу». Робопёс лёг и выключился.', eff: { honor: 5, unity: 5 }, act: 'talk' }] },
    { id: 'gate', name: 'Кольцо перехода', parts: [['v_ringgate', 3]], text: 'Экспериментальный портал. Успешных тестов: 71%.', choices: [
      { label: 'Шагнуть', result: 'Андромеда, 3 минуты. Впечатления: загружены.', eff: { knowledge: 16, honor: 8 }, act: 'sneak', risk: { p: 0.35, harm: 'death', result: 'Тест не успешен.' } },
      { label: 'Отправить дрон', result: 'Дрон вернулся старше на 40 лет. Данные ценные.', cost: { wealth: 6 }, eff: { knowledge: 12 }, act: 'work' }] },
    { id: 'solar', name: 'Солнечная ферма', parts: [['solarpanel', 1.4], ['solarpanel', 1.4, 1.7, 0.2], ['roofmodule_solarpanels', 0.9, -1.8, 0.4]], text: 'Излишки энергии. Биржа открыта.', choices: [
      { label: 'Торговать энергией', result: 'Сделка закрыта. Прибыль зафиксирована.', cost: { wealth: 8 }, eff: { wealth: 21 }, act: 'work', risk: { p: 0.35, harm: 'loss', result: 'Солнечная буря. Рынок рухнул.' } },
      { label: 'Раздать соседям', result: 'Рейтинг доверия: +12.', eff: { honor: 10 }, act: 'talk' }] },
    { id: 'rocket', name: 'Последний рейс', parts: [['v_rocket', 5]], text: 'Старт через 10 минут. Свободно одно место.', choices: [
      { label: 'Лететь', result: 'Орбита достигнута. Земля маленькая и наша.', eff: { honor: 14, knowledge: 6 }, act: 'cheer', risk: { p: 0.3, harm: 'death', result: 'Связь потеряна на 73-й секунде.' } },
      { label: 'Уступить место', result: 'Врач колонии благодарит. Спасено: 212.', eff: { honor: 7, unity: 4 }, act: 'talk', echo: { text: 'Врач, которому уступили место в ракете, спас целую колонию. Имя рода — на куполе.', eff: { honor: 10 } } }] },
  ],
];
