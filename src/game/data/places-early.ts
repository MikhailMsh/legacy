// Finds of the first four eras: stone age, first settlements, ancient world, middle ages.
import type { Find } from './places';

export const OBJ_EARLY: Find[][] = [
  // ───────── 0. Каменный век: речь племени ─────────
  [
    { id: 'bones', name: 'Кости великана', parts: [['ribcage', 1.9], ['skull', 0.6, 1.3, 0.5, 0.6], ['bone_A', 0.5, -1.2, 0.8, 1]], text: 'Рёбра выше человека. Кто умирать тут? Кто его есть?', choices: [
      { label: 'Взять кость-оберег', result: 'Кость тёплая в руке. Стоять на полке рода.', relic: true, act: 'take', risk: { p: 0.25, harm: 'wound', result: 'Под костью — змея!' } },
      { label: 'Строить из костей', result: 'Кости крепкие. Шалаш не падать.', eff: { wealth: 10, knowledge: 3 }, act: 'work' }] },
    { id: 'camp', name: 'Чужое кострище', parts: [['v_tiki', 2.2, 0.8, -0.6], ['v_mat', 0.25, -0.5, 0.2, 0.6], ['resource_lumber', 0.6, 1.1, 0.6], ['torch', 0.9, -1.4, -0.7]], text: 'Угли тёплые. Хозяева близко. Рядом — тонкие ножи.', choices: [
      { label: 'Забрать ножи', result: 'Ножи острые! Уходить быстро.', eff: { wealth: 10 }, act: 'sneak', risk: { p: 0.35, harm: 'wound', result: 'Хозяева вернуться. Драка!' }, echo: { text: 'Чужое племя помнить украденные ножи. Прийти, забрать своё.', eff: { wealth: -6 } } },
      { label: 'Оставить мясо в дар', result: 'Утром у тропы — чужой подарок. Новые друзья.', cost: { wealth: 5 }, eff: { honor: 7 }, act: 'talk', echo: { text: 'Племя, которому оставили мясо, прийти с дарами.', eff: { wealth: 12 } } }] },
    { id: 'cave', name: 'Чёрная пещера', parts: [['v_cave', 2.6]], text: 'Темно. Дышать кто-то. Или это ветер?', choices: [
      { label: 'Идти вглубь', result: 'На стене луна и счёт дней. Понять время!', eff: { knowledge: 13 }, act: 'sneak', risk: { p: 0.32, harm: 'death', result: 'Это не ветер. Это лев.' } },
      { label: 'Ладонь на камень у входа', result: 'Красная ладонь. Все знать: род быть тут.', eff: { honor: 4, unity: 3 }, act: 'work' }] },
    { id: 'mammoth', name: 'Мамонт', parts: [['v_mammoth', 2.9]], text: 'Гора шерсти. Один. Старый. Еда на две зимы.', choices: [
      { label: 'Охотиться', result: 'Земля дрожать — и тихо. Мяса много-много!', eff: { wealth: 24, honor: 5 }, act: 'fight', risk: { p: 0.45, harm: 'death', result: 'Мамонт быстрее, чем думать.' } },
      { label: 'Идти за ним', result: 'Мамонт привести к соли и воде.', eff: { wealth: 7, knowledge: 5 }, act: 'sneak' }] },
    { id: 'bear', name: 'Медведь у ручья', parts: [['v_bear', 1.5], ['rock_1_e', 0.5, 1.2, 0.4]], text: 'Медведь ловить рыбу. Нас не видеть. Пока.', choices: [
      { label: 'Прогнать огнём', result: 'Медведь бояться огня. Рыба наша!', eff: { wealth: 13 }, act: 'fight', risk: { p: 0.4, harm: 'wound', result: 'Этот медведь огня не бояться.' } },
      { label: 'Смотреть, как ловить', result: 'Стоять тихо, бить лапой. Понять!', eff: { knowledge: 7 }, act: 'look', risk: { p: 0.12, harm: 'wound', result: 'Ветер сменить бок. Медведь учуять.' } }] },
    { id: 'wolf', name: 'Хромой волк', parts: [['v_wolf', 1.1]], text: 'Волк худой. Лапа больная. Рычать, но не уходить.', choices: [
      { label: 'Дать мясо', result: 'Волк есть из руки. Идти следом до дома.', cost: { wealth: 6 }, eff: { unity: 7 }, act: 'talk', risk: { p: 0.25, harm: 'wound', result: 'Голод сильнее дружбы. Укусить.' }, echo: { text: 'Волк, которого кормить когда-то, ночью поднять вой. Воры убежать.', eff: { wealth: 9, unity: 3 } } },
      { label: 'Забрать шкуру', result: 'Тёплая шкура. Глаза волка помнить долго.', eff: { wealth: 9, unity: -2 }, act: 'fight', risk: { p: 0.2, harm: 'wound', result: 'Стая быть рядом.' } }] },
    { id: 'log', name: 'Дерево через овраг', parts: [['v_log', 0.9], ['v_mushrooms', 0.35, 1.1, 0.9]], text: 'Старое дерево лежать, как тропа. Внизу камни.', choices: [
      { label: 'Перейти', result: 'На той стороне — ягоды, никто не рвать!', eff: { wealth: 12 }, act: 'sneak', risk: { p: 0.3, harm: 'wound', result: 'Кора мокрая. Нога скользить.' } },
      { label: 'Рубить на дрова', result: 'Дров на три луны.', eff: { wealth: 7 }, act: 'chop' }] },
    { id: 'shrooms', name: 'Грибное место', parts: [['v_mushrooms', 0.7], ['v_mushrooms', 0.45, 0.9, 0.7, 2]], text: 'Грибы! Красивые. Пахнуть странно.', choices: [
      { label: 'Есть сейчас', result: 'Вкусно! И видеть цвета, каких нет.', eff: { wealth: 6, knowledge: 6 }, act: 'take', risk: { p: 0.4, harm: 'wound', result: 'Живот крутить. Мир крутить.' } },
      { label: 'Дать сначала птице', result: 'Птица жить. Значит, можно. Умно!', eff: { knowledge: 8 }, act: 'look' }] },
    { id: 'nest', name: 'Большое гнездо', parts: [['v_nest', 0.6]], text: 'Яйца с голову ребёнка. Мать не видно.', choices: [
      { label: 'Взять все', result: 'Есть много дней!', eff: { wealth: 15 }, act: 'take', risk: { p: 0.45, harm: 'wound', result: 'Мать прилететь. Клюв как топор.' } },
      { label: 'Взять одно', result: 'Одно — нам. Другие — на потом.', eff: { wealth: 6, unity: 2 }, act: 'take' }] },
    { id: 'crystals', name: 'Блестящий камень', parts: [['v_crystals', 1.1]], text: 'Камень светить, как вода в луну.', choices: [
      { label: 'Отбить кусок', result: 'Камень-звезда теперь у рода.', relic: true, act: 'dig', risk: { p: 0.3, harm: 'wound', result: 'Осколок лететь в глаз.' } },
      { label: 'Менять у соседей', result: 'За блеск соседи дать всё!', eff: { wealth: 14, honor: 2 }, act: 'dig', risk: { p: 0.2, harm: 'shame', result: 'Соседи смеяться: простой камень.' } }] },
    { id: 'deer', name: 'Олень на поляне', parts: [['v_deer', 1.9], ['bush_1_a', 0.7, -1.2, 0.6]], text: 'Олень пить воду. Рога как дерево.', choices: [
      { label: 'Бросить копьё', result: 'Точно! Мясо, шкура, рога.', eff: { wealth: 14 }, act: 'fight', risk: { p: 0.25, harm: 'loss', result: 'Мимо. Копьё пропасть в реке.' } },
      { label: 'Рисовать его', result: 'Олень уйти. Рисунок остаться.', eff: { knowledge: 7, unity: 2 }, act: 'work' }] },
    { id: 'post', name: 'Череп на столбе', parts: [['post_skull', 2.2], ['bone_B', 0.4, 0.8, 0.5, 1.2]], text: 'Знак. Дальше — чужая земля. Или чужая могила.', choices: [
      { label: 'Идти дальше', result: 'За столбом — тайник чужого племени!', eff: { wealth: 16 }, act: 'sneak', risk: { p: 0.38, harm: 'death', result: 'Знак не врать.' } },
      { label: 'Поклониться', result: 'Чужие видеть. Чужие уважать.', eff: { honor: 8 }, act: 'talk' }] },
  ],
  // ───────── 1. Первые поселения ─────────
  [
    { id: 'market', name: 'Торжище', parts: [['v_stall', 2.2], ['v_basket', 0.6, 1.4, 0.6], ['crate_open', 0.6, -1.3, 0.7]], text: 'Менять соль, горшки, ткань. Шумно.', choices: [
      { label: 'Менять зерно на соль', result: 'Соль — еда жить дольше. Женщины учить новое.', cost: { wealth: 8 }, eff: { knowledge: 6, unity: 4 }, act: 'talk' },
      { label: 'Отдать всё на обмен', result: 'Обмен удачный! Идти домой с горой добра.', stake: 1.7, act: 'talk', risk: { p: 0.4, harm: 'loss', result: 'Меняла исчезнуть в толпе. Добра нет.' } }] },
    { id: 'hut', name: 'Дом старейшины', parts: [['v_hut', 2.6], ['v_calabash', 0.35, 1.5, 0.7]], text: 'Старый человек у огня. Знать всех в округе.', choices: [
      { label: 'Подарить подарок', result: 'Старейшина говорить про род хорошо. Везде.', cost: { wealth: 7 }, eff: { honor: 10 }, act: 'talk', echo: { text: 'Старейшина у брода вспомнить подарок и прислать людей на стройку.', eff: { wealth: 10, honor: 3 } } },
      { label: 'Спорить о земле', result: 'Старейшина уступить поле у реки.', eff: { wealth: 14 }, act: 'talk', risk: { p: 0.35, harm: 'shame', result: 'Старейшина сердиться. Вся деревня слышать.' } }] },
    { id: 'well', name: 'Колодец-журавль', parts: [['v_shaduf', 2.6]], text: 'Палка длинная, ведро, камень. Вода прийти сама!', choices: [
      { label: 'Пить, набрать воды', result: 'Вода вкусная. Все довольные.', eff: { unity: 5 }, act: 'take', risk: { p: 0.3, harm: 'wound', result: 'Вода больная. Живот болеть долго.' } },
      { label: 'Разобрать, понять', result: 'Камень тянуть вниз, ведро — вверх. Ясно!', eff: { knowledge: 11 }, act: 'work', risk: { p: 0.2, harm: 'loss', result: 'Сломать чужой колодец. Платить.' } }] },
    { id: 'pottery', name: 'Гончарня', parts: [['v_pottery', 2.2]], text: 'Печь дышать жаром. Горшки в ряд, ни один не кривой.', choices: [
      { label: 'Учиться у мастера', result: 'Мастер показать секрет: песок в глину.', cost: { wealth: 5 }, eff: { knowledge: 10 }, act: 'work' },
      { label: 'Заглянуть в печь', result: 'Горшок в печи звенеть! Мастер подарить.', eff: { wealth: 10 }, act: 'look', risk: { p: 0.35, harm: 'wound', result: 'Жар в лицо!' } }] },
    { id: 'sheep', name: 'Отара без пастуха', parts: [['v_sheep', 1.1], ['v_sheep', 0.95, 1.4, 0.8, 1.2], ['v_sheep', 0.9, -1.2, 0.9, -0.6]], text: 'Овцы бродить одни. Пастуха нет. Кровь на траве.', choices: [
      { label: 'Гнать домой', result: 'Своё стадо! Шерсть, молоко.', eff: { wealth: 18 }, act: 'work', risk: { p: 0.35, harm: 'death', result: 'То, что съесть пастуха, ждать рядом.' }, echo: { text: 'Родня пастуха узнать своих овец. Требовать назад.', eff: { wealth: -8, honor: -3 } } },
      { label: 'Искать пастуха', result: 'Пастух в яме, живой! Он не забыть.', eff: { honor: 9, unity: 2 }, act: 'look', echo: { text: 'Пастух, спасённый из ямы, привести роду ягнят.', eff: { wealth: 14 } } }] },
    { id: 'cow', name: 'Дикая корова', parts: [['v_cow', 1.5], ['v_bale', 0.8, 1.7, 0.5]], text: 'Рога, копыта, молоко. Смотреть недобро.', choices: [
      { label: 'Накинуть верёвку', result: 'Корова идти следом. Молоко каждый день!', eff: { wealth: 15 }, act: 'fight', risk: { p: 0.35, harm: 'wound', result: 'Рог в бок.' } },
      { label: 'Приманить травой', result: 'Долго, зато сама прийти.', cost: { wealth: 4 }, eff: { wealth: 11 }, act: 'talk' }] },
    { id: 'oven', name: 'Общая печь', parts: [['v_oven', 1.7]], text: 'Женщины печь хлеб. Запах идти до реки.', choices: [
      { label: 'Печь вместе', result: 'Свой хлеб! Рецепт — домой.', eff: { unity: 6, knowledge: 4 }, act: 'work' },
      { label: 'Взять, пока не видеть', result: 'Хлеб горячий, ноги быстрые.', eff: { wealth: 9 }, act: 'sneak', risk: { p: 0.45, harm: 'shame', result: 'Поймать! Смеяться вся деревня.' } }] },
    { id: 'cart', name: 'Брошенный воз', parts: [['v_haycart', 1.7]], text: 'Воз с сеном на тропе. Круглые ноги у него!', choices: [
      { label: 'Катить домой', result: 'Воз наш! Возить всё сразу.', eff: { wealth: 13, knowledge: 3 }, act: 'work', risk: { p: 0.25, harm: 'loss', result: 'Воз с горы — и в реку. С нашим мешком.' } },
      { label: 'Рисовать колесо', result: 'Круг, палка, круг. Запомнить навсегда.', eff: { knowledge: 10 }, act: 'look' }] },
    { id: 'boat', name: 'Лодка в камышах', parts: [['v_pirogue', 0.6], ['waterplant_B', 0.9, 1.4, -0.4], ['waterplant_A', 0.4, -1.5, 0.3]], text: 'Лодка целая. Весла нет. Туман на воде.', choices: [
      { label: 'Плыть на тот берег', result: 'Там рыба прыгать сама!', eff: { wealth: 16, knowledge: 3 }, act: 'fish', risk: { p: 0.35, harm: 'death', result: 'Лодка вернуться пустая.' } },
      { label: 'Ловить с берега', result: 'Рыбы на ужин и на завтра.', eff: { wealth: 7 }, act: 'fish' }] },
    { id: 'grave', name: 'Могила вождя', parts: [['gravemarker_A', 1.3], ['rocks_A', 0.35, 0.8, 0.5]], text: 'Холм свежий. Вождя класть с бронзой.', choices: [
      { label: 'Копать ночью', result: 'Бронза! Никто не видеть.', relic: true, act: 'dig', risk: { p: 0.4, harm: 'shame', result: 'Видеть все. Род проклинать.' }, echo: { text: 'Кто-то узнать бронзу из могилы вождя. Соседи отвернуться.', eff: { honor: -7 } } },
      { label: 'Положить цветы', result: 'Сын вождя смотреть. Сын вождя кланяться.', eff: { honor: 8, unity: 2 }, act: 'talk' }] },
    { id: 'wolves', name: 'Волчья тропа', parts: [['v_wolf', 1.1], ['v_wolf', 1.0, 1.5, -0.4, 0.8]], text: 'Волки следить за стадом. И за нами.', choices: [
      { label: 'Ставить капкан', result: 'Три шкуры. Стадо спать спокойно.', eff: { wealth: 13, honor: 3 }, act: 'work', risk: { p: 0.35, harm: 'wound', result: 'Волк умнее капкана.' } },
      { label: 'Обойти лесом', result: 'Долго, зато найти дикий мёд.', eff: { wealth: 5, unity: 3 }, act: 'sneak' }] },
    { id: 'field', name: 'Чужое поле', parts: [['building_grain', 0.5], ['fence_wood_straight', 0.7, 0, -1.3]], text: 'Колос тяжёлый, крупный. Не как у нас.', choices: [
      { label: 'Просить зерно на посев', result: 'Дать горсть. Горсть стать полем.', cost: { wealth: 5 }, eff: { knowledge: 5 }, act: 'talk', echo: { text: 'Зерно с чужого поля прижиться. Урожай втрое!', eff: { wealth: 18 } } },
      { label: 'Набить мешок', result: 'Мешок полный. Уходить тихо.', eff: { wealth: 14 }, act: 'sneak', risk: { p: 0.35, harm: 'wound', result: 'Хозяин с вилами.' } }] },
  ],
  // ───────── 2. Древний мир: торжественно, как миф ─────────
  [
    { id: 'ship', name: 'Корабль купца', parts: [['v_sailboat', 4.2], ['barrel_small_stack', 0.8, 1.6, 0.7]], text: 'У причала — корабль из дальних земель, полон стекла и пурпура.', choices: [
      { label: 'Доверить купцу всё', result: 'И вернулся корабль через три года, и удвоилось добро.', stake: 2, act: 'talk', risk: { p: 0.45, harm: 'loss', result: 'И взяло море корабль и всё, что было на нём.' } },
      { label: 'Наняться гребцом', result: 'Год в море — и кошель серебра.', eff: { wealth: 16 }, act: 'work', risk: { p: 0.28, harm: 'death', result: 'Буря настигла корабль в открытом море.' } }] },
    { id: 'temple', name: 'Святилище', parts: [['v_fountain', 2.8], ['v_pots', 0.8, 1.8, 0.6]], text: 'Вода здесь помнит имена богов.', choices: [
      { label: 'Принести дар', result: 'Имя рода вырезали на камне у воды.', cost: { wealth: 9 }, eff: { honor: 12 }, act: 'talk' },
      { label: 'Собрать монеты со дна', result: 'Никто не видел. Кроме богов.', eff: { wealth: 15 }, act: 'take', risk: { p: 0.35, harm: 'shame', result: 'Жрец видел тоже.' }, echo: { text: 'Люди помнят: род брал монеты из святилища. Беду приписали этому.', eff: { unity: -6 } } }] },
    { id: 'light', name: 'Маяк', parts: [['building_tower_B_yellow', 3.8]], text: 'Огонь на башне ведёт корабли сквозь ночь.', choices: [
      { label: 'Подняться на башню', result: 'И увидели они край земли, и дивились.', eff: { unity: 6, knowledge: 4 }, act: 'look', risk: { p: 0.18, harm: 'wound', result: 'Ступень раскрошилась под ногой.' } },
      { label: 'Узнать, как горит огонь', result: 'Зеркало, масло и фитиль — простая мудрость.', eff: { knowledge: 10 }, act: 'look' }] },
    { id: 'arcade', name: 'Торговый ряд', parts: [['v_arcade', 2.4]], text: 'Шёлк, перец, рабы и лжецы — всё под одной крышей.', choices: [
      { label: 'Торговаться до заката', result: 'Купец рвал бороду, но уступил.', cost: { wealth: 8 }, eff: { wealth: 18 }, act: 'talk', risk: { p: 0.3, harm: 'loss', result: 'Перец оказался песком.' } },
      { label: 'Выкупить пленника', result: 'Свободный человек поклялся в верности роду.', cost: { wealth: 12 }, eff: { honor: 9, unity: 4 }, act: 'talk', echo: { text: 'Выкупленный пленник стал богатым мужем и вернул долг сторицей.', eff: { wealth: 20 } } }] },
    { id: 'gate', name: 'Врата города', parts: [['v_gate', 3.4]], text: 'Стража берёт пошлину. Стража берёт и без пошлины.', choices: [
      { label: 'Назваться послами', result: 'И открыли им врата, и накрыли стол.', eff: { honor: 11 }, act: 'talk', risk: { p: 0.4, harm: 'loss', result: 'Обман раскрыт. Откуп велик.' } },
      { label: 'Заплатить и войти', result: 'В городе узнали цены на сто дней вперёд.', cost: { wealth: 6 }, eff: { knowledge: 10 }, act: 'talk' }] },
    { id: 'mudhouse', name: 'Дом писца', parts: [['v_mudhouse', 3], ['v_pots', 0.7, 1.8, 0.9]], text: 'Полки глиняных табличек до самой крыши.', choices: [
      { label: 'Переписать таблички', result: 'И открылись им числа и звёзды.', eff: { knowledge: 13 }, act: 'work' },
      { label: 'Купить табличку царя', result: 'Печать царя теперь хранит род.', cost: { wealth: 14 }, relic: true, act: 'take', risk: { p: 0.25, harm: 'loss', result: 'Глина ещё сырая. Подделка.' } }] },
    { id: 'camel', name: 'Караван', parts: [['v_camel', 2.3], ['v_camel', 2.1, 1.9, -0.5, 0.5], ['crate_open', 0.6, -1.2, 0.7]], text: 'Верблюды лежат. Погонщик ищет, кто поведёт дальше.', choices: [
      { label: 'Повести караван', result: 'И дошли они, и была им треть товара.', eff: { wealth: 20 }, act: 'work', risk: { p: 0.35, harm: 'death', result: 'Песок не отдаёт тех, кого взял.' } },
      { label: 'Расспросить о путях', result: 'Колодцы, звёзды, разбойники — всё на карте.', eff: { knowledge: 9 }, act: 'talk' }] },
    { id: 'lion', name: 'Лев на тропе', parts: [['v_lion', 1.5], ['rock_3_a', 1, 1.6, -0.6]], text: 'Царь зверей смотрит на людей без страха.', choices: [
      { label: 'Выйти на льва', result: 'И пел о том певец в трёх городах.', eff: { honor: 16, wealth: 6 }, act: 'fight', risk: { p: 0.5, harm: 'death', result: 'Песнь сложили, но печальную.' } },
      { label: 'Отдать ему козу', result: 'Лев взял и ушёл. Мудрый ход.', cost: { wealth: 7 }, eff: { unity: 4, knowledge: 4 }, act: 'sneak' }] },
    { id: 'crypt', name: 'Гробница', parts: [['crypt', 2.4], ['candle_triple', 0.4, 1.3, 0.9]], text: 'Печать цела. Надпись грозит вошедшему.', choices: [
      { label: 'Сломать печать', result: 'Золото! И холод, что не ушёл с ними.', eff: { wealth: 18 }, relic: true, act: 'dig', risk: { p: 0.45, harm: 'death', result: 'Плита упала за спиной.' }, echo: { text: 'Проклятие гробницы? В доме трижды гас огонь, и родня шепталась.', eff: { unity: -7 } } },
      { label: 'Прочесть надпись', result: 'Там имена царей и год великой воды.', eff: { knowledge: 9 }, act: 'look' }] },
    { id: 'chest', name: 'Сундук на берегу', parts: [['trunk_large_A', 1], ['v_rowboat', 0.7, 1.8, -0.5, 0.7]], text: 'Море вынесло. Замок ржавый. Лодка пробита.', choices: [
      { label: 'Сбить замок', result: 'Чаши, ткань и чьи-то письма.', eff: { wealth: 15 }, act: 'chop', risk: { p: 0.28, harm: 'wound', result: 'В сундуке ждала игла с ядом.' } },
      { label: 'Найти хозяина', result: 'Вдова узнала сундук и заплакала.', eff: { honor: 10 }, act: 'talk', echo: { text: 'Сын той вдовы стал судьёй и рассудил тяжбу в пользу рода.', eff: { honor: 6, wealth: 8 } } }] },
    { id: 'horse', name: 'Дикий конь', parts: [['v_horse', 1.9]], text: 'Никто ещё не сидел на нём.', choices: [
      { label: 'Объездить', result: 'И понёс он всадника быстрее ветра.', eff: { honor: 9, wealth: 8 }, act: 'fight', risk: { p: 0.4, harm: 'wound', result: 'Конь остался свободен.' } },
      { label: 'Продать табунщику место', result: 'Табунщик щедр за добрую весть.', eff: { wealth: 9 }, act: 'talk' }] },
    { id: 'crane', name: 'Стройка храма', parts: [['column', 2.6, -0.8, 0], ['column', 2.6, 0.9, 0], ['building_scaffolding', 1.4, 0, 1.0]], text: 'Сто человек тянут камень, и камень не идёт.', choices: [
      { label: 'Показать рычаг', result: 'Камень пошёл. Зодчий снял шапку.', eff: { honor: 9, knowledge: 5 }, act: 'work', risk: { p: 0.25, harm: 'wound', result: 'Канат лопнул.' } },
      { label: 'Наняться на сезон', result: 'Платят хлебом и медью.', eff: { wealth: 12 }, act: 'work' }] },
  ],
  // ───────── 3. Средневековье: летописный слог ─────────
  [
    { id: 'castle', name: 'Замок сеньора', parts: [['building_castle_blue', 4.2]], text: 'Сеньор ныне принимает челобитные.', choices: [
      { label: 'Бить челом о милости', result: 'Сеньор милостив: род отныне под его рукою.', eff: { honor: 13 }, act: 'talk', risk: { p: 0.35, harm: 'loss', result: 'Сеньор разгневался и наложил пеню.' } },
      { label: 'Предложить службу', result: 'Жалованье щедро, да служба опасна.', eff: { wealth: 16, honor: 3 }, act: 'fight', risk: { p: 0.2, harm: 'wound', result: 'В первом же дозоре ранен.' } }] },
    { id: 'tavern', name: 'Корчма', parts: [['building_tavern_green', 2.9], ['keg', 0.7, 1.7, 0.9]], text: 'Пиво, песни, вести со всех земель.', choices: [
      { label: 'Поставить всё на кости', result: 'Шестёрки! Кошель вдвое тяжелее.', stake: 2, act: 'cheer', risk: { p: 0.5, harm: 'loss', result: 'Проиграли всё, до последнего гроша.' } },
      { label: 'Слушать вести', result: 'Узнали, где ныне дорог хлеб и где дёшев.', eff: { knowledge: 8, wealth: 5 }, act: 'talk' }] },
    { id: 'abbey', name: 'Обитель', parts: [['building_church_blue', 3.4], ['grave_A', 0.7, 1.7, 0.7]], text: 'Монахи переписывают книги при свечах.', choices: [
      { label: 'Пожертвовать', result: 'Всю зиму монахи молились за род.', cost: { wealth: 8 }, eff: { unity: 7, honor: 4 }, act: 'talk', echo: { text: 'Монахи не забыли дара и приютили родича в мор.', eff: { unity: 5, honor: 4 } } },
      { label: 'Просить книгу на ночь', result: 'Переписали до рассвета, пальцы черны.', eff: { knowledge: 13 }, act: 'work', risk: { p: 0.22, harm: 'loss', result: 'Свеча упала на страницу. Платить.' } }] },
    { id: 'smith', name: 'Кузница', parts: [['building_blacksmith_red', 2.4], ['anvil', 0.6, 1.5, 0.9]], text: 'Кузнец ищет помощника. Прежний без руки.', choices: [
      { label: 'Встать к мехам', result: 'Подкова вышла ровна, и плата хороша.', eff: { wealth: 14, knowledge: 3 }, act: 'work', risk: { p: 0.3, harm: 'wound', result: 'Теперь ясно, где рука прежнего.' } },
      { label: 'Заказать клинок', result: 'Клинок лёг на полку рода.', cost: { wealth: 13 }, relic: true, act: 'talk' }] },
    { id: 'tourney', name: 'Турнир', parts: [['building_archeryrange_green', 2.4], ['target', 1.2, 1.7, 0.7], ['flag_red', 1.6, -1.7, 0.5]], text: 'Стрелки со всех земель. Приз — кубок.', choices: [
      { label: 'Стрелять', result: 'Стрела расщепила стрелу! Кубок наш.', eff: { honor: 14, wealth: 6 }, act: 'fight', risk: { p: 0.4, harm: 'shame', result: 'Стрела ушла в ложу сеньора.' } },
      { label: 'Биться об заклад', result: 'Чужой меткостью набили кошель.', cost: { wealth: 8 }, eff: { wealth: 20 }, act: 'cheer', risk: { p: 0.4, harm: 'loss', result: 'Поставили не на того.' } }] },
    { id: 'mill', name: 'Мельница', parts: [['building_windmill_red', 3.6], ['crate_open', 0.6, 1.5, 0.8]], text: 'Мельник продаёт пай. Говорят, с чёртом в доле.', choices: [
      { label: 'Купить пай', result: 'Мука пошла возами.', cost: { wealth: 12 }, eff: { knowledge: 3 }, act: 'talk', echo: { text: 'Пай в мельнице, купленный дедами, снова принёс доход.', eff: { wealth: 24 } } },
      { label: 'Спросить про чёрта', result: 'Чёрт оказался хитрым жёрновом. Срисовали.', eff: { knowledge: 10 }, act: 'look', risk: { p: 0.15, harm: 'shame', result: 'Мельник спустил собак.' } }] },
    { id: 'cryptm', name: 'Склеп у дороги', parts: [['shrine_candles', 1.8], ['gravestone', 0.9, 1.4, 0.4], ['fence_broken', 0.9, -1.6, 0.2]], text: 'Свечи горят, а сторожа нет.', choices: [
      { label: 'Войти', result: 'Перстень епископа! Господи, прости.', relic: true, act: 'sneak', risk: { p: 0.4, harm: 'wound', result: 'Сторож был. И не один.' } },
      { label: 'Помолиться', result: 'Полегчало на душе у всех.', eff: { unity: 8 }, act: 'talk' }] },
    { id: 'coffin', name: 'Чумной обоз', parts: [['wheelbarrow', 0.9], ['coffin', 0.6, 1.4, 0.3, 0.5], ['coffin', 0.6, -1.4, 0.5, -0.3]], text: 'Возница мёртв. В обозе — чужое добро.', choices: [
      { label: 'Взять добро', result: 'Сукно, медь, соль. Мыли неделю.', eff: { wealth: 20 }, act: 'take', risk: { p: 0.5, harm: 'death', result: 'На третий день — жар и чёрные пятна.' } },
      { label: 'Предать земле', result: 'Люди видели и запомнили.', eff: { honor: 10 }, act: 'dig', risk: { p: 0.15, harm: 'wound', result: 'Хворь всё же задела.' }, echo: { text: 'В округе помнят: этот род хоронил чужих в мор. Двери им открыты.', eff: { honor: 7, wealth: 6 } } }] },
    { id: 'mine', name: 'Старый рудник', parts: [['building_mine_yellow', 2.4], ['pickaxe', 0.8, 1.4, 0.8]], text: 'Крепь гнилая, а жила ещё блестит.', choices: [
      { label: 'Лезть в забой', result: 'Серебро! С кулак.', eff: { wealth: 22 }, act: 'dig', risk: { p: 0.42, harm: 'death', result: 'Гора вздохнула и села.' } },
      { label: 'Просеять отвал', result: 'По крупице, зато целы.', eff: { wealth: 8 }, act: 'dig' }] },
    { id: 'bridge', name: 'Мост разбойников', parts: [['building_bridge_A', 1.8], ['weaponrack', 1, 1.7, 0.7]], text: '«Кошелёк», — говорят из-под моста.', choices: [
      { label: 'Драться', result: 'Разбойники в реке, их казна — у рода.', eff: { wealth: 15, honor: 6 }, act: 'fight', risk: { p: 0.42, harm: 'death', result: 'Их было семеро.' } },
      { label: 'Заплатить', result: 'Главарь оказался земляком. Вернул половину.', cost: { wealth: 7 }, eff: { knowledge: 5, unity: 2 }, act: 'talk', echo: { text: 'Главарь с моста раскаялся и предупредил род о набеге.', eff: { unity: 5, wealth: 7 } } }] },
    { id: 'stallion', name: 'Рыцарский конь', parts: [['v_horse', 1.9], ['banner_shield_red', 1.4, 1.3, -0.4]], text: 'Конь под седлом, а рыцаря нет.', choices: [
      { label: 'Вернуть хозяину', result: 'Рыцарь обнял коня, потом нас.', eff: { honor: 12 }, act: 'talk', echo: { text: 'Рыцарь, чьего коня вернули, привёл дружину на помощь.', eff: { honor: 6, unity: 4 } } },
      { label: 'Продать на торгу', result: 'Барышник не спросил, чей.', eff: { wealth: 17 }, act: 'sneak', risk: { p: 0.35, harm: 'shame', result: 'Клеймо узнали на первом же торгу.' } }] },
    { id: 'cauldron', name: 'Знахарка', parts: [['v_cauldron', 1.2], ['v_mushrooms', 0.4, 1.2, 0.6], ['bottle_B_green', 0.4, -1.0, 0.6]], text: 'Котёл бурлит. «Пей, милый, хуже не станет».', choices: [
      { label: 'Выпить', result: 'Хворь ушла, силы вдвое!', eff: { unity: 5, wealth: 6 }, act: 'take', risk: { p: 0.35, harm: 'wound', result: 'Стало хуже, милый.' } },
      { label: 'Записать травы', result: 'Полынь, зверобой, кора ивы.', eff: { knowledge: 11 }, act: 'work' }] },
  ],
];
