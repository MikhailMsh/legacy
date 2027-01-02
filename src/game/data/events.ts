import { WISH_EVENTS } from './wishes';
import { CASUS } from './casus';
import { DAILY } from './daily';
import { OMENS } from './omens';
import { SAGAS_A, TALES_A } from './tales-a';
import { SAGAS_B, TALES_B } from './tales-b';
import { SAGAS_C, TALES_C } from './tales-c';
import { SAGAS_D, TALES_D } from './tales-d';
import { WORK_EVENTS } from './works';
import type { Effect, GameEventDef, StatKey, TraitId, HeirloomId, TraditionId } from '../types';

// Small helpers for concise data
const S = (k: StatKey, v: number): Effect => ({ t: 'stat', k, v });
const W = (v: number) => S('wealth', v);
const K = (v: number) => S('knowledge', v);
const H = (v: number) => S('honor', v);
const U = (v: number) => S('unity', v);
const TR = (id: TraitId, who: 'actor' | 'head' = 'actor'): Effect => ({ t: 'trait', who, id });
const L = (v: number, who: 'actor' | 'all' = 'actor'): Effect => ({ t: 'loyalty', who, v });
const HL = (id: HeirloomId): Effect => ({ t: 'heirloom', id });
const TD = (id: TraditionId): Effect => ({ t: 'tradition', id });
const F = (id: string, on = true): Effect => ({ t: 'flag', id, on });
const DIE = (cause: string, who: 'actor' | 'head' | 'random' = 'actor'): Effect => ({ t: 'death', who, cause });
const LEAVE: Effect = { t: 'leave', who: 'actor' };

