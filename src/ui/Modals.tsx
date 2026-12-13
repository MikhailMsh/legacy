import { useState } from 'react';
import { useStore } from '../store';
import * as E from '../game/engine';
import { INV, INVENTIONS } from '../game/data/inventions';
import { EVENT_MAP } from '../game/data/events';
import { ERAS, ERA_GOALS, FOCUS_STAT, HEIRLOOMS, STAT_NAMES, TRAITS } from '../game/data/core';
import type { GameState, Pending } from '../game/types';
import { Portrait } from './icons';
import { ageWord } from '../scene/Character';

function Traits({ ids }: { ids: string[] }) {
  return <div className="traits">{ids.map((t) => <span key={t} className={'trait' + (t === 'frail' || t === 'restless' ? ' bad' : '')} title={TRAITS[t as keyof typeof TRAITS].desc}>{TRAITS[t as keyof typeof TRAITS].name}</span>)}</div>;
}

export function TraitList({ ids }: { ids: string[] }) {
  return (
    <div className="trait-desc">
      {ids.map((t) => { const d = TRAITS[t as keyof typeof TRAITS]; return (
        <div key={t} className={t === 'frail' || t === 'restless' ? 'bad' : ''}><b>{d.name}</b> — {d.desc}{d.focus ? ` (+${STAT_NAMES[FOCUS_STAT[d.focus]]})` : ''}</div>
      ); })}
    </div>
  );
}

function EventCard({ g, p }: { g: GameState; p: Extract<Pending, { kind: 'event' }> }) {
  const apply = useStore((s) => s.apply);
  const def = EVENT_MAP[p.eventId];
  const actor = p.actorId ? g.characters[p.actorId] : undefined;
  return (
    <div className={'modal event-modal' + (def.crisis ? ' crisis' : '')} role="dialog" aria-label={def.title}>
      <div className="modal-kicker">{def.crisis ? <span className="crisis-tag">Кризис</span> : null}{ERAS[g.era].name} · год рода {g.year}</div>
      <h2>{def.title}</h2>
      {actor && (
        <div className="actor-line">
          <Portrait c={actor} age={E.ageOf(g, actor)} era={g.era} size={40} />
          <div><b>{actor.name}</b><span>{E.relationToHead(g, actor)}, {E.ageOf(g, actor)} {ageWord(E.ageOf(g, actor))}</span></div>
        </div>
      )}
      {E.recallFor(g, p.eventId) && <p className="recall">↩ {E.recallFor(g, p.eventId)}</p>}
      <p className="story">{E.fillText(g, def.text, p.actorId, p.heirloom)}</p>
      <div className="choices">
        {def.choices.map((ch, i) => {
          const av = E.choiceAvailable(g, ch, E.relaxed(g, def));
          return (
            <button key={i} className="choice" disabled={!av.ok} onClick={() => apply((s) => E.resolveEvent(s, i), 'choice')}>
              <span className="choice-label">{E.fillText(g, ch.label, p.actorId, p.heirloom)}</span>
              <span className="hints">
                {!av.ok && <em className="hint bad">{av.why}</em>}
                {E.effectHints(ch).map((h, j) => <em key={j} className={'hint ' + (h.good ? 'good' : 'bad')}>{h.text}</em>)}
              </span>
            </button>
          );
        })}
      </div>
    </div>
  );
}

