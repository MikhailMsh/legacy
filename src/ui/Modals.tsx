import { useEffect, useState } from 'react';
import { useStore } from '../store';
import * as E from '../game/engine';
import { INV, INVENTIONS } from '../game/data/inventions';
import { eventDef } from '../game/data/events';
import { ERAS, ERA_GOALS, FOCUS_STAT, HEIRLOOMS, STAT_NAMES, TRAITS } from '../game/data/core';
import type { GameState, Pending, StatKey } from '../game/types';
import { Icon, Portrait, PropIcon, StatIcon } from './icons';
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
  const def = eventDef(p.eventId, g.era);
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
  const newInv = INVENTIONS.filter((d) => d.era === p.to && !d.branch).slice(0, 3).map((d) => `${d.icon} ${d.name}`);
  return (
    <div className="era-overlay" role="dialog" aria-label="Новая эпоха открыта">
      <div className="era-card compact" data-era={p.to}>
        <div className="modal-kicker">Новая эпоха открыта</div>
        <h1 className="era-font">{e.name}</h1>
        <p className="era-epoch">{e.epoch}</p>
        <p>{e.intro}</p>
        <div className="era-new">
          <div><span>Новые занятия</span><b>{Object.values(e.focusNames).join(' · ')}</b></div>
          <div><span>Впереди</span><b>{newInv.join(' · ')}</b></div>
        </div>
        <p className="muted small">Семья, достаток и все реликвии остаются с вами. Можно и задержаться — эпоха подождёт.</p>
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
      <p className="story">От костра под скалой до звёзд за окном прошло {g.year} лет. Сменилось {g.heads.length} глав рода. Разум, собранный из памяти всех поколений, готов проснуться. {E.head(g).name} должен{E.head(g).sex === 'f' ? 'на' : ''} решить: запустить его — или остановиться и искать другой путь.</p>
      {g.stats.unity < 35 && <p className="recall">В доме мало тепла (Единство {g.stats.unity}%). Разум учится на семье — неизвестно, каким он выйдет.</p>}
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
  const trip = useStore((s) => s.trip);
  if (!g || g.phase !== 'play' || !g.queue.length || (trip && trip.phase !== 'back')) return null;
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
  const trip = useStore((s) => s.trip);
  if (!story || !g || (trip && trip.phase !== 'back')) return null;
  const people = story.ids.map((id) => g.characters[id]).filter(Boolean);
  return (
    <div className="modal-wrap dim" onClick={(e) => e.target === e.currentTarget && close()}>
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

/** Guided tour: darkens the screen, cuts a lit window around the real element and explains it in one or two lines. */
export function TipCard() {
  const g = useStore((s) => s.game);
  const story = useStore((s) => s.story);
  const losses = useStore((s) => s.losses);
  const apply = useStore((s) => s.apply);
  const trip = useStore((s) => s.trip);
  const tip = g && !story && !losses.length && !g.queue.length && !trip ? E.dueTips(g)[0] : undefined;
  const [rect, setRect] = useState<DOMRect | null>(null);
  useEffect(() => {
    if (!tip?.target) { setRect(null); return; }
    let raf = 0, last = '';
    const tick = () => {
      const el = document.querySelector(`[data-tour="${tip.target}"]`) as HTMLElement | null;
      const r = el?.getBoundingClientRect();
      const key = r ? `${r.x | 0},${r.y | 0},${r.width | 0},${r.height | 0}` : '';
      if (key !== last) { last = key; setRect(r && r.width > 0 ? r : null); }
      raf = requestAnimationFrame(tick);
    };
    tick();
    return () => cancelAnimationFrame(raf);
  }, [tip?.id, tip?.target]);
  if (!g || !tip) return null;
  const all = E.dueTips(g).length;
  const next = () => apply((s) => E.markTip(s, tip.id), 'click');
  if (tip.ask) {
    return (
      <div className="modal-wrap dim">
        <div className="modal story-card tip-card" role="dialog" aria-label={tip.title}>
          <h2>{tip.title}</h2>
          <p className="story">{tip.text}</p>
          <div className="modal-actions">
            <button className="btn" onClick={() => apply(E.skipTour, 'click')}>Нет, сам разберусь</button>
            <button className="btn primary" onClick={next} autoFocus>Да, покажите</button>
          </div>
        </div>
      </div>
    );
  }
  const pad = 8, W = 300;
  const vw = window.innerWidth, vh = window.innerHeight;
  let box: React.CSSProperties = { left: vw / 2 - W / 2, top: vh / 2 - 80 };
  let arrow: 'up' | 'down' | null = null;
  if (rect) {
    const below = rect.bottom + 14 + 150 < vh;
    const left = Math.max(12, Math.min(vw - W - 12, rect.left + rect.width / 2 - W / 2));
    box = below ? { left, top: rect.bottom + pad + 12 } : { left, bottom: vh - rect.top + pad + 12 };
    arrow = below ? 'up' : 'down';
  }
  const ax = rect ? Math.max(16, Math.min(W - 16, rect.left + rect.width / 2 - (box.left as number))) : 0;
  return (
    <div className="tour" role="dialog" aria-label={tip.title}>
      {rect ? <div className="tour-hole" style={{ left: rect.left - pad, top: rect.top - pad, width: rect.width + pad * 2, height: rect.height + pad * 2 }} />
        : <div className="tour-dim" />}
      <div className={'tour-box' + (arrow ? ' ' + arrow : '')} style={{ ...box, width: W, ['--ax' as string]: `${ax}px` }}>
        <b>{tip.title}</b>
        <p>{tip.text}</p>
        <div className="tour-actions">
          <button className="link" onClick={() => apply(E.skipTour, 'click')}>Пропустить обучение</button>
          <button className="btn primary small" onClick={next} autoFocus>{all > 1 ? 'Дальше' : 'Понятно'}</button>
        </div>
      </div>
    </div>
  );
}

const NO_LOSSES: never[] = [];
export function LossCard() {
  const trip = useStore((s) => s.trip);
  const allLosses = useStore((s) => s.losses);
  const losses = trip && trip.phase !== 'back' ? NO_LOSSES : allLosses;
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
    <div className="modal-wrap dim loss-wrap" onClick={(e) => e.target === e.currentTarget && close()}>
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
      <div className="warp-text" data-era={w.to}>
        <span className="warp-small">минули века</span>
        <span className="warp-years"><s>{ERAS[w.from].epoch}</s> <b>{ERAS[w.to].epoch}</b></span>
        <span className="warp-line" />
        <h1 className="era-font">{ERAS[w.to].name}</h1>
      </div>
    </div>
  );
}

const TRIP_SKY = ['#3a2a3f', '#6b5a3a', '#4a6a8a', '#3d4a5e', '#5a5048', '#2f4a6a', '#0d1630'];
const TRIP_LAND = ['#4a3a2a', '#6a7a3a', '#8a7a4a', '#3a5a32', '#4a4a44', '#3a5a4a', '#2a2a48'];
/** The road: while the party is away, a strip of landscape scrolls by, then the outcome of the journey. */
export function TravelCard() {
  const trip = useStore((s) => s.trip);
  const endTrip = useStore((s) => s.endTrip);
  const [ready, setReady] = useState(false);
  useEffect(() => { setReady(false); if (trip?.phase === 'away') { const t = setTimeout(() => setReady(true), 1800); return () => clearTimeout(t); } }, [trip?.phase]);
  if (!trip || trip.phase === 'back') return null;
  const e = trip.era;
  return (
    <div className={'travel' + (trip.phase === 'out' ? ' leaving' : '')}>
      {trip.phase === 'away' && (
        <div className="travel-card">
          <div className="travel-band" style={{ ['--sky' as string]: TRIP_SKY[e], ['--land' as string]: TRIP_LAND[e] }}>
            <div className="tb-sun" />
            <div className="tb-layer far" /><div className="tb-layer mid" /><div className="tb-layer near" />
            <div className="tb-walkers">{trip.ids.map((id, i) => <i key={id} style={{ animationDelay: `${i * 0.18}s` }} />)}{!trip.ids.length && <i />}</div>
          </div>
          <div className="travel-text">
            <div className="modal-kicker">{trip.name} · 10 лет в пути</div>
            <p className={ready ? 'show' : ''}>{ready ? trip.text : 'Дорога, дорога, дорога…'}</p>
            <button className="btn primary" disabled={!ready} onClick={endTrip}>Вернуться домой</button>
          </div>
        </div>
      )}
    </div>
  );
}

const chip = (o: Partial<Record<StatKey, number>> | undefined, sign = 1) => (Object.entries(o ?? {}) as [StatKey, number][]).filter(([, n]) => n).map(([k, n]) => <span key={k + sign} className={'gain ' + (n * sign > 0 ? 'up' : 'down')}><StatIcon k={k} size={15} />{n * sign > 0 ? '+' : '−'}{Math.abs(n)}</span>);
const HARM: Record<string, string> = { wound: 'рана', death: 'гибель', loss: 'убытки', shame: 'позор' };
/** On the road: the party, its strength, the find at hand and what came of it. */
export function PlaceHud() {
  const g = useStore((s) => s.game);
  const trip = useStore((s) => s.trip);
  const spot = useStore((s) => s.spot);
  const setSpot = useStore((s) => s.setSpot);
  const goHome = useStore((s) => s.goHome);
  const decide = useStore((s) => s.decide);
  const leadBy = useStore((s) => s.leadBy);
  const acting = useStore((s) => s.acting);
  const outcome = useStore((s) => s.outcome);
  const closeOutcome = useStore((s) => s.closeOutcome);
  const veil = useStore((s) => s.veil);
  const [greeted, setGreeted] = useState(-1);
  const v = g?.visit;
  // a reload in the middle of a visit: bring the view back to the place
  useEffect(() => {
    if (v && !trip) useStore.setState({ trip: { phase: 'place', ids: v.party, name: E.DEED_NAMES.explore[v.era], era: v.era } });
  }, [v, trip]);
  const here = trip?.phase === 'place' && !!v;
  useEffect(() => { document.body.classList.toggle('in-place', here); return () => document.body.classList.remove('in-place'); }, [here]);
  useEffect(() => {
    if (!here) return;
    const key = (e: KeyboardEvent) => {
      const S = useStore.getState();
      if (S.outcome >= 0) { if (e.key === 'Enter' || e.code === 'Space') { e.preventDefault(); S.closeOutcome(); } return; }
      if (S.spot && ['1', '2', '3'].includes(e.key)) S.decide(S.spot, +e.key - 1);
      if (e.key === 'Escape' && S.spot) S.setSpot(null);
    };
    window.addEventListener('keydown', key); return () => window.removeEventListener('keydown', key);
  }, [here]);
  if (!g || !v || !here) return null;
  const land = E.LANDS[v.era][v.land]; const w = E.WEATHER[v.weather];
  const f = spot ? E.findOf(v, spot) : undefined;
  const last = outcome >= 0 ? v.log[outcome] : undefined;
  const dash = E.lastDash(g); const nobody = !v.party.length;
  const left = v.finds.filter((x) => E.spotOpen(g, x)).length;
  const fresh = greeted !== v.seed && v.log.length === 0 && !f && !veil;
  const lead = g.characters[v.lead];
  return (
    <>
      <div className="place-head">
        <h2 className="era-font" data-era={v.era}>{land.name}</h2>
        <p>{land.intro}</p>
        {v.weather !== 'clear' && <span className="weather-tag" data-tip={w.desc}>{w.name}. {w.desc}</span>}
      </div>
      <div className="place-foot">
        {fresh && (
          <div className="panel find-card hello">
            <div className="find-main">
              <b>Дошли. Сил хватит на {v.max === 1 ? 'одно дело' : v.max < 5 ? `${v.max} дела` : `${v.max} дел`} из {v.finds.length}.</b>
              {v.why && <p className="why">{v.why}</p>}
              <p>Нажмите на находку, чтобы подойти. Нажмите на человека, чтобы вёл он: у каждого своя удача.</p>
            </div>
            <button className="btn primary" autoFocus onClick={() => setGreeted(v.seed)}>Осмотреться</button>
          </div>
        )}
        {f && !last && !acting && (
          <div className="panel find-card">
            <button className="x" onClick={() => setSpot(null)} aria-label="Отойти"><Icon name="close" size={16} /></button>
            <div className="find-top"><PropIcon name={f.parts[0][0]} size={64} /><div><b className="find-name">{f.name}</b><p>{f.text}</p></div></div>
            {dash && <p className="dash">Сил нет. Последний рывок: риск вдвое выше.</p>}
            <div className="find-choices">
              {f.choices.map((c, i) => {
                const o = E.findOdds(g, c);
                const short = (Object.entries(o.cost) as [StatKey, number][]).some(([k, n]) => g.stats[k] < n) || (!!c.stake && g.stats.wealth < 10);
                const lvl = o.p > 0.45 ? 'high' : o.p > 0.22 ? 'mid' : 'low';
                return (
                  <button key={i} className="find-choice" disabled={short} onClick={() => decide(f.id, i)}>
                    <b>{c.label}</b>
                    <span className="gains">{chip(o.cost, -1)}{chip(o.eff)}{c.stake && <span className="gain up"><StatIcon k="wealth" size={15} />весь достаток ×{String(c.stake).replace('.', ',')}</span>}{c.relic && <span className="gain up">реликвия</span>}{short && <span className="gain down">не хватает достатка</span>}</span>
                    {c.risk ? <span className={'risk ' + (v.weather === 'fog' ? 'mid' : lvl)}><i style={{ width: v.weather === 'fog' ? '50%' : `${Math.round(o.p * 100)}%` }} /><em>{v.weather === 'fog' ? 'риск не виден' : `риск ${Math.round(o.p * 100)}%`} · {c.stake ? 'сгорит всё' : HARM[c.risk.harm]}</em></span> : <span className="risk none"><em>без риска</em></span>}
                    {o.helps.length > 0 && <small>{o.helps.join(' · ')}</small>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {last && (
          <div className={'panel find-card result ' + (last.ok ? 'good' : 'bad')}>
            <div className="find-main"><b>{last.died ? 'Беда' : last.ok ? 'Удача' : 'Не вышло'}</b><p>{last.text}</p><span className="gains">{chip(last.d)}</span></div>
            <button className="btn primary" autoFocus onClick={closeOutcome}>Дальше</button>
          </div>
        )}
        {!fresh && !acting && !last && (
          <div className="panel place-bar">
            <div className="walkers">
              {v.party.map((id) => { const c = g.characters[id]; if (!c) return null; const a = E.ageOf(g, c); const tr = c.traits.map((t) => TRAITS[t].name.toLowerCase()).join(', ');
                return <button key={id} className={'walker' + (id === v.lead ? ' on' : '')} onClick={() => leadBy(id)} data-tip={`${c.name}, ${a} ${ageWord(a)}${tr ? `: ${tr}` : ''}. Нажмите, чтобы вёл этот человек`}><Portrait c={c} age={a} era={g.era} size={44} /><span>{c.name}</span></button>; })}
            </div>
            <div className="strength" data-tip={v.why || 'Каждая находка отнимает одну силу'}>
              <span className="pips">{Array.from({ length: v.max }, (_, i) => <i key={i} className={i < v.picks ? 'on' : ''} />)}</span>
              <em>{nobody ? 'Идти некому' : v.picks > 0 && left ? `Силы: ${v.picks}. Ведёт ${lead?.name}` : dash && left ? 'Сил нет. Можно рискнуть ещё раз' : 'Пора домой'}</em>
            </div>
            <button className={'btn' + (v.picks === 0 || nobody || !left ? ' primary' : '')} onClick={goHome}>Домой</button>
          </div>
        )}
      </div>
    </>
  );
}

/** Between the house and a place: the screen blurs, footsteps cross it, «Загрузка». */
// A real bare footprint (game-icons.net, CC BY 3.0), left foot; the right one is its mirror.
const FOOT = 'M246.625 18.375c-11.817-.153-23.918 8.608-29.375 22.438c-6.716 17.02-.85 35.28 13.094 40.78c13.943 5.502 30.69-3.822 37.406-20.843c6.716-17.02.85-35.28-13.094-40.78a22.5 22.5 0 0 0-8.03-1.595zm74.75 15.938c-10.97.006-22.743 6.024-30.78 16.874c-12.25 16.534-11.2 38.06 2.342 48.094c13.544 10.035 34.44 4.754 46.688-11.78c12.25-16.534 11.2-38.06-2.344-48.094c-4.654-3.45-10.16-5.097-15.905-5.093zm67.25 37.53c-10.336-.127-21.542 4.263-30.47 12.907c-15.87 15.368-18.525 38.344-5.936 51.344c12.587 13 35.66 11.086 51.53-4.28c15.87-15.37 18.526-38.345 5.938-51.345c-5.508-5.69-13.024-8.527-21.063-8.626zm-156.438 32.063c-22.51-.28-44.378 6.893-63.5 24C107.65 182.513 48.192 261.012 28.28 386.97C5.023 534.1 186.257 507.523 168.313 428.936c-22.922-100.387 34.13-141.11 108-124.156c32.838 7.54 66.54-4.9 86-40.436c23.402-42.733-7.428-106.817-62.875-139.625c-21.61-12.79-44.74-20.534-67.25-20.814zM449.438 134c-10.52.022-21.654 2.82-32.093 8.625c-27.837 15.48-40.15 46.51-27.47 69.313c12.682 22.802 45.54 28.73 73.376 13.25s40.118-46.51 27.438-69.313c-7.926-14.252-23.717-21.91-41.25-21.875z';
/** Someone walks across the screen from left to right, along a gently winding path. */
const STEPS = Array.from({ length: 10 }, (_, i) => { const x = 50 + i * 69; const y = 65 + Math.sin(i * 0.75) * 9, slope = Math.cos(i * 0.75) * 6; return { x, y: y + (i % 2 ? 17 : -17), a: 90 + slope + (i % 2 ? 5 : -5), left: i % 2 === 0 }; });
export function Veil() {
  const veil = useStore((s) => s.veil);
  if (!veil) return null;
  return (
    <div className="veil">
      <svg className="steps" viewBox="0 0 720 130" aria-hidden>{STEPS.map((s, i) => (
        <g key={i} transform={`translate(${s.x} ${s.y}) rotate(${s.a}) scale(${s.left ? 1 : -1} 1)`}><path className="foot" style={{ animationDelay: `${i * 0.26}s` }} d={FOOT} transform="scale(.1) rotate(-22) translate(-245 -270)" /></g>))}</svg>
      <div className="veil-text">Загрузка</div>
    </div>
  );
}


/** Outfitting a journey: who goes and what they take. */
export function Outfit() {
  const g = useStore((s) => s.game);
  const apply = useStore((s) => s.apply);
  const setOverlay = useStore((s) => s.setOverlay);
  if (!g || g.deed !== 'explore') return null;
  const plan = g.deedPlan;
  const party = new Set(E.explorersFor(g).map((c) => c.id));
  const opts = E.partyOptions(g);
  const full = party.size >= 3;
  const supplies = ['food', 'arms', 'gifts'] as E.Supply[];
  const spent = supplies.filter((k) => plan?.[k]).reduce((a, k) => a + E.supplyCost(g, k), 0);
  const home = Math.round(15 * party.size);
  const str = E.strengthOf(E.explorersFor(g), 'clear', { food: !!plan?.food });
  return (
    <div className="modal-wrap dim">
      <div className="modal outfit" data-outfit>
        <div className="modal-kicker">{E.deedStatus(g, 'explore').name}</div>
        <h2>Кто идёт</h2>
        <div className="outfit-party">
          {opts.map(({ c, ok, why }) => {
            const on = party.has(c.id);
            const a = E.ageOf(g, c);
            const off = !on && (!ok || full);
            return (
              <button key={c.id} className={'outfit-who' + (on ? ' on' : '')} disabled={off || (on && party.size <= 1)} onClick={() => apply((s) => E.setPlan(s, { who: c.id }), 'click')}
                data-tip={!ok ? why : full && !on ? 'В путь — не больше троих' : undefined}>
                <Portrait c={c} age={a} era={g.era} size={48} />
                <b>{c.name}</b>
                <span>{a} {ageWord(a)}{c.id === g.headId ? ' · глава' : ''}</span>
                {!ok && <em>{why}</em>}
              </button>
            );
          })}
        </div>
        <h2>Что взять</h2>
        <div className="outfit-supplies">
          {supplies.map((k) => {
            const cost = E.supplyCost(g, k);
            const on = !!plan?.[k];
            const cant = !on && spent + cost > g.stats.wealth;
            return (
              <button key={k} className={'outfit-sup' + (on ? ' on' : '')} disabled={cant} onClick={() => apply((s) => E.setPlan(s, { supply: k }), 'click')}>
                <b>{E.SUPPLY[k].name}</b><span>{E.SUPPLY[k].desc}</span><em>{cant ? 'Не хватает достатка' : `−${cost} достатка`}</em>
              </button>
            );
          })}
        </div>
        <div className="outfit-strength"><span className="pips">{Array.from({ length: str.n }, (_, i) => <i key={i} className="on" />)}</span><b>Сил на {str.n} из 5 находок</b>{str.why && <small>{str.why}</small>}</div>
        <p className="muted small">Дома работа слабее на {home}%. {party.has(g.headId) ? 'Глава уходит: единство −5.' : ''}</p>
        <div className="row-end">
          <button className="btn ghost" onClick={() => { apply((s) => E.chooseDeed(s, 'explore'), 'click'); setOverlay(null); }}>Остаться дома</button>
          <button className="btn primary" onClick={() => setOverlay(null)}>В путь{spent ? ` (−${spent})` : ''}</button>
        </div>
      </div>
    </div>
  );
}