// Text tokens: {actor} {head} {family}; {a:м|ж} gender of actor; {h:м|ж} gender of head
export const EVENTS: GameEventDef[] = [
  // ───────── Пролог (вызывается напрямую, не случайно) ─────────
  {
    id: 'first_fire', eras: [-1], once: true, actor: 'head',
    title: 'Первый огонь',
    text: 'Гроза. Волки выть. {actor} бежать в пещеру. Снаружи молния бить сосну — сосна гореть. Холодно. Темно. Решать сейчас.',
    choices: [
      { label: 'Нести горящую ветку в пещеру', effects: [K(6), U(6), TD('hearthkeepers'), F('fire')], result: 'Огонь в пещере! Волки бояться, не входить. Лапы тёплые, мясо горячее. УГА-БУГА!' },
      { label: 'Бить кремень, как молния', effects: [K(10), TR('curious'), F('fire')], result: 'Камень бить камень. Искра лететь! Огонь жить. Темнота бояться и уходить. УГА-БУГА!' },
      { label: 'Ждать утра в темноте', effects: [DIE('замёрз в тёмной пещере, так и не добыв огня', 'head')], result: 'Огонь снаружи гаснуть под дождём. Ночь длинная. {actor} не видеть утро.' },
    ],
  },

  {
    id: 'charcoal', eras: [-1],
    title: 'Уголь на камне',
    text: '{actor} брать уголь из костра. Чертить стену. Ещё чертить. На камне — олень. Как живой!',
    choices: [
      { label: 'Пусть рисовать', effects: [F('lore'), K(5), W(-3)], result: 'Стена помнить оленя. Голова забыть, стена не забыть. УГА-БУГА!' },
      { label: 'Стереть. Охота важнее', effects: [W(4)], result: 'Олень стёрт. Но уголь в костре есть всегда. Рисовать захотят снова.' },
    ],
  },
  {
    id: 'tribe', eras: [-1],
    title: 'Чужое племя',
    text: 'У реки чужие люди. Много. Копья. Смотреть на наш огонь.',
    choices: [
      { label: 'Ставить тотем, звать к огню', effects: [F('community'), H(6), W(-5)], result: 'Тотем стоять высоко. Чужие сидеть у огня, есть наше мясо. Теперь не чужие. УГА-БУГА!' },
      { label: 'Гнать их', effects: [H(-2), F('feud')], result: 'Чужие уходить. Но они вернуться. Не с миром.' },
    ],
  },
  // ───────────── Каменный век ─────────────
  {
    id: 'mammoth', eras: [0], once: true, actor: 'adult', cond: (s) => s.turn >= 2,
    title: 'Мамонты',
    text: '{actor} бежать к костру: в долине мамонты! Один зверь — еда до весны. Но зверь большой. Опасно.',
    choices: [
      { label: 'Охотиться самим', effects: [W(16), H(6)], result: 'Охота удача! Много мяса, много шкур. Соседи говорить: род смелый.',
        risk: { p: 0.2, label: 'Риск ранения', effects: [TR('frail'), W(-6)], result: 'Зверь бить охотника. {actor} ранен. Мясо есть, рана болеть всегда.' } },
      { label: 'Гнать зверя в болото', effects: [W(10), K(4)], result: 'Мамонт тонуть в болоте. Хитрость помнить. Учить молодых.' },
      { label: 'Не рисковать. Копать корни', effects: [W(3), U(4)], result: 'Все живые. Корни горькие. Живот ворчать, но молчать.' },
    ],
  },
  {
    id: 'cave_paint', eras: [0], once: true, actor: 'child',
    title: 'Рисунки на камне',
    text: '{actor} весь день рисовать углём: олени, охотники, костёр. И лица семьи.',
    choices: [
      { label: 'Хвалить. Рисовать вместе', effects: [K(6), HL('painting'), L(15), TR('curious')], result: 'Стена живая. Камень помнить род долго-долго.' },
      { label: 'Рисовать после работы', effects: [K(3), W(3)], result: 'Рисунки есть. Еда тоже есть.' },
      { label: 'Ругать: уголь не кормить', effects: [W(5), L(-20)], result: '{actor} стирать рисунки. Молчать у огня.' },
    ],
  },
  {
    id: 'stranger', eras: [0, 1], once: true,
    title: 'Чужак у костра',
    text: 'К огню вышел раненый чужак. Языка не знает. В руке — острый камень.',
    choices: [
      { label: 'Приютить, вылечить', effects: [W(-5), H(8), K(6), TD('hospitality')], result: 'Чужак окреп и научил делать тонкие лезвия. Гостеприимство стало обычаем рода.' },
      { label: 'Накормить и отпустить', effects: [W(-2), H(3)], result: 'На рассвете он ушёл. Камень оставил у огня.' },
      { label: 'Отобрать оружие, прогнать', effects: [W(6), H(-10), F('feud')], result: 'Чужак ушёл и поклялся отомстить. Такое помнят долго.' },
    ],
  },
  {
    id: 'fang', eras: [0], once: true, actor: 'adult',
    title: 'Пещерный лев',
    text: 'Лев идти к детям у ручья. {actor} бежать навстречу. Вернуться — в руке клык!',
    choices: [
      { label: 'Делать оберег роду', effects: [HL('fang'), U(6), TR('brave')], result: 'Клык на шнурке. Носить тот, кто защищать семью.' },
      { label: 'Менять соседям на шкуры', effects: [W(12), H(4)], result: 'Соседи дать много шкур. Рассказывать про льва долго.' },
    ],
  },
  {
    id: 'fire_keep', eras: [0], once: true, actor: 'member',
    title: 'Огонь гаснуть',
    text: 'Дождь три дня. Огонь почти умирать. {actor} закрывать угли собой всю ночь. Огонь жить!',
    choices: [
      { label: 'Сделать хранителем огня', effects: [TD('hearthkeepers'), L(15), U(5)], result: 'Теперь в роду всегда есть Хранитель очага.' },
      { label: 'Сказать спасибо у костра', effects: [U(4), L(8)], result: 'Семья помнить эту ночь.' },
    ],
  },
  {
    id: 'winter', eras: [0, 1], once: true,
    title: 'Долгая зима',
    text: 'Зима не кончается. Тропы под снегом, запасы тают.',
    choices: [
      { label: 'Делить поровну', effects: [W(-8), U(8)], result: 'Голодали все, но никого не бросили.' },
      { label: 'Сначала кормить добытчиков', effects: [W(-4), U(-6), H(3)], result: 'Добытчики приносили еду. Слабые затаили обиду.' },
      { label: 'Уйти на юг', effects: [W(-3), K(5), { t: 'flag', id: 'south', on: true }], result: 'Путь был тяжёлым, зато род узнал новые земли.',
        risk: { p: 0.25, label: 'Опасный путь', effects: [DIE('погиб в снежной буре', 'random'), { t: 'flag', id: 'south', on: true }], result: 'В пути род потерял одного из своих.' } },
    ],
  },

  // ───────────── Первые поселения ─────────────
  {
    id: 'first_field', eras: [1], once: true,
    title: 'Первое поле',
    text: 'Соседи больше не ходить за зверем. Они сажать зерно у реки. {head} смотреть на колосья. Думать.',
    choices: [
      { label: 'Сажать своё поле', effects: [W(12), TD('craft')], result: 'Урожай маленький. Но род узнать цену земле.' },
      { label: 'Остаться охотниками', effects: [W(5), H(5), TR('strong', 'head')], result: 'Охотники рода — лучшие в округе.' },
    ],
  },
  {
    id: 'clay_idol', eras: [1], once: true, actor: 'member',
    title: 'Глиняная мать',
    text: '{actor} лепить из глины фигурку. Мать-земля, толстая, улыбаться.',
    choices: [
      { label: 'Ставить у очага', effects: [HL('idol'), TD('ancestors'), U(4)], result: 'Мать-земля жить у огня. Ей — первое зерно каждый урожай.' },
      { label: 'Менять на торжище', effects: [W(10)], result: 'Фигурка — это хороший нож и мешок соли.' },
    ],
  },
  {
    id: 'border', eras: [1, 2], once: true,
    title: 'Спор о меже',
    text: 'Сосед сдвинул межевой камень и забрал полосу поля.',
    choices: [
      { label: 'На совет деревни', effects: [H(8), K(3)], result: 'Совет рассудил честно. Камень вернули.', req: { stat: ['honor', 15] } },
      { label: 'Предложить породниться', effects: [H(6), U(4), F('alliance')], result: 'Вместо спора — свадьба. Межу убрали совсем.', req: { single: true } },
      { label: 'Уступить ради мира', effects: [W(-5), U(3)], result: 'Земли меньше, врагов не больше.' },
      { label: 'Вернуть силой', effects: [W(4), H(-4), F('feud')], result: 'Камень на месте. Сосед затаил злобу.' },
    ],
  },
  {
    id: 'harvest', eras: [1, 2, 3], once: true,
    title: 'Щедрый урожай',
    text: 'Амбары полны как никогда.',
    choices: [
      { label: 'Праздник на всю округу', effects: [W(-8), H(10), TD('feast')], result: 'Гуляли три дня. Праздник стал ежегодным.' },
      { label: 'Всё в закрома', effects: [W(14)], result: 'Запасов хватит на годы.' },
    ],
  },
  {
    id: 'tally', eras: [1], once: true, actor: 'member',
    title: 'Знаки на глине',
    text: '{actor} чертить знаки на глине: этот — зерно, этот — овца.',
    choices: [
      { label: 'Учить знакам всех', effects: [K(10), TD('learning'), W(-3)], result: 'Род первый в округе считать и читать знаки.' },
      { label: 'Знать только главе', effects: [K(5), H(3)], result: '{head} теперь считать запасы всей деревни.' },
    ],
  },

  // ───────────── Древний мир ─────────────
  {
    id: 'bronze_sword', eras: [2], once: true,
    title: 'Бронзовый меч',
    text: 'Славный кузнец города готов выковать роду меч с узором волн на клинке.',
    choices: [
      { label: 'Заказать меч', effects: [W(-12), HL('sword'), H(8)], result: 'Меч воздвигли на стене. Отныне на нём приносят клятвы.' },
      { label: 'Вложить серебро в масло', effects: [W(8)], result: 'Корабль вернулся, и трюм его был полон прибыли.' },
    ],
  },
  {
    id: 'scribe_school', eras: [2, 3], once: true, actor: 'child',
    title: 'Школа писцов',
    text: 'Учитель зовёт {actor} в учение: знаки даются легко. Но учение дорогое.',
    choices: [
      { label: 'Отдать в учение', effects: [W(-8), K(12), TR('wise')], result: '{actor} читает свитки легко, как дышит.' },
      { label: 'Учить дома', effects: [K(4), L(6)], result: 'Медленно, зато дома.' },
      { label: 'Нужны руки в хозяйстве', effects: [W(6), L(-10)], result: '{actor} работает со взрослыми, но глядит в сторону города.' },
    ],
  },
  {
    id: 'genealogy', eras: [2, 3], once: true, actor: 'elder',
    title: 'Память старших',
    text: '{actor} помнит всех предков до основателя. Но память слабеет.',
    choices: [
      { label: 'Записать родословную', effects: [HL('scroll'), K(8), TD('ancestors')], result: 'Имена легли на свиток. Каждое поколение допишет своих.' },
      { label: 'Пусть живёт в песнях', effects: [U(6), TD('stories')], result: 'Песни выучили наизусть. В роду появились сказители.' },
    ],
  },
  {
    id: 'war_call', eras: [2, 3], once: true, actor: 'adult',
    title: 'Город зовёт',
    text: 'Враг у ворот. Каждый род должен дать воина. {actor} вызвал{a:ся|ась} первым.',
    choices: [
      { label: 'Отпустить в строй', effects: [H(12), TR('brave'), TD('valor')], result: '{actor} вернул{a:ся|ась} с победой. Доблесть — гордость рода.',
        risk: { p: 0.3, label: 'Риск гибели', effects: [DIE('пал в битве за город')], result: '{actor} пал{a:|а} в бою. Город поставил стелу павшим.' } },
      { label: 'Откупиться серебром', effects: [W(-10), H(-2)], result: 'Серебро взяли. Отказ запомнили.' },
    ],
  },
  {
    id: 'philosopher', eras: [2], once: true, actor: 'youth',
    title: 'Спор на агоре',
    text: 'Странник-философ спорил о душе. И на каждый довод {actor} давал{a:|а} ответ.',
    choices: [
      { label: 'Позвать его жить в доме', effects: [W(-6), K(12), TR('curious')], result: 'Каждый вечер в доме спорили о звёздах, числах и правде.' },
      { label: 'Проводить с почётом', effects: [K(3), H(3)], result: 'Философ ушёл, но о споре говорил весь город.' },
    ],
  },
  {
    id: 'plague', eras: [2, 3], once: true,
    title: 'Мор',
    text: 'В городе болезнь. Каждый день кого-то несут к кострам.',
    choices: [
      { label: 'Уехать в деревню', effects: [W(-10), U(4)], result: 'Переждали мор вдали.' },
      { label: 'Помогать больным', effects: [H(14), TD('mercy')], result: 'Город запомнил милосердие рода.',
        risk: { p: 0.4, label: 'Риск заражения', effects: [DIE('умер от мора, помогая больным', 'random')], result: 'Болезнь забрала одного из помогавших.' } },
      { label: 'Запереться дома', effects: [U(-4)], result: 'Месяцы за запертой дверью.',
        risk: { p: 0.2, label: 'Небольшой риск', effects: [DIE('умер от мора', 'random')], result: 'Болезнь всё же вошла в дом.' } },
    ],
  },

  // ───────────── Средневековье ─────────────
  {
    id: 'banner', eras: [3], once: true,
    title: 'Милость сеньора',
    text: 'Сеньор жалует роду герб — да принесёт глава присягу и служит ему верно.',
    choices: [
      { label: 'Принести присягу', effects: [HL('banner'), H(12), W(-4)], result: 'Над камином повесили алое знамя с гербом рода.' },
      { label: 'Остаться вольными', effects: [U(6), H(-2)], result: 'Род сберёг свою волю, хоть и без герба.' },
    ],
  },
  {
    id: 'chalice', eras: [3], once: true, actor: 'member',
    title: 'Чаша в колодце',
    text: 'Чистил {actor} старый колодец и обрёл серебряную чашу со стёртой надписью.',
    choices: [
      { label: 'Оставить в роду', effects: [HL('chalice'), U(4)], result: 'С тех пор из той чаши пьют на каждой свадьбе.' },
      { label: 'Отдать во храм', effects: [H(10), TR('pious')], result: 'Священник благословил род с амвона.' },
      { label: 'Продать ювелиру', effects: [W(15)], result: 'Серебро обратилось в звонкую монету.' },
    ],
  },
  {
    id: 'monastery', eras: [3], once: true, actor: 'youth',
    title: 'Зов обители',
    text: '{actor} просит отпустить в монастырь: там книги, коих нет нигде.',
    choices: [
      { label: 'Благословить', effects: [K(14), H(4), LEAVE], result: '{actor} стал{a:|а} переписчиком книг. Так пошла духовная ветвь рода.' },
      { label: 'Учиться, но жить дома', effects: [K(6), W(-4), TR('wise')], result: 'Каждое утро {actor} ходит в монастырскую книжницу.' },
      { label: 'Запретить', effects: [W(4), L(-18)], result: '{actor} покорил{a:ся|ась}, но обиду затаил{a:|а}.' },
    ],
  },
  {
    id: 'tourney', eras: [3], once: true, actor: 'youth',
    title: 'Турнир',
    text: 'Съехались в город рыцари. {actor} мечтает выйти на ристалище под цветами рода.',
    choices: [
      { label: 'Снарядить', effects: [W(-6), H(12), L(12), TR('brave')], result: '{actor} выбил{a:|а} из седла самого барона!',
        risk: { p: 0.25, label: 'Риск увечья', effects: [TR('frail')], result: 'Тяжёл был удар копья: {actor} долго не вставал{a:|а} с одра.' } },
      { label: 'Запретить', effects: [L(-12), W(3)], result: '{actor} смотрел{a:|а} на турнир из толпы.' },
    ],
  },
  {
    id: 'famine', eras: [3, 4], once: true,
    title: 'Неурожайный год',
    text: 'Град выбил посевы. У рода запасы есть, у соседей — нет.',
    choices: [
      { label: 'Открыть амбары', effects: [W(-12), H(14), TD('mercy')], result: 'Округа выжила. Род поминают в молитвах.', req: { stat: ['wealth', 12] } },
      { label: 'Продать втридорога', effects: [W(16), H(-14), F('greed')], result: 'Казна растёт. Соседи отводят глаза.' },
      { label: 'Затянуть пояса', effects: [W(-4), U(3)], result: 'Пережили год сами по себе.' },
    ],
  },
  {
    id: 'revenge', eras: [2, 3, 4, 5], once: true, cond: (s) => !!s.flags.feud,
    title: 'Старая вражда',
    text: 'Потомки давних врагов не забыли. Ночью у ворот снова факелы.',
    choices: [
      { label: 'Мир и выкуп', effects: [W(-10), H(6), F('feud', false), U(4)], result: 'Вражда кончилась пиром.' },
      { label: 'Дать отпор', effects: [H(8)], result: 'Враги отступили.',
        risk: { p: 0.3, label: 'Риск гибели', effects: [DIE('погиб в стычке с давними врагами', 'random')], result: 'В ночной стычке погиб один из рода.' } },
    ],
  },

  // ───────────── Индустриальная эпоха ─────────────
  {
    id: 'factory', eras: [4], once: true,
    title: 'Фабрика',
    text: 'Фабрикант предлагает выкупить семейную мастерскую. Взамен — доля в фабрике.',
    choices: [
      { label: 'Продать, войти в долю', effects: [W(20), U(-6)], result: 'Капитал рода вырос. Мастерская поколений стала складом.' },
      { label: 'Сохранить ремесло', effects: [W(4), TD('craft'), U(4)], result: 'Мастерская работает. Изделия рода дорожают.' },
    ],
  },
  {
    id: 'railway', eras: [4], once: true, actor: 'youth',
    title: 'Железная дорога',
    text: 'Через город пустили поезд. {actor} рвётся в столицу.',
    choices: [
      { label: 'Благословить в путь', effects: [H(5), K(5), LEAVE], result: '{actor} уехал{a:|а}. В столице растёт новая ветвь рода.' },
      { label: 'Уговорить остаться', effects: [U(3), L(-15)], result: '{actor} остал{a:ся|ась}. По вечерам слушает гудок поезда.' },
    ],
  },
  {
    id: 'watch', eras: [4], once: true, actor: 'adult',
    title: 'Первое жалованье',
    text: '{actor} получил{a:|а} первое жалованье. Хочет купить вещь на память.',
    choices: [
      { label: 'Часы с гравировкой', effects: [HL('watch'), W(-6), L(8)], result: 'На крышке — имя рода. Часы перейдут к старшему.' },
      { label: 'Положить в банк', effects: [W(8)], result: 'Проценты капают исправно.' },
    ],
  },
  {
    id: 'strike', eras: [4], once: true,
    title: 'Стачка',
    text: 'Рабочие требуют десятичасовой день. Роду надо выбрать сторону.',
    choices: [
      { label: 'За рабочих', effects: [H(10), W(-8)], result: 'По улицам несли портрет главы рода.' },
      { label: 'За хозяев', effects: [W(8), H(-8)], result: 'Хозяева позвали род в свой клуб.' },
      { label: 'В стороне', effects: [U(2)], result: 'Стачка прошла мимо дома.' },
    ],
  },
  {
    id: 'photo', eras: [4, 5], once: true,
    title: 'Фотограф',
    text: 'Приехал фотограф с ящиком на треноге. Снимок всей семьи — недёшево.',
    choices: [
      { label: 'Всех на снимок', effects: [HL('photo'), U(8), W(-4)], result: 'Вспышка! Семья осталась на карточке навсегда.' },
      { label: 'Не до того', effects: [W(3)], result: 'Фотограф уехал дальше.' },
    ],
  },
  {
    id: 'gymnasium', eras: [4, 5], once: true,
    title: 'Гимназия',
    text: 'Открылась гимназия и женские курсы. Дорого, но открывает все двери.',
    choices: [
      { label: 'Учить всех молодых', effects: [W(-10), K(14), TD('learning')], result: 'В роду появились инженеры, учителя и врачи.' },
      { label: 'Только старшего', effects: [W(-4), K(6)], result: 'Старший окончил с отличием.' },
      { label: 'Ремесло важнее', effects: [W(5)], result: 'Молодые пошли в мастерскую.' },
    ],
  },

  // ───────────── Новое время ─────────────
  {
    id: 'move_city', eras: [5], once: true,
    title: 'Переезд',
    text: 'Работа, учёба, движ — всё в мегаполисе. А здесь родовой дом.',
    choices: [
      { label: 'Переезжаем все', effects: [W(12), U(-6), K(4)], result: 'Новая квартира, огромные окна. Старый дом продали.' },
      { label: 'Остаёмся дома', effects: [U(8), H(4)], result: 'Род остался там, где его память.' },
    ],
  },
  {
    id: 'startup', eras: [5], once: true, actor: 'adult',
    title: 'Своё дело',
    text: '{actor} хочет вложить семейные деньги в свой стартап.',
    choices: [
      { label: 'Вложить всё', effects: [{ t: 'stake', mult: 2.2 }, H(6), L(10)], result: 'Стартап взлетел! Про род пишут в деловых новостях.', req: { stat: ['wealth', 10] },
        risk: { p: 0.45, label: 'Риск провала', effects: [{ t: 'stake', mult: 0 }], result: 'Стартап прогорел. Сбережений больше нет.' } },
      { label: 'Отговорить', effects: [L(-12), U(-2)], result: '{actor} остал{a:ся|ась} на старой работе. И затаил{a:|а} обиду.' },
    ],
  },
  {
    id: 'guitar', eras: [5], once: true, actor: 'youth',
    title: 'Песни по ночам',
    text: '{actor} ночами пишет песни. Говорит: это дело всей жизни.',
    choices: [
      { label: 'Поддержать', effects: [HL('guitar'), L(15), W(-5), H(5)], result: 'Первый концерт — полный зал. Гитара стала реликвией рода.' },
      { label: 'Пусть найдёт нормальную работу', effects: [W(6), L(-15)], result: '{actor} убрал{a:|а} гитару в шкаф.' },
    ],
  },
  {
    id: 'reunion', eras: [5, 6], once: true,
    title: 'Встреча рода',
    text: 'Ветви рода разбросаны по свету. Может, собрать всех?',
    choices: [
      { label: 'Большой праздник', effects: [U(12), W(-8), H(4)], result: 'Пришли все — даже те, кого не видели десятилетиями.' },
      { label: 'Созвониться по видео', effects: [U(3)], result: 'Сотня лиц на одном экране.' },
    ],
  },
  {
    id: 'archive', eras: [5], once: true,
    title: 'Коробки на чердаке',
    text: 'На чердаке нашли письма, дневники и рисунки нескольких поколений.',
    choices: [
      { label: 'Оцифровать всё', effects: [K(10), TD('ancestors')], result: 'История рода теперь у каждого в телефоне.' },
      { label: 'Отдать в музей', effects: [H(10)], result: 'В музее открыли выставку про род.' },
    ],
  },

  // ───────────── Будущее ─────────────
  {
    id: 'crystal', eras: [6], once: true,
    title: 'Кристалл памяти',
    text: 'Доступна запись памяти всех поколений в один кристалл.',
    choices: [
      { label: 'Записать', effects: [HL('crystal'), K(15)], result: 'Запись завершена. Кристалл звучит голосами предков.' },
      { label: 'Хранить память живой', effects: [U(10), TD('stories')], result: 'Принято. Истории рассказывают у огня. Огонь — голографический.' },
    ],
  },
  {
    id: 'longevity', eras: [6], once: true, actor: 'elder',
    title: 'Терапия долголетия',
    text: '{actor}: доступна терапия. +30 лет жизни. Цена: состояние рода.',
    choices: [
      { label: 'Оплатить', effects: [W(-15), TR('hardy'), L(15)], result: 'Терапия завершена. {actor} снова чувствует себя {a:молодым|молодой}.', req: { stat: ['wealth', 15] } },
      { label: 'Отказаться', effects: [U(6), H(3)], result: '{actor}: «Я прожил{a:|а} хорошую жизнь». Запрос закрыт.' },
    ],
  },
  {
    id: 'colony', eras: [6], once: true, actor: 'adult',
    title: 'Набор на Марс',
    text: 'Марсианская колония: набор поселенцев. {actor} — в списке добровольцев.',
    choices: [
      { label: 'Отпустить', effects: [H(10), K(6), LEAVE], result: 'Старт успешен. На Марсе — первая внеземная ветвь рода.' },
      { label: 'Просить остаться', effects: [U(6), L(-8)], result: '{actor} остаётся на Земле. Заявка отозвана.' },
    ],
  },


  // ───────────── Кризисы: хороших вариантов нет, выбираем меньшее зло ─────────────
  {
    id: 'raid', eras: [0, 1, 2, 3], crisis: true, weight: 1.4, cond: (s) => s.stats.honor < 35 || !!s.flags.feud,
    title: 'Набег',
    text: 'Ночью напали чужаки. Слабых не боятся — слабых грабят.',
    choices: [
      { label: 'Отдать часть запасов', effects: [W(-14), H(-3)], result: 'Ушли с добычей. Все живы, но беднее.' },
      { label: 'Драться', effects: [H(8), TD('valor')], result: 'Отбились! Соседи говорят о храбрости рода.',
        risk: { p: 0.45, label: 'Риск гибели', effects: [DIE('погиб, защищая дом', 'random')], result: 'Отбились, но заплатили кровью.' } },
      { label: 'Укрыться', effects: [W(-7), U(-6)], result: 'Дом разграбили. Все живы.' },
    ],
  },
  {
    id: 'house_fire', crisis: true, weight: 1, needsHeirloom: true,
    title: 'Пожар',
    text: 'Искра на кровле. Дом горит. Есть секунды.',
    choices: [
      { label: 'Спасать «{relic}»', effects: [W(-15)], result: 'Реликвию вынесли. Запасы сгорели.' },
      { label: 'Спасать запасы', effects: [W(-5), { t: 'loseHeirloom' }, U(-4)], result: 'Еду спасли. Реликвия сгорела.' },
    ],
  },
  {
    id: 'fever', crisis: true, weight: 1.2, actor: 'child',
    title: 'Поветрие',
    text: '{actor} в лихорадке. В округе уже умирают дети.',
    choices: [
      { label: 'Всё — лекарю', effects: [W(-12), L(10)], result: '{actor} выжил{a:|а}. Дом опустел, беда ушла.', req: { stat: ['wealth', 12] },
        risk: { p: 0.2, label: 'Лекарь не всесилен', effects: [DIE('умер от поветрия, несмотря на лекаря')], result: 'Лекарь не смог. {actor} не пережил{a:|а} лихорадку.' } },
      { label: 'Выхаживать самим', effects: [U(3)], result: 'Бессонные ночи не прошли даром.',
        risk: { p: 0.5, label: 'Риск смерти', effects: [DIE('умер от поветрия')], result: '{actor} не пережил{a:|а} лихорадку. Род скорбит.' } },
    ],
  },
  {
    id: 'drought', eras: [0, 1, 2, 3, 4], crisis: true, weight: 1,
    title: 'Засуха',
    text: 'Второй год без дождя. Колодцы пусты. Соседи просят хлеба.',
    choices: [
      { label: 'Делиться', effects: [W(-12), H(6)], result: 'Голодаем вместе. Соседи не забудут.' },
      { label: 'Закрыть амбары', effects: [W(-4), H(-10), F('greed')], result: 'Свои сыты. Соседи смотрят с ненавистью.' },
      { label: 'Искать воду', effects: [U(-8), K(4)], result: 'Скитались, но нашли родник.',
        risk: { p: 0.25, label: 'Риск гибели', effects: [DIE('не пережил долгого пути', 'random')], result: 'Дорога забрала одного из своих.' } },
    ],
  },
  {
    id: 'betrayal', eras: [0, 1, 2, 3, 4], crisis: true, weight: 2, actor: 'adult', cond: (s) => s.stats.unity < 40,
    title: 'Вор в доме',
    text: 'Ночью {actor} набил{a:|а} мешок общими запасами. Поймали у ворот.',
    choices: [
      { label: 'Отпустить с мешком', effects: [W(-12), LEAVE], result: '{actor} {a:ушёл|ушла} навсегда. С частью богатства рода.' },
      { label: 'Отобрать и наказать', effects: [L(-40), U(-6), H(-2)], result: 'Запасы вернули. Обида осталась.' },
      { label: 'Простить, поговорить', effects: [W(-6), L(25), U(4)], result: '{actor} плакал{a:|а} и клял{a:ся|ась} в верности.' },
    ],
  },
  {
    id: 'revolt', eras: [1, 2, 3, 4], crisis: true, weight: 3, once: true, cond: (s) => !!s.flags.greed,
    title: 'Бунт',
    text: 'Соседи помнят вашу жадность. У дома толпа с факелами.',
    choices: [
      { label: 'Откупиться', effects: [W(-18), F('greed', false), H(4)], result: 'Толпа разошлась. Долг оплачен.' },
      { label: 'Разогнать', effects: [H(-10), F('greed', false)], result: 'Разогнали. Имя рода стало проклятием.',
        risk: { p: 0.35, label: 'Риск гибели', effects: [DIE('погиб в стычке с бунтовщиками', 'random')], result: 'В давке погиб один из рода.' } },
    ],
  },
  {
    id: 'head_ill', crisis: true, weight: 1, actor: 'head', cond: (s) => s.year - s.characters[s.headId].birthYear >= 45,
    title: 'Глава слёг',
    text: '{actor} не встаёт неделю. Семья ждёт решения.',
    choices: [
      { label: 'Лучшего лекаря', effects: [W(-14)], result: '{actor} на ногах.', req: { stat: ['wealth', 14] },
        risk: { p: 0.15, label: 'Лекарь не всесилен', effects: [DIE('не оправился от болезни, несмотря на лекаря', 'head')], result: 'Лекарь развёл руками. {actor} так и не встал{a:|а}.' } },
      { label: 'Травы и покой', effects: [U(2)], result: '{actor} выкарабкал{a:ся|ась}.',
        risk: { p: 0.5, label: 'Риск смерти', effects: [DIE('не оправился от болезни', 'head')], result: '{actor} не встал{a:|а}. Роду нужен новый глава.' } },
    ],
  },
  {
    id: 'crop_fail', eras: [1, 2, 3, 4], crisis: true, weight: 1,
    title: 'Неурожай',
    text: 'Саранча съела поле за ночь.',
    choices: [
      { label: 'Продать ценное', effects: [W(-4), H(-4)], result: 'Пережили. Гордость задета.' },
      { label: 'Затянуть пояса', effects: [W(-10), U(-4)], result: 'Голодная зима. В доме плакали от голода.' },
    ],
  },


  // ───────────── Семейные драмы: вариантов без цены нет ─────────────
  {
    id: 'share_now', weight: 1.3, actor: 'adult', cond: (s) => Object.values(s.characters).filter((c) => c.status === 'alive' && c.blood).length >= 3,
    title: 'Доля',
    text: '{actor}: «Хочу свою долю сейчас. Ждать твоей смерти не стану».',
    choices: [
      { label: 'Отдать долю', effects: [W(-12), L(20)], result: '{actor} доволен{a:|а}.' },
      { label: 'Отказать', effects: [L(-30), H(2)], result: 'В доме повисла тишина.',
        risk: { p: 0.35, label: 'Риск', effects: [LEAVE], result: '{actor} хлопнул{a:|а} дверью и {a:ушёл|ушла} навсегда.' } },
      { label: 'Разделить на всех', effects: [W(-6), U(-6), H(4)], result: 'У каждого свой угол. Общий котёл пуст.' },
    ],
  },
  {
    id: 'forbidden_love', weight: 1.5, actor: 'single', cond: (s) => !!s.flags.feud || !!s.flags.greed || s.stats.honor < 25,
    title: 'Запретная любовь',
    text: '{actor} любит человека из враждебной семьи. Свадьба примирит — или опозорит.',
    choices: [
      { label: 'Благословить', effects: [F('feud', false), H(-6), U(4), L(20), { t: 'birth' }], result: 'Свадьбу сыграли назло всем. Вражда утихла.' },
      { label: 'Запретить', effects: [L(-30), H(4)], result: 'Гордость рода цела.',
        risk: { p: 0.45, label: 'Риск', effects: [LEAVE], result: 'Ночью {actor} сбежал{a:|а} к любимому человеку.' } },
      { label: 'Отпустить в их род', effects: [LEAVE, H(2)], result: '{actor} {a:ушёл|ушла} к ним. Мир дороже.' },
    ],
  },
  {
    id: 'impostor', eras: [0, 1, 2, 3, 4], weight: 0.9,
    title: 'Самозванец?',
    text: 'Чужак клянётся: он сын пропавшего родича. Доказательство — старый амулет.',
    choices: [
      { label: 'Принять в семью', effects: [{ t: 'adopt' }, W(-4)], result: 'В роду на одного больше.',
        risk: { p: 0.35, label: 'Риск', effects: [W(-14), U(-6)], result: 'Через месяц «родич» исчез вместе с запасами.' } },
      { label: 'Прогнать', effects: [H(-4)], result: 'Ушёл с проклятиями. А вдруг не врал?' },
      { label: 'Испытать трудом', effects: [{ t: 'adopt', adult: true, male: true, note: 'Назвался родичем; род взял его на испытание трудом.' }, U(-2)], result: 'Пусть работает. Свой или нет — покажут годы.' },
    ],
  },
  {
    id: 'debt', eras: [0, 1, 2, 3], weight: 1, once: true,
    title: 'Просьба соседа',
    text: 'Сосед просит в долг почти все запасы: «Верну вдвое, клянусь!»',
    choices: [
      { label: 'Дать почти всё', effects: [{ t: 'stake', mult: 0.3, debt: true }, F('debt')], result: 'Ушёл с мешками. Вернёт ли?' },
      { label: 'Отказать', effects: [H(-5)], result: 'Сосед запомнил отказ.' },
      { label: 'Дать немного, без процентов', effects: [W(-5), H(3)], result: 'Благодарил, хоть ждал большего.' },
    ],
  },
  {
    id: 'debt_return', recall: 'debt', weight: 3, once: true, cond: (s) => !!s.flags.debt,
    title: 'Долг',
    text: 'Весть о соседе, которому род дал в долг.',
    choices: [
      { label: 'Требовать возврата', effects: [{ t: 'repay', mult: 2 }, H(-4), F('debt', false)], result: 'Вернул — скрипя зубами.',
        risk: { p: 0.4, label: 'Риск', effects: [{ t: 'repay', mult: -2 }, F('feud')], result: 'Сосед всё проиграл. Денег нет, зато есть новый враг.' } },
      { label: 'Простить долг', effects: [H(10), F('debt', false)], result: 'О щедрости рода знает вся округа.' },
    ],
  },
  {
    id: 'oath', weight: 1, eras: [2, 3, 4], once: true,
    title: 'Клятва',
    text: 'Правитель требует клятвы верности. Отказ опасен, клятва обязывает.',
    choices: [
      { label: 'Присягнуть', effects: [H(8), F('oath')], result: 'Род под защитой. Защита потребует крови.' },
      { label: 'Отказаться', effects: [H(-8), U(4)], result: 'Род свободен, но в списке неблагонадёжных.' },
      { label: 'Присягнуть для вида', effects: [H(4)], result: 'Клятва дана с камнем за пазухой.',
        risk: { p: 0.4, label: 'Риск', effects: [H(-14), W(-8)], result: 'Обман раскрыт. Род наказан и опозорен.' } },
    ],
  },
  {
    id: 'oath_call', recall: 'oath', weight: 3, once: true, cond: (s) => !!s.flags.oath, actor: 'adult',
    title: 'Долг клятвы',
    text: 'Правитель напомнил о клятве: нужен воин. Выбор пал на {actor}.',
    choices: [
      { label: 'Исполнить', effects: [H(10)], result: '{actor} вернул{a:ся|ась} героем.',
        risk: { p: 0.4, label: 'Риск', effects: [DIE('пал, исполняя клятву рода')], result: '{actor} не вернул{a:ся|ась}. Клятва оплачена жизнью.' } },
      { label: 'Нарушить', effects: [H(-15), F('feud')], result: 'Род опозорен перед правителем.' },
    ],
  },
  {
    id: 'wolves', weight: 1.1, eras: [0, 1],
    title: 'Волки',
    text: 'Стая ходит к дому. Вчера пропала собака. Завтра — ребёнок?',
    choices: [
      { label: 'Выследить стаю', effects: [H(5), W(4)], result: 'Волчьи шкуры сохнут у входа.',
        risk: { p: 0.3, label: 'Риск', effects: [DIE('загрызен волками', 'random')], result: 'Охота обернулась бедой.' } },
      { label: 'Построить ограду', effects: [W(-9)], result: 'Ограда стоит. Запасы ушли на неё.' },
      { label: 'Оставлять волкам мясо', effects: [W(-4), U(-3)], result: 'Волки сыты и не трогают людей. Пока.' },
    ],
  },
  {
    id: 'deathbed_secret', weight: 1, once: true, actor: 'elder',
    title: 'Тайна старейшины',
    text: '{actor} шепчет перед смертью: «Под камнем у реки — клад предков. Но он проклят».',
    choices: [
      { label: 'Выкопать', effects: [W(18)], result: 'Под камнем — бронза и янтарь.',
        risk: { p: 0.4, label: 'Риск', effects: [U(-12), DIE('умер от странной хвори после находки', 'random')], result: 'Клад нашли. А потом в доме начались смерти.' } },
      { label: 'Оставить в земле', effects: [K(5), U(3)], result: 'Тайна стала легендой рода.' },
    ],
  },
  {
    id: 'merchant', weight: 1, eras: [2, 3, 4, 5],
    title: 'Сделка',
    text: 'Купец зовёт вложиться в караван. Прибыль вдвое — если дойдёт.',
    choices: [
      { label: 'Вложить всё', effects: [{ t: 'stake', mult: 2 }], result: 'Караван вернулся с золотом!', req: { stat: ['wealth', 10] },
        risk: { p: 0.45, label: 'Риск', effects: [{ t: 'stake', mult: 0 }], result: 'Караван сгинул. Всё потеряно.' } },
      { label: 'Вложить немного', effects: [W(6)], result: 'Скромная прибыль.',
        risk: { p: 0.35, label: 'Риск', effects: [W(-12)], result: 'Караван ограбили. Потеря невелика, но обидна.' } },
      { label: 'Отказаться', effects: [U(2)], result: 'Синица в руках.' },
    ],
  },
  {
    id: 'storm', eras: [0, 1, 2, 3], weight: 1,
    title: 'Буря',
    text: 'Буря снесла часть дома. Дождь льёт прямо на постели детей.',
    choices: [
      { label: 'Отстроить как было', effects: [W(-10), U(3)], result: 'Дом стоит, как прежде.' },
      { label: 'Наскоро залатать', effects: [W(-3), U(-5)], result: 'Течёт, но жить можно.',
        risk: { p: 0.2, label: 'Риск', effects: [DIE('простыл в сыром доме', 'random')], result: 'Сырость забрала самого слабого.' } },
    ],
  },
  {
    id: 'gambler', weight: 1, eras: [2, 3, 4, 5], actor: 'adult',
    title: 'Проигрыш',
    text: '{actor} проиграл{a:|а} в кости огромную сумму. Кредиторы у ворот.',
    choices: [
      { label: 'Заплатить за {actor}', effects: [W(-16), L(15)], result: 'Долг уплачен. {actor} клянётся больше не играть.' },
      { label: 'Пусть отрабатывает', effects: [L(-20), H(-4)], result: '{actor} батрачит у кредиторов.' },
      { label: 'Изгнать из рода', effects: [LEAVE, H(3), U(-6)], result: 'Род отрёкся. Позор смыт, рана осталась.' },
    ],
  },
  {
    id: 'healer_path', weight: 0.9, actor: 'youth',
    title: 'Странствующий лекарь',
    text: 'Лекарь зовёт {actor} в ученики. Уйти надолго, может — навсегда.',
    choices: [
      { label: 'Отпустить', effects: [K(8), LEAVE], result: '{actor} {a:ушёл|ушла} учиться врачеванию.' },
      { label: 'Оставить дома', effects: [L(-15), W(3)], result: '{actor} остал{a:ся|ась}, но смотрит вслед каждому страннику.' },
    ],
  },

  // ───────────── Общие события ─────────────
  {
    id: 'quarrel', weight: 1.2, actor: 'adult',
    title: 'Ссора',
    text: '{actor} и {head} спорят о делах семьи. Слышно даже соседям.',
    choices: [
      { label: 'Уступить', effects: [L(15), H(-2)], result: '{actor} {a:доволен|довольна}. В доме тихо.' },
      { label: 'Настоять на своём', effects: [L(-18), H(3)], result: 'Последнее слово за главой.' },
      { label: 'Позвать старших', effects: [U(5), L(5)], result: 'Старшие помирили спорщиков.', req: { elder: true } },
    ],
  },
  {
    id: 'illness', weight: 1, actor: 'member',
    title: 'Болезнь',
    text: '{actor} в жару третий день.',
    choices: [
      { label: 'Ничего не жалеть', effects: [W(-10), L(10)], result: '{actor} {a:пошёл|пошла} на поправку.', req: { stat: ['wealth', 10] },
        risk: { p: 0.15, label: 'Лечение не помогло', effects: [DIE('умер от болезни, несмотря на лечение')], result: 'Всё потратили, а {actor} так и не {a:поднялся|поднялась}.' } },
      { label: 'Выхаживать всей семьёй', effects: [U(4)], result: 'Семья не отходила от постели.',
        risk: { p: 0.5, label: 'Риск смерти', effects: [DIE('умер от болезни')], result: '{actor} не пережил{a:|а} болезнь.' } },
    ],
  },
  {
    id: 'gifted', weight: 1, actor: 'child',
    title: 'Талант',
    text: '{actor} мастерит невиданное и задаёт вопросы без ответа.',
    choices: [
      { label: 'Развивать дар', effects: [W(-4), K(6), TR('curious'), L(8)], result: '{actor} растёт любознательным и смелым.' },
      { label: 'Приучать к труду', effects: [W(4), TR('skilled')], result: '{actor} {a:вырос мастером|выросла мастерицей} на все руки.' },
    ],
  },
  {
    id: 'orphan', weight: 0.8,
    title: 'Сирота у порога',
    text: 'У двери сидит ребёнок без семьи. Молчит, смотрит на огонь.',
    choices: [
      { label: 'Принять в семью', effects: [{ t: 'adopt' }, W(-5), H(5), U(3)], result: 'В роду на одного ребёнка больше.' },
      { label: 'Накормить, найти дом', effects: [W(-2), H(3)], result: 'Соседи приютили малыша.' },
    ],
  },
  {
    id: 'elder_wisdom', weight: 1, actor: 'elder',
    title: 'Слово старших',
    text: '{actor} зовёт молодых: пора передать, чему научила жизнь.',
    choices: [
      { label: 'Слушать всей семьёй', effects: [K(8), U(4), L(10)], result: 'Тот вечер помнили долго.' },
      { label: 'Некогда, много работы', effects: [W(4), L(-12)], result: '{actor} молча {a:ушёл|ушла} к огню.' },
    ],
  },
  {
    id: 'good_years', weight: 0.9,
    title: 'Благодатные годы',
    text: 'Всё удаётся несколько лет подряд. Соседи завидуют.',
    choices: [
      { label: 'Отложить на чёрный день', effects: [W(12)], result: 'Запасы растут.' },
      { label: 'Помочь тем, кому трудно', effects: [H(7), U(3), W(3)], result: 'Добро вернулось сторицей.' },
      { label: 'Устроить праздник', effects: [U(9), W(2)], result: 'Пели до утра.' },
    ],
  },
  {
    id: 'rival', weight: 0.8,
    title: 'Соперники',
    text: 'Соседний род крепнет и всё чаще встаёт на пути.',
    choices: [
      { label: 'Состязаться в славе', effects: [H(8), W(-6)], result: 'Род показал, кто здесь первый.' },
      { label: 'Предложить союз', effects: [H(4), W(4), F('alliance')], result: 'Союз выгоден обоим.' },
      { label: 'Не замечать', effects: [U(2)], result: 'Соседи покичились и затихли.' },
    ],
  },
  {
    id: 'sell_relic', weight: 1, needsHeirloom: true,
    title: 'Покупатель',
    text: 'Богач предлагает огромные деньги за «{relic}».',
    choices: [
      { label: 'Продать', effects: [{ t: 'loseHeirloom' }, W(20), U(-6)], result: 'Реликвия ушла. Место на полке пустует.' },
      { label: 'Ни за что', effects: [U(6), H(3)], result: 'Богач ушёл ни с чем. Семья гордится главой.' },
    ],
  },

  // ───────── Эпохи: свои беды и свои возможности ─────────
  {
    id: 'granary', eras: [1, 2], weight: 1.2, cooldown: 6,
    title: 'Амбар',
    text: 'Зерна больше, чем влезает в дом. Мыши уже нашли мешки.',
    choices: [
      { label: 'Амбар на сваях', effects: [W(-10), F('granary')], result: 'Дубовый амбар стоит. В голодный год будет что достать.', req: { stat: ['wealth', 10] } },
      { label: 'Продать излишки', effects: [W(12), H(1)], result: 'Деньги есть, запаса нет.' },
      { label: 'Раздать бедным', effects: [W(-4), H(4), U(2)], result: 'О щедрости рода говорят у каждого очага.' },
    ],
  },
  {
    id: 'granary_saves', recall: 'granary', eras: [1, 2, 3], weight: 3, once: true, cond: (s) => !!s.flags.granary && s.stats.wealth < 30,
    title: 'Запас в амбаре',
    text: 'Тощий год. Соседи голодают, а в амбаре рода есть зерно.',
    choices: [
      { label: 'Кормить только своих', effects: [W(14), F('granary', false)], result: 'Свои сыты. Соседи запомнили запертую дверь.' },
      { label: 'Поделиться', effects: [W(6), H(6), F('granary', false)], result: 'Хватило всем впроголодь. Соседи — должники рода.' },
    ],
  },
  {
    id: 'canal', eras: [1, 2], weight: 1, cooldown: 6, cond: (s) => !!s.inventions?.some((i) => i.id === 'irrigation'),
    title: 'Канал забит',
    text: 'Паводок забил канал илом. Без воды поле высохнет за месяц.',
    choices: [
      { label: 'Чистить всей семьёй', effects: [U(3), W(-2)], result: 'От зари до зари. Вода пошла, спины болят.' },
      { label: 'Звать соседей, делить воду', effects: [H(3), W(-5)], result: 'Канал общий, вода общая. Соседи стали ближе.' },
      { label: 'Ждать: само размоет', effects: [], result: 'Не размыло.', risk: { p: 0.6, label: 'Неурожай', effects: [W(-14), U(-4)], result: 'Поле высохло. В доме спорили, кто виноват.' } },
    ],
  },
  {
    id: 'caravan_robbed', eras: [2, 3], weight: 1, cooldown: 6, cond: (s) => s.stats.wealth >= 20,
    title: 'Караван ограблен',
    text: 'Караван рода разграбили на перевале. Товар продают в соседнем городе.',
    choices: [
      { label: 'Нанять стражу, вернуть', effects: [W(-12), H(4)], result: 'Вернули половину. Разбойники узнали имя рода.', risk: { p: 0.25, label: 'Засада', effects: [DIE('погиб в засаде на перевале', 'random')], result: 'Засада. Один из своих не вернулся.' } },
      { label: 'Жаловаться правителю', effects: [H(-2), F('petition')], result: 'Жалобу приняли. Обещали разобраться.' },
      { label: 'Принять убыток', effects: [W(-8)], result: 'Списали потерю. Стали осторожнее.' },
    ],
  },
  {
    id: 'petition_answer', recall: 'petition', eras: [2, 3, 4], weight: 3, once: true, cond: (s) => !!s.flags.petition,
    title: 'Ответ правителя',
    text: 'Гонец: правитель помнит жалобу. Предлагает сделку — службу за возмещение.',
    choices: [
      { label: 'Отправить {actor} на службу', effects: [W(14), H(4), F('petition', false), L(-10)], result: '{actor} уехал{a:|а} ко двору. Деньги вернулись. {actor} ворчит, что выбрали {a:его|её}.' },
      { label: 'Отказаться', effects: [H(-2), F('petition', false)], result: 'Правитель холодно кивнул. Возмещения не будет.' },
    ],
    actor: 'adult',
  },
  {
    id: 'water_supply', crisis: true, eras: [2, 3], weight: 1, cooldown: 7,
    title: 'Плохая вода',
    text: 'Вода в колодце помутнела. В квартале жар и хворь.',
    choices: [
      { label: 'Носить воду издалека', effects: [W(-4), U(-2)], result: 'Два часа с вёдрами каждое утро. Никто не заболел.' },
      { label: 'Кипятить и молиться', effects: [K(3)], result: 'Заметили: кипячёная вода не вредит.', risk: { p: 0.35, label: 'Болезнь', effects: [DIE('умер от болезни из дурной воды', 'random')], result: 'Хворь всё же пришла в дом.' } },
      { label: 'Новый колодец для квартала', effects: [W(-14), H(6)], result: 'Колодец назвали именем рода.', req: { stat: ['wealth', 14] } },
    ],
  },
  {
    id: 'guild', eras: [3], weight: 1.3, once: true,
    title: 'Гильдия',
    text: 'Цех зовёт род в гильдию. Взнос высок, но без цеха торговать всё труднее.',
    choices: [
      { label: 'Вступить и платить', effects: [W(-15), F('guild'), H(3)], result: 'Род вписан в цеховую книгу. Заказы есть, правила чужие.', req: { stat: ['wealth', 15] } },
      { label: 'Торговать в обход', effects: [W(8), F('feud')], result: 'Дешевле и вольнее. Цеховые затаили злобу.' },
      { label: 'Работать для своих', effects: [U(3), W(-3)], result: 'Беднее, но вольнее.' },
    ],
  },
  {
    id: 'guild_order', recall: 'guild', eras: [3, 4], weight: 2, cond: (s) => !!s.flags.guild, cooldown: 6,
    title: 'Заказ для собора',
    text: 'Гильдия поручает роду работу для собора. Нужен лучший мастер на годы.',
    choices: [
      { label: 'Отдать заказ {actor}', effects: [W(16), H(4), L(10)], result: 'Три года труда. Имя рода выбито на камне собора.' },
      { label: 'Отказать', effects: [H(-3)], result: 'Заказ ушёл соперникам.' },
    ],
    actor: 'adult',
  },
  {
    id: 'dynasty_claim', eras: [3, 4], weight: 0.8, once: true, cond: (s) => s.stats.honor >= 35 && Object.values(s.characters).filter((c) => c.status === 'alive' && c.blood).length >= 4,
    title: 'Спор о наследстве',
    text: 'Дальняя ветвь рода требует земли: «Наш прадед был старшим». У них грамота.',
    choices: [
      { label: 'Отдать часть миром', effects: [W(-12), U(4), H(2)], result: 'Земли меньше, войны в семье нет.' },
      { label: 'Судиться', effects: [W(-6), K(2)], result: 'Суд тянулся годами.', risk: { p: 0.5, label: 'Проигрыш', effects: [W(-14), U(-6), H(-4)], result: 'Суд проигран. Ветви больше не здороваются.' } },
      { label: 'Объявить подделкой', effects: [H(-2), U(-5), F('feud')], result: 'Грамоту признали подделкой. Родичи стали врагами.' },
    ],
  },
  {
    id: 'factory_accident', crisis: true, eras: [4, 5], weight: 1, cooldown: 7, actor: 'adult',
    title: 'Авария в цеху',
    text: 'Лопнул котёл. {actor} обжёг{a:|ла} руки. Рабочие требуют новых правил.',
    choices: [
      { label: 'Остановить цех, новый котёл', effects: [W(-14), U(2), H(3)], result: 'Месяц простоя. Котёл с клапаном, рабочие довольны.', req: { stat: ['wealth', 14] } },
      { label: 'Подлатать и работать', effects: [W(4), L(-15)], result: 'Цех гудит. {actor} молча смотрит на руки.', risk: { p: 0.3, label: 'Новый взрыв', effects: [DIE('погиб при взрыве котла', 'random'), H(-5)], result: 'Котёл взорвался снова. Газеты писали неделю.' } },
      { label: 'Поручить {actor} разобраться', effects: [K(6), W(-6)], result: '{actor} нашёл{a:|ла} изъян в клапанах и исправил{a:|а}.' },
    ],
  },
  {
    id: 'bank_crash', crisis: true, eras: [4, 5], weight: 0.9, cooldown: 8, cond: (s) => s.stats.wealth >= 25,
    title: 'Банк лопнул',
    text: 'Утром у банка очередь. К обеду двери закрыли. Там сбережения рода.',
    choices: [
      { label: 'Стоять до конца', effects: [W(-10)], result: 'Вернули меньше половины.' },
      { label: 'Продать всё ценное', effects: [W(-4), U(-3)], result: 'Капитал спасли. В доме пусто.' },
      { label: 'Остатки — в дешёвые акции', effects: [W(-12)], result: 'Рискнули последним.', risk: { p: 0.45, label: 'Рынок вырос', effects: [W(30)], result: 'Через пять лет акции выросли втрое. Об этом расскажут внукам.' } },
    ],
  },
  {
    id: 'flood_city', crisis: true, eras: [4, 5, 6], weight: 1, cooldown: 7,
    title: 'Подтопление',
    text: 'Ливни переполнили канализацию. В подвале вода: мокнут проводка и семейный архив.',
    choices: [
      { label: 'Срочно вызвать мастеров', effects: [W(-12)], result: 'За неделю всё высушили и переложили провода.', req: { stat: ['wealth', 12] } },
      { label: 'Пусть разберётся {actor}', effects: [K(4), W(-4), L(5)], result: '{actor} перекрыл{a:|а} стоки и поднял{a:|а} архив наверх. Справились сами.' },
      { label: 'Отложить ремонт', effects: [F('damp')], result: 'Вода ушла сама. Запах сырости остался.' },
      { label: 'С соседями требовать ремонт от города', effects: [H(4), W(-3), U(-2)], result: 'Трубы починили через год. Пока ждали — ссорились.' },
    ],
    actor: 'adult',
  },
  {
    id: 'damp_quarrel', recall: 'damp', eras: [4, 5, 6], weight: 3, once: true, cond: (s) => !!s.flags.damp,
    title: 'Плесень',
    text: 'По стенам плесень. Дети кашляют, взрослые ищут виноватого.',
    choices: [
      { label: 'Большой ремонт', effects: [W(-16), F('damp', false), U(2)], result: 'Дом отремонтирован. Ссора утихла.', req: { stat: ['wealth', 16] } },
      { label: 'Пожить у родни', effects: [U(-4), H(-1), F('damp', false)], result: 'Год в тесноте у родственников. Ссоры каждый день.' },
    ],
  },
  {
    id: 'invest_tech', eras: [5, 6], weight: 1, once: true, cond: (s) => s.stats.wealth >= 25,
    title: 'Молодая компания',
    text: 'Друг {actor} учит машины понимать речь. Просит вложиться.',
    choices: [
      { label: 'Вложить половину', effects: [{ t: 'stake', mult: 0.5, debt: true }, F('tech_stake')], result: 'Доля в компании записана на род.', req: { stat: ['wealth', 18] } },
      { label: 'Помочь знаниями', effects: [K(5), L(5)], result: '{actor} по вечерам помогает другу.' },
      { label: 'Не связываться', effects: [], result: 'Друг пошёл искать деньги в другом месте.' },
    ],
    actor: 'adult',
  },
  {
    id: 'tech_interest', recall: 'tech_stake', eras: [5, 6], weight: 3, once: true, cond: (s) => !!s.flags.tech_stake,
    title: 'Покупатель на долю',
    text: 'Компания выросла. Корпорация хочет выкупить долю рода.',
    choices: [
      { label: 'Продать', effects: [{ t: 'repay', mult: 3 }, F('tech_stake', false)], result: 'Сделка закрыта. Род богат как никогда.' },
      { label: 'Войти в совет директоров', effects: [H(6), F('tech_board')], result: 'Человек рода теперь в совете.' },
    ],
  },
  {
    id: 'tech_board_offer', recall: 'tech_board', eras: [5, 6], weight: 3, once: true, cond: (s) => !!s.flags.tech_board, actor: 'adult',
    title: 'Предложение совета',
    text: '{actor} зовут возглавить исследования. Это годы вдали от дома.',
    choices: [
      { label: 'Согласиться', effects: [K(14), H(5), U(-4)], result: 'Отдел совершил прорыв. Семья видит {actor} только по праздникам.' },
      { label: 'Отказаться ради семьи', effects: [U(4), H(-2)], result: '{actor} дома. Карьера подождёт.' },
    ],
  },
  {
    id: 'automation', eras: [6], weight: 1.2, once: true,
    title: 'Машины вместо людей',
    text: 'Уведомление: роботы заняли работу, которой род кормился три поколения.',
    choices: [
      { label: 'Переобучение всей семьёй', effects: [K(10), W(-10), U(2)], result: 'Курс завершён. У каждого новое ремесло.' },
      { label: 'Базовый доход', effects: [W(4), U(-4), H(-2)], result: 'Начисления поступают. В доме тоскливо и нервно.' },
      { label: 'Протест', effects: [H(4), U(3)], result: 'Протест в новостях. Компании стали осторожнее.', risk: { p: 0.3, label: 'Задержание', effects: [W(-8), H(-3)], result: 'Протест разогнан. Штрафы списаны со счёта рода.' } },
    ],
  },
  {
    id: 'ai_incident', crisis: true, eras: [6], weight: 1, cooldown: 7,
    title: 'Сбой домашнего ИИ',
    text: 'Ошибка: домашний помощник перевёл сбережения рода на чужой счёт. Банк: «Нет данных».',
    choices: [
      { label: '{actor} ищет уязвимость', effects: [K(8), W(-6)], result: 'Уязвимость найдена. Часть средств возвращена.' , },
      { label: 'Иск к разработчику', effects: [W(-4)], result: 'Иск зарегистрирован.', risk: { p: 0.5, label: 'Победа', effects: [W(20), H(3)], result: 'Иск выигран. Средства возвращены с процентами. Дело вошло в учебники.' } },
      { label: 'Отключить ИИ навсегда', effects: [W(-12), U(3)], result: 'Помощник отключён. Хлопотнее, но спокойнее.' },
    ],
    actor: 'adult',
  },
  {
    id: 'cyber', eras: [5, 6], weight: 0.9, cooldown: 8,
    title: 'Утечка',
    text: 'Кто-то слил в сеть семейную переписку. Там есть лишнее.',
    choices: [
      { label: 'Признать и извиниться', effects: [H(-3), U(3)], result: 'Неловко, но честно. Шум утих.' },
      { label: 'Нанять чистильщиков', effects: [W(-12)], result: 'Почти всё удалили. Почти.' },
      { label: 'Искать, кто слил', effects: [U(-6)], result: 'Подозревают своих. В доме ищут виноватого.' },
    ],
  },

  // ───────── Ссоры в семье: чем ниже Единство, тем чаще ─────────
  {
    id: 'q_land', weight: 0.5, cooldown: 10, actor: 'adult', cond: (s) => s.stats.unity < 50 && Object.values(s.characters).filter((c) => c.status === 'alive' && c.blood).length >= 3,
    title: 'Спор за землю',
    text: '{actor} требует свою долю земли сейчас, а не после смерти главы. Все ждут слова {head}.',
    choices: [
      { label: 'Отдать долю', effects: [W(-10), L(20), U(2)], result: '{actor} работает на своём наделе. Земли меньше, ссора погасла.' },
      { label: 'Отказать: земля общая', effects: [L(-25), F('q_land_refused')], result: '{actor} хлопнул{a:|а} дверью. Обида затаилась.' },
      { label: 'Пусть рассудят старейшины', effects: [H(-1)], result: 'Спорили до ночи.', risk: { p: 0.5, label: 'Не в пользу главы', effects: [W(-14), U(-5)], result: 'Старейшины отдали {actor} лучший участок. Остальные считают это нечестным.' } },
    ],
  },
  {
    id: 'q_land_revenge', recall: 'q_land_refused', weight: 3, once: true, cond: (s) => !!s.flags.q_land_refused && s.stats.unity < 50,
    title: 'Сгорел сарай',
    text: 'Ночью вспыхнул сарай рода. Соседи видели, кто уходил в темноте. Все догадываются.',
    choices: [
      { label: 'Выгнать виновного', effects: [W(-6), U(-4), H(2), F('q_land_refused', false)], result: 'Поджигатель изгнан. В доме тише — и холоднее.' },
      { label: 'Простить и помириться', effects: [W(-8), U(6), F('q_land_refused', false)], result: 'Глава обнял виновного при всех. Сарай отстроили вместе.' },
    ],
  },
  {
    id: 'q_wives', weight: 0.5, cooldown: 10, cond: (s) => s.stats.unity < 50 && Object.values(s.characters).filter((c) => c.status === 'alive' && !c.blood && c.sex === 'f').length >= 2,
    title: 'Две невестки',
    text: 'Невестки не поделили очаг. Одна «ленится», другая «командует». Мужья — за жён.',
    choices: [
      { label: 'Разделить хозяйство', effects: [W(-6), U(-2)], result: 'У каждой своя печь. Ссор меньше, общих ужинов тоже.' },
      { label: 'Общий праздник', effects: [W(-8), U(4)], result: 'Праздник удался.', risk: { p: 0.4, label: 'Сцена за столом', effects: [U(-6)], result: 'Невестки сцепились при гостях. Позор на всю округу.' } },
      { label: 'Не вмешиваться', effects: [U(-4)], result: 'Глава делает вид, что всё хорошо. Обиды копятся.' },
    ],
  },
  {
    id: 'q_calling', weight: 0.5, cooldown: 10, actor: 'adult', cond: (s) => s.stats.unity < 50,
    title: 'Своя дорога',
    text: '{actor} не хочет семейного дела: у {a:него|неё} своя дорога. {head} в ярости.',
    choices: [
      { label: 'Отпустить', effects: [L(15), K(4), W(-3)], result: '{actor} учится своему ремеслу. Может, однажды пригодится роду.' , },
      { label: 'Заставить остаться', effects: [W(4), L(-25), F('q_forced')], result: '{actor} остал{a:ся|ась}. Работает молча и зло.' },
      { label: 'Год семье, потом свобода', effects: [L(5)], result: 'Договорились.', risk: { p: 0.35, label: 'Ушёл раньше', effects: [LEAVE, U(-4)], result: '{actor} не выдержал{a:|а} и {a:ушёл|ушла} раньше срока.' } },
    ],
  },
  {
    id: 'q_forced_break', recall: 'q_forced', weight: 3, once: true, actor: 'adult', cond: (s) => !!s.flags.q_forced,
    title: 'Сорвался',
    text: 'Тот, кого заставили остаться, сорвался: при всех высказал главе всё, что копил годами.',
    choices: [
      { label: 'Извиниться', effects: [U(5), H(-2), F('q_forced', false)], result: 'Глава признал ошибку. Тяжело, но дышать стало легче.' },
      { label: 'Указать на дверь', effects: [LEAVE, U(-6), F('q_forced', false)], result: 'Дверь закрылась. Этот день запомнили все.' },
    ],
  },
  {
    id: 'q_theft', weight: 0.5, cooldown: 10, cond: (s) => s.stats.unity < 50 && s.stats.wealth >= 15,
    title: 'Пропали запасы',
    text: 'Из кладовой пропала часть запасов. Взял кто-то свой. Все косятся друг на друга.',
    choices: [
      { label: 'Найти вора любой ценой', effects: [U(-5)], result: 'Допросы шли неделю.', risk: { p: 0.5, label: 'Нашли', effects: [W(8), U(2)], result: 'Вор вернул украденное. Доверие треснуло.' } },
      { label: 'Замок — и молчать', effects: [W(-6), U(-2)], result: 'Замок висит. Вор неизвестен.' },
      { label: '«Кому нужнее — пусть берёт»', effects: [W(-8), U(4), H(1)], result: 'Через неделю всё тайком вернули.' },
    ],
  },
  {
    id: 'q_elder_mocked', weight: 0.5, cooldown: 12, actor: 'elder', cond: (s) => s.stats.unity < 50,
    title: 'Смеются над старшим',
    text: 'Молодые смеются над {actor}: мудрость устарела, мир другой.',
    choices: [
      { label: 'Наказать молодых', effects: [L(15), U(-2)], result: 'Притихли. Смеются шёпотом.' },
      { label: 'Общий стол для всех', effects: [K(4), U(3)], result: 'Вечер вышел тёплым: старшему есть что рассказать.' },
      { label: 'Промолчать', effects: [L(-20), K(-2)], result: '{actor} больше не выходит к ужину.' },
    ],
  },
  {
    id: 'q_gambler', eras: [3, 4, 5, 6], weight: 0.5, once: true, actor: 'adult', cond: (s) => s.stats.wealth >= 25,
    title: 'Тайный долг',
    text: '{actor} тайком проиграл{a:|а} крупную сумму и заложил{a:|а} семейную вещь.',
    choices: [
      { label: 'Выкупить и простить', effects: [W(-18), L(10)], result: 'Долг выплачен. {actor} клянётся: больше никогда.', risk: { p: 0.35, label: 'Снова', effects: [W(-10), U(-5)], result: 'Через год всё повторилось.' } },
      { label: 'Пусть отрабатывает', effects: [W(-6), L(-10), K(1)], result: 'Годы работы на кредитора. Урок усвоен, обида тоже.' },
      { label: 'Отречься', effects: [LEAVE, U(-5), H(2)], result: 'Род отрёкся от игрока. Долг остался на {a:нём|ней}.' },
    ],
  },
  {
    id: 'q_faith', eras: [1, 2, 3, 4], weight: 0.5, once: true, actor: 'adult',
    title: 'Новая вера',
    text: '{actor} принял{a:|а} новую веру и требует забыть старые обычаи.',
    choices: [
      { label: 'Всем домом в новую веру', effects: [H(3), U(-3), K(2)], result: 'Старых богов убрали. Старшие плакали, младшие радовались.' },
      { label: 'Верь у себя', effects: [U(1), L(-5)], result: 'В доме два угла для молитвы. Живут.' },
      { label: 'Запретить', effects: [L(-25), F('q_faith_banned')], result: '{actor} подчинил{a:ся|ась}. Молится по ночам.' },
    ],
  },
  {
    id: 'q_politics', eras: [4, 5, 6], weight: 0.5, cooldown: 10, actor: 'adult', cond: (s) => s.stats.unity < 50,
    title: 'Спор за ужином',
    text: '{actor} и {head} разругались о политике. Тарелка вдребезги, семья — на два лагеря.',
    choices: [
      { label: 'Без политики за столом', effects: [U(2), L(-5)], result: 'Теперь говорят о погоде. Скучно, зато мирно.' },
      { label: 'Пусть выговорятся', effects: [K(2)], result: 'Спорили до утра.', risk: { p: 0.45, label: 'Хлопнули дверью', effects: [LEAVE, U(-4)], result: '{actor} уехал{a:|а} и не звонит.' } },
      { label: 'Глава признаёт: был неправ', effects: [U(4), H(-1)], result: 'Глава сдался первым. Семья это оценила.' },
    ],
  },
  {
    id: 'q_screens', eras: [5, 6], weight: 0.5, cooldown: 12, cond: (s) => s.stats.unity < 50,
    title: 'Тишина в доме',
    text: 'Все дома, но каждый в своём экране. Неделями — ни слова.',
    choices: [
      { label: 'Вечер без экранов', effects: [U(5), W(-2)], result: 'Первый вечер неловкий. К третьему уже смеялись.' },
      { label: 'Семейный чат', effects: [U(1), K(1)], result: 'Много стикеров, мало слов. Но хоть что-то.' },
      { label: 'Оставить как есть', effects: [U(-5)], result: 'Внучка полгода как переехала. Никто не заметил.' },
    ],
  },
  {
    id: 'q_favorite', weight: 0.5, once: true, actor: 'child', cond: (s) => s.stats.unity < 50,
    title: 'Любимчик',
    text: '{head} балует {actor} больше остальных. Старшие ревнуют.',
    choices: [
      { label: 'Ничего не менять', effects: [L(15), U(-4), F('q_favorite')], result: '{actor} растёт в любви. Остальные — в обиде.' },
      { label: 'Всё поровну', effects: [U(3), L(-5)], result: 'Глава стал строже к любимцу. Это оценили все.' },
    ],
  },
  {
    id: 'q_favorite_grown', recall: 'q_favorite', weight: 3, once: true, cond: (s) => !!s.flags.q_favorite && s.turn >= 3,
    title: 'Любимчик вырос',
    text: 'Бывший любимчик считает: глава рода — по праву он. Остальные против.',
    choices: [
      { label: 'Назвать наследником', effects: [U(-6), H(1), F('q_favorite', false)], result: 'Решено. Обойдённые не пришли на праздник.' },
      { label: 'Пусть решит совет семьи', effects: [U(3), F('q_favorite', false)], result: 'Совет решил иначе. Любимчик впервые услышал «нет».' },
    ],
  },
  {
    id: 'q_grandhouse', eras: [3, 4, 5, 6], weight: 0.5, once: true, cond: (s) => s.stats.wealth < 40,
    title: 'Дом прадеда',
    text: 'Денег мало. Можно продать пустой дом прадеда. Старшие против.',
    choices: [
      { label: 'Продать', effects: [W(25), U(-6)], result: 'Продан. Старшие молчали с главой до весны.' },
      { label: 'Сдавать внаём', effects: [W(8), U(1)], result: 'Денег немного, зато память жива.' },
      { label: 'Переехать туда всем', effects: [W(-5), U(5), K(1)], result: 'Тесно, скрипят половицы. Но семья снова вместе.' },
    ],
  },
  {
    id: 'runaway', weight: 2, actor: 'adult', cond: (s) => s.stats.unity < 35 && Object.values(s.characters).filter((c) => c.status === 'alive' && c.blood).length >= 4,
    title: 'На пороге',
    text: '{actor} собирает вещи: «В этом доме больше нет согласия».',
    choices: [
      { label: 'Отпустить с благословением', effects: [LEAVE, H(2)], result: '{actor} основал{a:|а} свой дом. Новая ветвь рода.' },
      { label: 'Уговорить остаться', effects: [W(-6), L(25), U(5)], result: '{actor} разложил{a:|а} вещи обратно.', req: { stat: ['wealth', 6] } },
      { label: 'Пусть уходит', effects: [LEAVE, U(-3)], result: '{actor} {a:ушёл|ушла}, не оглядываясь.' },
    ],
  },
  {
    id: 'twins', weight: 0.6, cond: (s) => Object.values(s.characters).some((c) => c.status === 'alive' && c.spouseId && c.sex === 'f' && s.year - c.birthYear >= 18 && s.year - c.birthYear <= 38),
    title: 'Пополнение',
    text: 'В семье ждут ребёнка. Повитуха говорит: роды будут трудными.',
    choices: [
      { label: 'Лучшего лекаря', effects: [{ t: 'birth' }, W(-6), U(4)], result: 'Родился здоровый малыш!', req: { stat: ['wealth', 6] } },
      { label: 'Справимся сами', effects: [{ t: 'birth' }, U(3)], result: 'Ребёнок родился на рассвете.' },
    ],
  },
  // ───────────── Казусы всех эпох ─────────────
  ...CASUS,
  ...DAILY,
  ...TALES_A, ...TALES_B, ...TALES_C, ...TALES_D, ...SAGAS_A, ...SAGAS_B, ...SAGAS_C, ...SAGAS_D,
  ...HOME_EVENTS,
];