function MarriageCard({ g, p }: { g: GameState; p: Extract<Pending, { kind: 'marriage' }> }) {
  const apply = useStore((s) => s.apply);
  const who = g.characters[p.actorId];
  return (
    <div className="modal" role="dialog" aria-label="Сватовство">
      <div className="modal-kicker">Сватовство</div>
      <h2>{who.name} ищет {who.sex === 'm' ? 'невесту' : 'жениха'}</h2>
      <p className="story">{who.id === g.headId && !Object.values(g.characters).some((c) => c.spouseId === who.id) && g.turn <= 2
        ? `Однажды у реки ${who.name} ${who.sex === 'm' ? 'встретил' : 'встретила'} людей из соседнего племени. Двое из них не сводят с ${who.sex === 'm' ? 'него' : 'неё'} глаз. С кем ${who.name} разделит огонь?`
        : `${who.name} (${E.ageOf(g, who)} ${ageWord(E.ageOf(g, who))}) в возрасте, когда пора создавать семью. Есть две партии.`}</p>
      <p className="muted small">Супруг войдёт в род и будет жить в доме: +1,2 достатка расходов на пропитание каждые 10 лет. Каждая его черта с шансом 30% перейдёт к детям. Знатный род даёт +6 Славы.</p>
      <p className="muted small lineage-odds">Дети пары: в вашем роду — {Math.round((1 - E.spouseLineChance(g)) * 100)}%, в роду супруга — {Math.round(E.spouseLineChance(g) * 100)}% (у знатной партии {Math.round(E.spouseLineChance(g, true) * 100)}%). Пока в роду меньше трёх молодых наследников, все дети остаются у вас{g.traditions.includes('ancestors') ? '; традиция «Память предков» удерживает детей в роду' : ''}.</p>
      <div className="cands">
        {p.candidates.map((c, i) => (
          <button key={i} className="cand" onClick={() => apply((s) => E.resolveMarriage(s, i), 'chime')}>
            <Portrait c={{ id: 'cand-' + c.name + i, look: c.look, sex: c.sex } as never} age={c.age} era={g.era} size={56} />
            <b>{c.name}</b>
            <span>{c.age} {ageWord(c.age)}{c.noble ? ' · знатный род' : ''}</span>
            <TraitList ids={c.traits} />
            <span className="btn primary small">Выбрать</span>
          </button>
        ))}
      </div>
      <button className="btn ghost" onClick={() => apply((s) => E.resolveMarriage(s, null), 'click')}>Пока не время</button>
    </div>
  );
}

function SuccessionCard({ g, p }: { g: GameState; p: Extract<Pending, { kind: 'succession' }> }) {
  const apply = useStore((s) => s.apply);
  const cands = E.successionCandidates(g);
  const [heir, setHeir] = useState(cands[0]?.id);
  const [test, setTest] = useState<E.Testament>('equal');
  const dead = g.characters[p.deceasedId];
  return (
    <div className="modal wide" role="dialog" aria-label="Наследие">
      <div className="modal-kicker">Смена поколений</div>
      <h2>{dead.name} {dead.sex === 'm' ? 'ушёл' : 'ушла'} из жизни</h2>
      <div className="actor-line">
        <Portrait c={dead} age={E.ageOf(g, dead)} era={g.era} size={48} dead />
        <div><b>{dead.name}</b><span>{dead.sex === 'm' ? 'прожил' : 'прожила'} {E.ageOf(g, dead)} {ageWord(E.ageOf(g, dead))} · {dead.deathCause}</span></div>
      </div>
      <p className="muted small">Это смена поколения внутри рода, не смена эпохи. Семья, полка реликвий ({E.relics(g).length}) и изобретения остаются; меняется только глава.</p>
      <p className="story">Род должен выбрать нового главу. Наследник примет реликвии ({g.heirlooms.map((h) => HEIRLOOMS[h.id].name).join(', ') || 'нет'}) и, если был близок с предшественником, переймёт одну из его черт.</p>
      <h3>Наследник</h3>
      <div className="heirs">
        {cands.map((c) => {
          const a = E.ageOf(g, c);
          return (
            <button key={c.id} className={'heir' + (heir === c.id ? ' on' : '')} onClick={() => setHeir(c.id)}>
              <Portrait c={c} age={a} era={g.era} size={46} />
              <div className="heir-info">
                <b>{c.name}</b>
                <span>{E.relationTo(g, c, dead)} · {a} {ageWord(a)}{a < 16 ? ' · юн' : ''}</span>
                <Traits ids={c.traits} />
                <div className="loyal-row small"><span>Близость к {dead.name}: {c.loyalty >= 40 ? 'переймёт черту' : 'черту не переймёт'}</span><div className="loyal" data-tip="Доверие к ушедшему главе. От 40 и выше наследник перенимает одну из его черт."><i style={{ width: `${(c.loyalty + 100) / 2}%` }} /><em style={{ left: '70%' }} /></div></div>
                {c.id === g.heirId && <span className="badge">назначен заранее</span>}
              </div>
            </button>
          );
        })}
      </div>
      <h3>Завет</h3>
      <div className="testaments">
        {E.TESTAMENTS.map((t) => (
          <button key={t.id} className={'testament' + (test === t.id ? ' on' : '')} onClick={() => setTest(t.id)}>
            <b>{t.name}</b><span>{t.desc}</span>
          </button>
        ))}
      </div>
      <button className="btn primary big" disabled={!heir} onClick={() => heir && apply((s) => E.resolveSuccession(s, heir, test), 'chime')}>Утвердить наследника</button>
    </div>
  );
}

