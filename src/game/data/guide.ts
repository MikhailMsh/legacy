// The encyclopedia of the game. Rules come from the same tables the engine counts by; the longer words live only here.
import { ERAS, HEIRLOOMS, MAX_TRADITIONS, STAT_NAMES, TRADITIONS, TRAITS } from './core';
import { EVENTS } from './events';
import { INVENTIONS } from './inventions';
import { HOMES } from './homes';
import { LAWS, SIGNS, modHints } from './fate';
import * as E from '../engine';
import type { GameState, HeirloomId, StatKey, TraditionId, TraitId } from '../types';

export interface Entry { title: string; text: string; chips?: { text: string; good: boolean }[]; /** «есть у рода», «сейчас» */ mark?: string }
export interface Section { id: string; title: string; intro: string; items: Entry[] }

const STAT_MORE: Record<StatKey, string> = {
  wealth: 'Приносят его занятие, походы и удачные решения. Чем больше родни и чем позже эпоха, тем больше уходит на еду. Кладовая не бездонная: всё, что в неё не влезло, портится. Стройка расширяет кладовую и навсегда сокращает расход на еду.',
  knowledge: 'Ими платят за изобретения и учёбу. Любознательные, мудрые и образованные родичи приносят больше. Копить впрок можно: знания не портятся.',
  honor: 'Чем громче имя, тем быстрее его забывают: большую Славу надо поддерживать делами. В Древнем мире при Славе от 40 подать вдвое меньше. При Славе от 45 чаще сватаются знатные семьи. Славой платят за мир с врагом, сватовство и покровителей.',
  unity: 'Растёт от занятия у очага, стройки, праздников и добрых решений. Тает само, и тем быстрее, чем оно выше и чем больше семья. Если Единство ниже 25, обиженные могут уйти. Если оно долго держится не выше 10, семья распадается, и история заканчивается.',
};
const TRADITION_MORE: Record<TraditionId, string> = {
  ancestors: 'Семья помнит имена. С ней дети реже уходят в чужой род после свадьбы.',
  feast: 'Стол накрыт для всех. Дорого, зато за этим столом забывают ссоры.',
  hospitality: 'Чужого сажают ближе к огню. Новичкам легче прижиться в такой семье.',
  learning: 'Каждый ребёнок учится читать, даже если это никому пока не нужно.',
  craft: 'Дело переходит из рук в руки, и руки помнят.',
  valor: 'Оружие висит на стене и напоминает, чьи вы дети.',
  stories: 'Вечером рассказывают о прошлом. Дети засыпают с ним.',
  mercy: 'Последним куском делятся. Об этом потом говорят по всей округе.',
  hearthkeepers: 'Огонь в доме не гаснет, и кто-нибудь всегда ждёт у него.',
};
const ERA_MORE = ['Здесь главное — пережить зиму и дождаться детей. Не держите запасы на нуле перед лютой зимой.', 'Семья выбирает, где жить: это навсегда. Урожай бывает разный, поэтому берегите запас на тощий год.', 'Правитель берёт долю запасов. Большой запас — большая подать, поэтому лишнее выгодно вкладывать.', 'Мор приходит без спроса. Травница, водопровод и сытая семья спасают жизни.', 'Город богатеет и спаивает. Пьющий не работает, пока семья не вытянет его.', 'Рынок качает доходы вверх и вниз. На подъёме зарабатывайте, на спаде спасают знания и страховка.', 'Машины делают почти всё. Остаётся то, чего они не умеют: быть семьёй.'];
/** Which decisions can give a tradition: read from the events themselves. */
const sources = (id: TraditionId) => [...new Set(EVENTS.filter((e) => e.choices.some((c) => JSON.stringify(c).includes(`"t":"tradition","id":"${id}"`))).map((e) => e.title))].slice(0, 4);