// Any outcome that speaks of offence, quarrel or resentment must cost Unity: the text and the numbers agree.
const RESENT: [RegExp, number][] = [
  [/(вражд|проклина|ненавид|врагами|не здороваются)/i, 7],
  [/(ссор|злоб|раздор|ругал|спорят|виноват|раздражит)/i, 5],
  [/(обид|недовол|затаил|холодно|тоскливо)/i, 3],
];
function resentment(text: string): number { for (const [rx, v] of RESENT) if (rx.test(text)) return v; return 0; }
for (const e of EVENTS) {
  for (const ch of e.choices) {
    for (const part of [ch, ch.risk].filter(Boolean) as { effects: Effect[]; result: string }[]) {
      const sev = resentment(part.result);
      const u = part.effects.filter((x) => x.t === 'stat' && x.k === 'unity').reduce((a, x) => a + (x as { v: number }).v, 0);
      if (sev && u > -sev) part.effects.push(U(-sev - Math.max(0, u)));
    }
  }
}

// Every choice has a price: one-sided options get a counter-cost so there is always doubt.
const COST: Record<string, Effect> = { wealth: U(-4), knowledge: W(-5), honor: W(-4), unity: W(-4) };
for (const e of EVENTS) {
  if (e.id === 'first_fire') continue;
  for (const ch of e.choices) {
    const hasDownside = !!ch.risk || ch.effects.some((x) => (x.t === 'stat' && x.v < 0) || (x.t === 'loyalty' && x.v < 0) || x.t === 'leave' || x.t === 'loseHeirloom' || x.t === 'death' || (x.t === 'flag' && x.on && (x.id === 'feud' || x.id === 'greed' || x.id === 'oath' || x.id === 'debt')));
    if (hasDownside) continue;
    const gains = ch.effects.filter((x): x is Extract<Effect, { t: 'stat' }> => x.t === 'stat' && x.v > 0).sort((a, b) => b.v - a.v);
    ch.effects.push(gains.length ? COST[gains[0].k] : W(-5));
  }
}