function EraCard({ g, p }: { g: GameState; p: Extract<Pending, { kind: 'era' }> }) {
  const apply = useStore((s) => s.apply);
  const e = ERAS[p.to];
  const st = E.eraStatus(g);
  const news = (g.world?.news ?? []).filter((n) => n.era === p.from).slice(-2);
  const mine = (g.inventions ?? []).filter((i) => i.era === p.from).map((i) => INV[i.id]?.name).filter(Boolean);
  const newInv = INVENTIONS.filter((d) => d.era === p.to);
  return (
    <div className="era-overlay" role="dialog" aria-label="Новая эпоха открыта">
      <div className="era-card">
        <div className="modal-kicker">Новая эпоха открыта · {e.epoch}</div>
        <h1>{e.name}</h1>
        <p>Мир меняется. Новые знания и возможности становятся частью жизни людей. Ваша семья готова сделать следующий шаг.</p>
        <div className="era-why">
          <p><b>Почему сейчас:</b> «{st.keyName}» {st.keyBy === 'family' ? 'открыто вашим родом' : 'уже известно другим народам'}; род подготовился — {mine.join(', ') || '—'}.</p>
          {news.map((n, i) => <p key={i} className="muted small">🌍 {n.text}</p>)}
          <p><b>Что изменится:</b> {e.intro} Новые занятия: {Object.values(e.focusNames).join(', ')}. Новые изобретения: {newInv.map((d) => d.name).join(', ')}.</p>
          <p><b>Что останется:</b> вся семья, глава и наследники, достаток и показатели, все {E.relics(g).length} реликвий на полке, традиции. Дом перестроится, но это тот же дом.</p>
          <p className="muted small">Неизобретённое из этой эпохи останется доступным и позже. Если остаться, кнопка перехода будет ждать у цели эпохи — сама эпоха не сменится.</p>
        </div>
        <p><b>Перейти в новую эпоху?</b></p>
        <div className="row-center">
          <button className="btn ghost big" onClick={() => apply((s) => E.declineEra(s), 'click')}>Пока остаться</button>
          <button className="btn primary big" onClick={() => apply((s) => E.resolveEra(s), 'era')}>Да, перейти</button>
        </div>
      </div>
    </div>
  );
}

function FinaleCard({ g }: { g: GameState }) {
  const apply = useStore((s) => s.apply);
  return (
    <div className="modal wide finale" role="dialog" aria-label="Последняя глава">
      <div className="modal-kicker">Последняя глава</div>
      <h2>Наследие рода {g.familyName}</h2>
      <p className="story">От костра под скалой до звёзд за окном прошло {g.year} лет. Сменилось {g.heads.length} глав рода. Теперь {E.head(g).name} должен{E.head(g).sex === 'f' ? 'на' : ''} решить, каким будет итог всей истории.</p>
      <div className="choices">
        {E.FINALE_CHOICES.map((c) => (
          <button key={c.id} className={'choice' + (c.id === 'ai' ? ' main-choice' : '')} onClick={() => apply((s) => E.resolveFinale(s, c.id), 'era')}>
            <span className="choice-label">{c.label}</span><span className="hints"><em className="hint">{c.desc}</em></span>
          </button>
        ))}
      </div>
    </div>
  );
}

export function QueueModal() {
  const g = useStore((s) => s.game);
  if (!g || g.phase !== 'play' || !g.queue.length) return null;
  const p = g.queue[0];
  const body = p.kind === 'event' ? <EventCard g={g} p={p} />
    : p.kind === 'marriage' ? <MarriageCard g={g} p={p} />
    : p.kind === 'succession' ? <SuccessionCard g={g} p={p} />
    : p.kind === 'era' ? <EraCard g={g} p={p} />
    : <FinaleCard g={g} />;
  if (p.kind === 'era') return body;
  return <div className="modal-wrap" key={g.turn + ':' + g.queue.length}>{body}</div>;
}

export function StoryCard() {
  const story = useStore((s) => s.story);
  const close = useStore((s) => s.closeStory);
  const g = useStore((s) => s.game);
  if (!story || !g) return null;
  const people = story.ids.map((id) => g.characters[id]).filter(Boolean);
  return (
    <div className="modal-wrap dim">
      <div className="modal story-card" role="dialog" aria-label={story.title}>
        <div className="modal-kicker" style={{ justifyContent: 'center' }}>Летопись рода · год {g.year}</div>
        <h2>{story.title}</h2>
        {people.length > 0 && <div className="pair">{people.map((c) => <Portrait key={c.id} c={c} age={E.ageOf(g, c)} era={g.era} size={64} dead={c.status === 'dead'} />)}</div>}
        {story.chips.length > 0 && <div className="chips">{story.chips.map((c, i) => <span key={i} className={'chip ' + (c.good ? 'good' : 'bad')}>{c.text}</span>)}</div>}
        <p className="story">{story.text}</p>
        <button className="btn primary big" onClick={close} autoFocus>Продолжить</button>
      </div>
    </div>
  );
}