export function guide(g: GameState | null): Section[] {
  const era = g?.era ?? 0, has = (t: TraditionId) => !!g?.traditions.includes(t);
  const tip = (id: string, more = ''): Entry => ({ title: E.TIPS[id].title, text: more ? `${E.TIPS[id].text} ${more}` : E.TIPS[id].text });
  return [
    { id: 'turn', title: 'Время', intro: 'Выберите занятие, при желании ещё дело (если живёте по году, то и два), и проживите несколько лет. Потом случится то, чего вы не планировали.', items: [
      tip('focus', 'Работают все, кому больше 14 лет. Подходящие черты увеличивают доход. Если заниматься одним и тем же слишком долго, семья устаёт и приносит меньше: до −36%. Смена занятия снимает усталость.'),
      tip('advance', g ? `Сейчас за раз проходит ${E.yearsText(E.stepOf(g))}.` : ''),
      { title: 'Поход', text: `${E.DEED_DESC.explore} Возьмите припасы: с ними больше сил. На месте можно забрать добычу или рискнуть ещё раз. За отвагу человек получает прозвище, и оно остаётся с ним до конца.` },
      { title: 'Стройка', text: `${E.DEED_DESC.build} Кладовая тоже становится больше.` }, { title: 'Учёба', text: `${E.DEED_DESC.teach} У человека бывает не больше трёх черт.` },
    ] },
    { id: 'stats', title: 'Запасы', intro: 'Четыре числа вверху экрана. Почти каждое решение меняет их.', items: (['wealth', 'knowledge', 'honor', 'unity'] as StatKey[]).map((k) => ({ ...tip(k, STAT_MORE[k]), mark: g && E.unlockedStats(g)[k] ? (k === 'wealth' ? `сейчас ${Math.round(g.stats.wealth)} из ${E.storeOf(g)}, еда за эти годы −${E.upkeep(g)}` : `сейчас ${Math.round(g.stats[k])}`) : undefined })) },
    { id: 'eras', title: 'Эпохи', intro: 'Эпох семь, и у каждой своё испытание. Чтобы шагнуть дальше, нужны все открытия эпохи и достаточно прожитых лет.', items: ERAS.map((e, i) => (g && i > era ? { title: e.name, text: 'Эту эпоху ваш род ещё не видел.' } : { title: e.name, text: `${E.ERA_MECHANIC[i].name}. ${E.mechanicText(i, g)} ${ERA_MORE[i]}`, mark: g && i === era ? 'сейчас' : undefined })) },
    { id: 'traditions', title: 'Традиции', intro: `Традиция — это привычка, которая работает сама${g ? `: каждые ${E.yearsText(E.steadyYears(g))}` : ''}. Её дают некоторые решения в событиях. Род держит не больше ${MAX_TRADITIONS}: новая вытесняет самую старую.`, items: (Object.keys(TRADITIONS) as TraditionId[]).sort((a, b) => +has(b) - +has(a)).map((id) => { const from = sources(id); return { title: TRADITIONS[id].name, text: `${TRADITION_MORE[id]}${from.length ? ` Может появиться после событий: ${from.map((x) => `«${x}»`).join(', ')}.` : ''}`, chips: Object.entries(TRADITIONS[id].perTurn).map(([k, v]) => ({ text: `${STAT_NAMES[k as StatKey]} ${v! > 0 ? '+' : '−'}${Math.abs(v!)}`, good: v! > 0 })), mark: has(id) ? 'есть у рода' : undefined }; }) },
    { id: 'laws', title: 'Законы и место', intro: 'В каждой эпохе род принимает один закон из трёх. Закон остаётся навсегда и складывается с прежними. Место для жизни тоже выбирают один раз.', items: [
      ...(g ? E.lawList(g).map((l) => ({ title: l.name, text: l.text, mark: 'закон рода' })) : []),
      ...Object.values(HOMES).map((h) => ({ title: h.name, text: h.say, chips: modHints(h.mod), mark: g?.home && HOMES[g.home] === h ? 'здесь живём' : undefined })),
      ...LAWS[era].map((l) => ({ title: l.name, text: `Закон этой эпохи: ${l.say}`, chips: modHints(l.mod) })),
    ] },
    { id: 'fate', title: 'Судьба', intro: 'Значки слева. Они говорят, что будет скоро и что можно успеть.', items: [tip('omen', `Беда объявляет о себе ${g ? `за ${E.yearsText(2 * E.stepOf(g))}` : 'заранее'}. На плашке видно, сколько уже есть и сколько нужно.`), tip('sign', `Всего знамений ${SIGNS.length}. Числа под занятиями и цены уже учитывают знамение.`), tip('vow', 'Исполнили: Единство, Слава и Достаток +12. Не успели: Единство −10, Слава −8.'), { title: 'Испытание эпохи', text: `При переходе в новую эпоху можно взять одно испытание, а можно и не брать. Снять его до конца эпохи нельзя. Награда: реликвия и Слава +${E.OATH_HONOR}.` }, { title: 'Дары предков', text: 'Каждый глава может один раз поставить за род двоих из ушедших: прежних глав и тех, кто заслужил прозвище. Их нравы вместе дают роду постоянную прибавку.' }, { title: 'Затеи', text: 'Иногда человек с характером хочет своё: над ним появляется лампочка. Выслушайте и решите, а если промолчать, он обидится.' }] },
    { id: 'family', title: 'Семья', intro: 'Нажмите на лицо слева, чтобы открыть человека. Там его характер, родня и решения о нём.', items: [
      { title: 'Глава и наследник', text: `Когда глава умирает, вы выбираете нового и решаете судьбу имущества. ${E.TESTAMENTS.map((t) => `«${t.name}»: ${t.desc}`).join(' ')} Если наследник был близок с умершим, он перенимает его черту.` },
      { title: 'Кровь и супруги', text: 'Род продолжают кровные родичи. Супруги помогают, но главой становятся редко. Не осталось кровных — история закончилась.' },
      { title: 'Верность', text: 'У каждого своё отношение к семье. Обиженный с очень низкой верностью может уйти. Поговорите с ним, назначьте наследником или устройте праздник.' },
      ...(Object.keys(TRAITS) as TraitId[]).map((t) => ({ title: `Черта: ${TRAITS[t].name.toLowerCase()}`, text: TRAITS[t].desc })),
    ] },
    { id: 'spend', title: 'На что тратить', intro: 'Знания уходят на изобретения, Достаток и Слава — на «Влияние».', items: [tip('inv', 'Открытие эпохи со звёздочкой нужно, чтобы шагнуть дальше. Если новинку уже знают соседи, она стоит вдвое дешевле.'), tip('shop', 'Товары меняются с эпохой. Чем раньше накоплено на лекаря, тем спокойнее старикам.'), tip('shelf', 'Почтить: Единство +6. Подарить правителю: Слава +22, Единство −4. Продать: Достаток, но Единство −8 и Слава −6.'),
      ...INVENTIONS.filter((d) => d.era === era).map((d) => ({ title: `Открытие: ${d.name}`, text: d.effects.map((ef) => (g ? E.effectLabel(g, ef) : '')).filter(Boolean).join('. ') || 'Открывает дорогу дальше.', mark: g?.inventions?.some((x) => x.id === d.id) ? 'есть у рода' : undefined }))] },
    { id: 'relics', title: 'Реликвии', intro: 'Вещи, которые переживают людей. Они стоят на полке в доме.', items: (Object.keys(HEIRLOOMS) as HeirloomId[]).map((id) => ({ title: HEIRLOOMS[id].name, text: HEIRLOOMS[id].desc, mark: g?.heirlooms.some((h) => h.id === id) ? 'есть у рода' : undefined })).sort((a, b) => +!!b.mark - +!!a.mark) },
  ];
}