export const EVENT_MAP: Record<string, GameEventDef> = Object.fromEntries([...EVENTS, ...OMENS, ...WORK_EVENTS, SETTLE, ...LAW_EVENTS, ...WILL_EVENTS, ...WISH_EVENTS].map((e) => [e.id, e]));

// ── Era variants of event texts (data/voice*.ts); the base short text lives in each event above ──
import { LAW_EVENTS, WILL_EVENTS } from './fate';
import { HOME_EVENTS, HOME_VOICE, SETTLE } from './homes';
import { VOICE, type VText } from './voice';
import { VOICE2 } from './voice2';
import { VOICE3 } from './voice3';
import { ANCIENT, MEDIEVAL } from './voice-high';
const ALL_VOICE: Record<string, Record<string, VText>> = { ...VOICE, ...VOICE2, ...VOICE3, ...HOME_VOICE };
for (const [era, set] of [['2', ANCIENT], ['3', MEDIEVAL]] as const) for (const [id, v] of Object.entries(set)) ALL_VOICE[id] = { ...(ALL_VOICE[id] ?? {}), [era]: v };
function withText(e: GameEventDef, v: VText): GameEventDef {
  return {
    ...e, title: v.t ?? e.title, text: v.x,
    choices: e.choices.map((ch, i) => {
      const c = v.c[i]; if (!c) return ch;
      return { ...ch, label: c[0], result: c[1], risk: ch.risk && c[2] ? { ...ch.risk, result: c[2] } : ch.risk };
    }),
  };
}
/** The first settlers speak like the tribe, but they live in a house, not in a cave any more. */
const HOUSE: [RegExp, string][] = [[/пещере/g, 'доме'], [/из пещеры/g, 'из дома'], [/пещеру/g, 'дом'], [/пещеры/g, 'дома'], [/пещера/g, 'дом']];
const indoors = (t: string) => HOUSE.reduce((x, [a, b]) => x.replace(a, b), t.replace(/к пещере/g, 'к дому'));
const homely = new Map<GameEventDef, GameEventDef>();
function settled(d: GameEventDef): GameEventDef {
  if (!/пещер/.test(JSON.stringify(d))) return d; const id = EVENT_MAP[d.id] ?? d; const old = homely.get(id); if (old) return old;
  const r: GameEventDef = { ...d, text: indoors(d.text), choices: d.choices.map((c) => ({ ...c, label: indoors(c.label), result: indoors(c.result), risk: c.risk ? { ...c.risk, result: indoors(c.risk.result) } : c.risk })) }; homely.set(id, r); return r;
}
/** The event as told in a given era: an era variant if there is one, else the base text. */
export function eventDef(id: string, era: number): GameEventDef {
  const e = EVENT_MAP[id];
  const vs = ALL_VOICE[id];
  if (!e || !vs) return e;
  const key = Object.keys(vs).find((k) => k.includes(String(era)));
  const d = key ? withText(e, vs[key]) : e;
  return era === 1 ? settled(d) : d;
}
export const VOICE_DATA = { voice: ALL_VOICE };