export function TipCard() {
  const g = useStore((s) => s.game);
  const story = useStore((s) => s.story);
  const losses = useStore((s) => s.losses);
  const apply = useStore((s) => s.apply);
  if (!g || story || losses.length || g.queue.length) return null;
  const tip = E.dueTips(g)[0];
  if (!tip) return null;
  return (
    <div className="modal-wrap dim">
      <div className="modal story-card tip-card" role="dialog" aria-label={tip.title}>
        <div className="modal-kicker" style={{ justifyContent: 'center' }}>Как это устроено</div>
        <h2>{tip.title}</h2>
        <p className="story">{tip.text.replace('«Наскальные рисунки» (потом — письмо, книги, лаборатории)', `«${ERAS[g.era].focusNames.lore}»`).replace('(занятие вроде «Охоты»)', `(занятие «${ERAS[g.era].focusNames.craft}»)`).replace('«Костёр»', `«${ERAS[g.era].focusNames.hearth}»`).replace('«Тотем племени»', `«${ERAS[g.era].focusNames.community}»`)}</p>
        <button className="btn primary big" onClick={() => apply((s) => E.markTip(s, tip.id), 'click')} autoFocus>Понятно</button>
      </div>
    </div>
  );
}

export function LossCard() {
  const losses = useStore((s) => s.losses);
  const close = useStore((s) => s.closeLosses);
  const g = useStore((s) => s.game);
  const story = useStore((s) => s.story);
  if (!g || !losses.length) return null;
  void story;
  const people = losses.map((l) => ({ l, c: g.characters[l.id] })).filter((x) => x.c);
  const dead = people.filter((x) => x.l.kind === 'dead').length;
  const left = people.length - dead;
  const title = dead && left ? 'Утраты рода' : dead ? (dead > 1 ? 'Род простился со своими' : `${people[0].c.name} ${people[0].c.sex === 'm' ? 'ушёл' : 'ушла'} из жизни`) : (left > 1 ? 'Они покинули дом' : `${people[0].c.name} ${people[0].c.sex === 'm' ? 'покинул' : 'покинула'} дом`);
  return (
    <div className="modal-wrap dim loss-wrap">
      <div className="modal story-card loss-card" role="dialog" aria-label={title} style={{ zIndex: 60 }}>
        <div className="modal-kicker" style={{ justifyContent: 'center' }}>Летопись рода · год {g.year}</div>
        <h2>{title}</h2>
        <div className="losses">
          {people.map(({ l, c }) => {
            const a = E.ageOf(g, c);
            return (
              <div key={c.id} className={'loss ' + l.kind}>
                <Portrait c={c} age={a} era={g.era} size={56} dead={l.kind === 'dead'} />
                <div>
                  <b>{c.name}{l.kind === 'dead' ? ' †' : ''}</b>
                  <span className="muted small">{a} {ageWord(a)} · {E.relationToHead(g, c)}</span>
                  <span>{l.kind === 'dead' ? (l.why.charAt(0).toUpperCase() + l.why.slice(1)) : l.why}</span>
                </div>
              </div>
            );
          })}
        </div>
        <p className="muted small">{dead ? 'Их имена остаются в древе и летописи рода. ' : ''}{left ? 'Ушедшие живы, но больше не живут с семьёй и не наследуют. ' : ''}Пропитание семьи дешевеет на 1,2 за каждого, но рук в доме меньше.</p>
        <button className="btn primary big" onClick={close} autoFocus>Продолжить</button>
      </div>
    </div>
  );
}

export function TimeWarp() {
  const w = useStore((s) => s.warp);
  if (!w) return null;
  return (
    <div className="warp" key={w.key} aria-hidden onAnimationEnd={(e) => { if (e.target === e.currentTarget) useStore.setState({ warp: null }); }}>
      <div className="warp-text">
        <span className="warp-small">минули века</span>
        <span className="warp-years"><s>{ERAS[w.from].epoch}</s> <b>{ERAS[w.to].epoch}</b></span>
        <span className="warp-line" />
        <h1>{ERAS[w.to].name}</h1>
      </div>
    </div>
  );
}
