import { Footsteps } from './Footsteps';
import { HOME_SAY, SOUTH_SAY, TRIP_SAY } from '../game/data/waiting';
import { DARE, farewell, HOME } from '../game/data/heroes';
import { useEffect, useRef, useState } from 'react';
import { audio } from '../audio/audio';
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

/** The line of luck: green is luck, red is trouble, each as long as its chance. */
function Lot({ p, at, ok, quick }: { p: number; at: number; ok: boolean; quick: boolean }) {
  const pin = useRef<HTMLElement>(null), [done, setDone] = useState(false);
  useEffect(() => {
    const x = (v: number) => `${v * 100}%`; pin.current?.animate([{ left: x(0.02), easing: 'ease-in-out' }, { left: x(0.98), offset: 0.3, easing: 'ease-in-out' }, { left: x(0.06), offset: 0.58, easing: 'ease-in-out' }, { left: x(at < 0.5 ? 0.9 : 0.96), offset: 0.78, easing: 'cubic-bezier(.3,0,.2,1)' }, { left: x(at) }], { duration: 1700, fill: 'forwards' });
    const id = setTimeout(() => setDone(true), 1740); return () => clearTimeout(id);
  }, [at]);
  useEffect(() => { const u = pin.current; if (!quick || !u) return; const from = getComputedStyle(u).left; u.getAnimations().forEach((a) => a.cancel()); u.animate([{ left: from, easing: 'ease-out' }, { left: `${at * 100}%` }], { duration: 160, fill: 'forwards' }); setDone(true); }, [quick, at]);
  return <span className={'lot' + (done ? (ok ? ' won' : ' lost') : '')}><span className="lot-line"><i style={{ width: `${(1 - p) * 100}%` }} /><u ref={pin} /></span><b>{done ? (ok ? 'Повезло!' : 'Не повезло') : 'Жребий брошен…'}</b></span>;
}
function EventCard({ g, p }: { g: GameState; p: Extract<Pending, { kind: 'event' }> }) {
  const apply = useStore((s) => s.apply);
  const def = eventDef(p.eventId, g.era);
  // choosing a home: the land under the pointer appears round the house at once
  const look = (ch: (typeof def.choices)[number]) => { const h = ch.effects.find((e) => e.t === 'home'); if (h && h.t === 'home') useStore.setState({ homePreview: h.id }); };
  useEffect(() => () => useStore.setState({ homePreview: null }), [p.eventId]);
  const actor = p.actorId ? g.characters[p.actorId] : undefined;
  // the pointer on a choice shows on the stores themselves what it would change
  const show = (ch: (typeof def.choices)[number] | null) => {
    if (!ch) { useStore.setState({ statHint: null }); return; } look(ch); const h: Partial<Record<StatKey, 'up' | 'down'>> = {};
    for (const e of ch.effects) { if (e.t === 'stat' && e.v) h[e.k] = e.v > 0 ? 'up' : 'down'; else if (e.t === 'stake') h.wealth = e.mult > 1 ? 'up' : 'down'; } useStore.setState({ statHint: h });
  };
  // a risk is drawn before the eyes: the lot runs along the line and stops where fate has put it
  const [lot, setLot] = useState<{ i: number; p: number; ok: boolean; at: number } | null>(null); const timer = useRef(0), busy = useRef(false);
  useEffect(() => () => { clearTimeout(timer.current); useStore.setState({ statHint: null }); }, [p.eventId]);
  const settle = (i: number) => { clearTimeout(timer.current); useStore.setState({ homePreview: null, statHint: null }); apply((s) => E.resolveEvent(s, i)); };
  const choose = (i: number) => {
    if (busy.current) return;
    const ch = def.choices[i]; if (!ch || !E.choiceAvailable(g, ch, E.relaxed(g, def)).ok) return; busy.current = true;
    const luck = ch.risk ? E.resolveEvent(g, i).lastResult?.luck : undefined, q = ch.risk ? E.riskP(g, ch) : 0;
    if (luck === undefined || q <= 0.01 || useStore.getState().settings.noLot || matchMedia('(prefers-reduced-motion: reduce)').matches) { audio.sfx('choice'); settle(i); return; }
    // the left part of the line is luck, the right one is trouble; the lot never stops on the very border
    const w = 1 - q, r = 0.18 + 0.64 * Math.random(); setLot({ i, p: q, ok: luck, at: luck ? w * r : w + q * r }); audio.sfx('dare');
    timer.current = window.setTimeout(() => shown(i, luck, 850), 1750);
  };
  const told = useRef(false), shown = (i: number, luck: boolean, ms: number) => { told.current = true; audio.sfx(luck ? 'good' : 'bad'); timer.current = window.setTimeout(() => settle(i), ms); };
  // any press hurries the lot: the pin slides at once to the place fate has already chosen, and one more press closes the card
  const [quick, setQuick] = useState(false);
  useEffect(() => {
    if (!lot) return; const hurry = (e: Event) => { if ((e as KeyboardEvent).repeat) return; clearTimeout(timer.current); if (told.current) { settle(lot.i); return; } setQuick(true); shown(lot.i, lot.ok, 650); };
    window.addEventListener('pointerdown', hurry); window.addEventListener('keydown', hurry); return () => { window.removeEventListener('pointerdown', hurry); window.removeEventListener('keydown', hurry); };
  }, [lot]); // eslint-disable-line react-hooks/exhaustive-deps
  return (
    <div className={'modal event-modal' + (def.crisis ? ' crisis' : '') + (lot ? ' drawing' : '')} role="dialog" aria-label={def.title}>
      <YearsLine g={g} />
      <div className="modal-kicker">{def.id === 'settle' || def.id.startsWith('law_') ? <span className="fun-tag">Навсегда</span> : def.id.startsWith('will_') ? <span className="fun-tag">Клятва</span> : def.id.startsWith('wish_') ? <span className="fun-tag">Затея</span> : def.id.startsWith('omen_') ? <span className="crisis-tag">Беда пришла</span> : def.crisis ? <span className="crisis-tag">Кризис</span> : def.id.startsWith('fun_') ? <span className="fun-tag">Казус</span> : null}{ERAS[g.era].name} · год рода {g.year}</div>
      <h2>{def.title}</h2>
      {actor && (
        <div className="actor-line">
          <Portrait c={actor} age={E.ageOf(g, actor)} era={g.era} size={62} />
          <div><b>{E.known(actor)}</b><span>{E.relationToHead(g, actor)}, {E.ageOf(g, actor)} {ageWord(E.ageOf(g, actor))}</span></div>
        </div>
      )}
      {E.recallFor(g, p.eventId) && <p className="recall">↩ {E.recallFor(g, p.eventId)}</p>}
      <p className="story">{E.fillText(g, def.text, p.actorId, p.heirloom)}</p>
      <div className="choices">
        {def.choices.map((ch, i) => {
          const av = E.choiceAvailable(g, ch, E.relaxed(g, def));
          return (
            <button key={i} className={'choice' + (lot ? (lot.i === i ? ' picked' : ' passed') : '')} disabled={!av.ok} style={{ animationDelay: `${0.12 + i * 0.06}s` }} onPointerEnter={() => show(ch)} onPointerLeave={() => show(null)} onFocus={() => show(ch)} onBlur={() => show(null)} onClick={() => choose(i)}>
              <span className="choice-label">{E.fillText(g, ch.label, p.actorId, p.heirloom)}</span>
              <span className="hints">
                {!av.ok && <em className="hint bad">{av.why}</em>}
                {E.effectHints(ch, g).map((h, j) => <em key={j} className={'hint ' + (h.good ? 'good' : 'bad')}>{h.text}</em>)}
              </span>
              {lot?.i === i && <Lot p={lot.p} at={lot.at} ok={lot.ok} quick={quick} />}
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
      <YearsLine g={g} />
      <div className="modal-kicker">Сватовство</div>
      <h2>{E.known(who)} ищет {who.sex === 'm' ? 'невесту' : 'жениха'}</h2>
      <p className="story">{who.id === g.headId && !Object.values(g.characters).some((c) => c.spouseId === who.id) && g.turn <= 2
        ? `Чужое племя у реки. С кем ${who.name} разделит огонь?`
        : `${E.ageOf(g, who)} ${ageWord(E.ageOf(g, who))}. Пора создавать семью.`}</p>
      <p className="muted small lineage-odds" data-tip={`Супруг живёт в доме: он ест 1 достаток. У знатной партии чаще забирают детей: ${Math.round(E.spouseLineChance(g, true) * 100)}%, зато +6 Славы. Пока молодых наследников меньше трёх, дети остаются у вас.`}>Дети останутся в вашем роду: {Math.round((1 - E.spouseLineChance(g)) * 100)}%</p>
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
      <YearsLine g={g} />
      <div className="modal-kicker">Смена поколений</div>
      <h2>{E.known(dead)} {dead.sex === 'm' ? 'ушёл' : 'ушла'} из жизни</h2>
      <div className="actor-line">
        <Portrait c={dead} age={E.ageOf(g, dead)} era={g.era} size={48} dead />
        <div><b>{E.known(dead)}</b><span>{dead.sex === 'm' ? 'прожил' : 'прожила'} {E.ageOf(g, dead)} {ageWord(E.ageOf(g, dead))} · {dead.deathCause}</span></div>
      </div>
      <h3>Наследник</h3>
      <div className="heirs">
        {cands.map((c) => {
          const a = E.ageOf(g, c);
          return (
            <button key={c.id} className={'heir' + (heir === c.id ? ' on' : '')} onClick={() => setHeir(c.id)}>
              <Portrait c={c} age={a} era={g.era} size={46} />
              <div className="heir-info">
                <b>{E.known(c)}</b>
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
      <div className="row-end"><button className="btn primary big" disabled={!heir} onClick={() => heir && apply((s) => E.resolveSuccession(s, heir, test), 'chime')}>Утвердить наследника</button></div>
    </div>
  );
}

function EraCard({ g, p }: { g: GameState; p: Extract<Pending, { kind: 'era' }> }) {
  const apply = useStore((s) => s.apply);
  const e = ERAS[p.to], offer = E.oathOffer(g, p.to), now = E.oathView(g); const [oath, setOath] = useState<string | undefined>(), [more, setMore] = useState(false);
  const newInv = INVENTIONS.filter((d) => d.era === p.to && !d.branch).slice(0, 3).map((d) => d.name);
  return (
    <div className="era-overlay" role="dialog" aria-label="Новая эпоха открыта">
      <div className="era-card compact" data-era={p.to}>
        <div className="modal-kicker">Новая эпоха открыта</div>
        <h1 className="era-font">{e.name}</h1>
        <p className="era-epoch">{e.epoch}</p>
        <p className="era-intro">{e.intro}</p>
        <div className="era-ahead"><span>Впереди</span>{newInv.map((x) => <b key={x}>{x}</b>)}</div>
        {now && <p className="oath-done">Испытание «{now.name}» пройдено. Награда ждёт за порогом.</p>}
        {offer.length > 0 && !more && <button className="era-more" onClick={() => { audio.sfx('click'); setMore(true); }}><b>Усложнить себе эпоху</b><small>за реликвию и Славу +{E.OATH_HONOR}</small></button>}
        {offer.length > 0 && more && <fieldset className="oaths"><legend>Выберите одно испытание или ни одного</legend>
          <div>{offer.map((o) => <button key={o.id} aria-pressed={oath === o.id} className={'oath' + (oath === o.id ? ' on' : '')} onClick={() => { audio.sfx('click'); setOath(oath === o.id ? undefined : o.id); }}><b>{o.name}</b><small>{o.text}</small></button>)}</div>
          <p>Держится до конца эпохи. Награда: реликвия и Слава +{E.OATH_HONOR}</p>
        </fieldset>}
        <div className="row-center">
          <button className="btn ghost big" onClick={() => apply((s) => E.declineEra(s), 'click')}>Пока остаться</button>
          <button className="btn primary big" onClick={() => apply((s) => E.resolveEra(s, oath), 'era')}>{oath ? 'Перейти с испытанием' : 'Да, перейти'}</button>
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
      <p className="story">{g.year} лет, {g.heads.length} глав рода. Разум из памяти всех поколений готов проснуться. Решает {E.head(g).name}.</p>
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

/** A thin line on top of every card of these years: it fills as the family gets through what has happened. */
const line = { turn: -1, done: 0, key: '' };
function YearsLine({ g }: { g: GameState }) {
  const p = g.queue[0], key = `${g.queue.length}:${p?.kind}:${p && 'eventId' in p ? p.eventId : ''}`;
  if (line.turn !== g.turn) { line.turn = g.turn; line.done = 0; line.key = key; } else if (line.key !== key) { line.done++; line.key = key; }
  const all = line.done + Math.max(1, g.queue.length), from = line.done / all, to = (line.done + 1) / all; const [w, setW] = useState(from);
  useEffect(() => { const id = requestAnimationFrame(() => requestAnimationFrame(() => setW(to))); return () => cancelAnimationFrame(id); }, [to]);
  return <i className="years-line" role="progressbar" aria-label="События этих лет" aria-valuenow={Math.round(to * 100)}><b style={{ width: `${w * 100}%` }} /></i>;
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
  const naming = useStore((s) => s.newborn.length > 0);
  const apply = useStore((s) => s.apply);
  const trip = useStore((s) => s.trip);
  const busy = useStore((s) => !!s.overlay || !!s.passing);
  const tip = g && !busy && !story && !losses.length && !g.queue.length && !trip && !naming ? E.dueTips(g)[0] : undefined;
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
  // using the thing itself is the best «understood»
  useEffect(() => {
    if (!tip) return; const { id, target } = tip;
    const on = (e: MouseEvent) => { if ((e.target as HTMLElement | null)?.closest?.(`[data-tour="${target}"]`)) apply((s) => E.markTip(s, id)); };
    document.addEventListener('click', on, true); return () => document.removeEventListener('click', on, true);
  }, [tip?.id, tip?.target, apply]);
  if (!g || !tip) return null;
  const all = E.dueTips(g).length;
  const next = () => apply((s) => E.markTip(s, tip.id), 'click');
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
          <button className="link" onClick={() => apply(E.skipTour, 'click')}>Больше не показывать</button>
          <button className="btn primary small" onClick={next}>{all > 1 ? 'Дальше' : 'Понятно'}</button>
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
  const title = dead && left ? 'Утраты рода' : dead ? (dead > 1 ? 'Род простился со своими' : `${E.known(people[0].c)} ${people[0].c.sex === 'm' ? 'ушёл' : 'ушла'} из жизни`) : (left > 1 ? 'Они покинули дом' : `${people[0].c.name} ${people[0].c.sex === 'm' ? 'покинул' : 'покинула'} дом`);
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
                  <b>{E.known(c)}{l.kind === 'dead' ? ' †' : ''}</b>
                  <span className="muted small">{a} {ageWord(a)} · {E.relationToHead(g, c)}</span>
                  <span>{l.kind === 'dead' ? (l.why.charAt(0).toUpperCase() + l.why.slice(1)) : l.why}</span>
                </div>
              </div>
            );
          })}
        </div>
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
  const e = trip.era; const years = E.yearsText(useStore.getState().game?.step ?? 10);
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
            <div className="modal-kicker">{trip.name} · {years} в пути</div>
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
  const dare = useStore((s) => s.dare);
  const ford = useStore((s) => s.ford), aim = useStore((s) => s.aim);
  const rolling = useStore((s) => s.rolling);
  const veil = useStore((s) => s.veil);
  const v = g?.visit;
  // a reload in the middle of a visit: bring the view back to the place
  useEffect(() => {
    if (v && !trip) useStore.setState({ trip: { phase: 'place', ids: v.party, name: E.DEED_NAMES.explore[v.era], era: v.era } });
  }, [v, trip]);
  const here = trip?.phase === 'place' && !!v;
  useEffect(() => { document.body.classList.toggle('in-place', here); return () => document.body.classList.remove('in-place'); }, [here]);
  if (!g || !v || !here) return null;
  const land = E.LANDS[v.era][v.land]; const w = E.WEATHER[v.weather];
  const f = spot ? E.findOf(v, spot) : undefined;
  const last = outcome >= 0 ? v.log[outcome] : undefined;
  const nobody = !v.party.length;
  const left = v.finds.filter((x) => E.spotOpen(g, x) || E.beyond(v, x)).length;
  const lead = g.characters[v.lead];
  return (
    <>
      <div className="place-head">
        <h2 className="era-font" data-era={v.era}>{land.name}</h2>
        <p>{land.intro}</p>
        {v.weather !== 'clear' && <span className="weather-tag" data-tip={w.desc}>{w.name}</span>}
      </div>
      <div className="place-foot">
        <ol className="trip-steps" aria-label="Как проходит поход">
          {['Выберите находку', 'Решите, как поступить', 'Заберите добычу или рискните ещё'].map((x, i) => { const now = last || acting ? 2 : f || spot === '~river' ? 1 : v.picks > 0 && left && !nobody ? 0 : 3; return <li key={x} className={i === now ? 'now' : i < now ? 'done' : ''}><b>{i + 1}</b>{x}</li>; })}
        </ol>
        {spot === '~river' && v.ford && !v.ford.done && !last && !acting && (
          <div className="panel find-card">
            <button className="x" onClick={() => setSpot(null)} aria-label="Отойти"><Icon name="close" size={16} /></button>
            <div className="find-top"><div><b className="find-name">Река на пути</b><p>{aim && E.findOf(v, aim.spot) ? `${E.findOf(v, aim.spot)!.name} на том берегу. Перейдёте, и отряд сам дойдёт.` : 'За ней ещё две находки, и добыча там больше.'} Как перейти?</p></div></div>
            <div className="find-choices">
              {E.fordWays(g).map((q) => <button key={q.id} className="find-choice" disabled={!q.ok} onClick={() => ford(q.id)}>
                <b>{q.label}</b><span className="gains">{q.ok ? q.desc : q.why}</span>
                {q.p ? <span className={'risk ' + (q.p > 0.45 ? 'high' : q.p > 0.22 ? 'mid' : 'low')}><i style={{ width: `${Math.round(q.p * 100)}%` }} /><em>риск {Math.round(q.p * 100)}% · рана и сила</em></span> : <span className="gains">{chip({ wealth: q.cost || undefined }, -1)}{q.strength > 0 && <span className="gain down">−1 сила</span>}</span>}
              </button>)}
            </div>
          </div>
        )}
        {f && !last && !acting && (
          <div className="panel find-card">
            <button className="x" onClick={() => setSpot(null)} aria-label="Отойти"><Icon name="close" size={16} /></button>
            <div className="find-top"><PropIcon name={f.parts[0][0]} size={64} /><div><b className="find-name">{f.name}</b><p>{f.text}</p></div></div>
            <div className="find-choices">
              {E.choiceOrder(v, f.id).map((i) => {
                const c = f.choices[i];
                const o = E.findOdds(g, c, undefined, !!v.ford?.far.includes(f.id));
                const short = (Object.entries(o.cost) as [StatKey, number][]).some(([k, n]) => g.stats[k] < n) || (!!c.stake && g.stats.wealth < 10);
                const lvl = o.p > 0.45 ? 'high' : o.p > 0.22 ? 'mid' : 'low';
                return (
                  <button key={i} className="find-choice" disabled={short} data-tip={o.helps.join(' · ') || undefined} onClick={() => decide(f.id, i)}>
                    <b>{c.label}</b>
                    <span className="gains">{chip(o.cost, -1)}{chip(o.eff)}{c.stake && <span className="gain up"><StatIcon k="wealth" size={15} />весь достаток +{Math.round((c.stake - 1) * 100)}%</span>}{c.relic && <span className="gain up">реликвия</span>}{short && <span className="gain down">не хватает достатка</span>}</span>
                    {c.risk ? <span className={'risk ' + (v.weather === 'fog' ? 'mid' : lvl)}><i style={{ width: v.weather === 'fog' ? '50%' : `${Math.round(o.p * 100)}%` }} /><em>{v.weather === 'fog' ? 'риск не виден' : `риск ${Math.round(o.p * 100)}%`} · {c.stake ? 'сгорит всё' : HARM[c.risk.harm]}</em></span> : <span className="risk none"><em>безопасно, но добыча бывает разной</em></span>}
                  </button>
                );
              })}
            </div>
          </div>
        )}
        {last && (
          <div className={'panel find-card result ' + (last.ok ? 'good' : 'bad')}>
            <div className="find-main"><b>{last.label}: {last.died ? 'беда' : last.ok ? 'получилось!' : 'не вышло'}</b><p>{last.text}</p><span className="gains">{chip(last.d)}</span></div>
            {v.bet && <button className={'btn dare' + (rolling ? ' rolling' : '')} disabled={rolling} onClick={dare} data-tip={`Выйдет — добыча удвоится. Не выйдет — эта добыча пропадёт`}><b>{DARE[v.era][0]}</b><small>удвоить: {Math.round(E.dareOdds(g) * 100)}% · потерять: {100 - Math.round(E.dareOdds(g) * 100)}%</small></button>}
            <button className="btn primary" autoFocus disabled={rolling} onClick={() => { closeOutcome(); if (v.picks <= 0 || nobody || !left) goHome(); }}><b>{v.bet ? 'Забрать' : v.picks > 0 && left && !nobody ? 'Дальше' : 'Домой'}</b><small>{v.picks > 0 && left && !nobody ? `сил ещё на ${v.picks}` : v.bet ? 'и идти домой' : 'силы кончились'}</small></button>
          </div>
        )}
        {!f && spot !== '~river' && !acting && !last && (
          <div className="panel place-bar">
            <div className="walkers">
              {v.party.map((id) => { const c = g.characters[id]; if (!c) return null; const a = E.ageOf(g, c); const tr = c.traits.map((t) => TRAITS[t].name.toLowerCase()).join(', ');
                return <button key={id} className={'walker' + (id === v.lead ? ' on' : '')} onClick={() => leadBy(id)} data-tip={`${E.known(c)}, ${a} ${ageWord(a)}${tr ? `: ${tr}` : ''}. Нажмите, чтобы к находке подошёл этот человек`}><Portrait c={c} age={a} era={g.era} size={44} /><span>{c.name}</span>{id === v.lead && <small>идёт первым</small>}</button>; })}
            </div>
            <div className="strength" data-tip={`Каждая находка отнимает одну силу. ${v.why ? `Почему столько: ${v.why}.` : 'Отдохнувшие и любознательные успевают больше.'}`}>
              <span className="pips">{Array.from({ length: v.max }, (_, i) => <i key={i} className={i < v.picks ? 'on' : ''} />)}</span>
              <em>{nobody ? 'Идти некому' : v.picks > 0 && left ? <>Сил хватит ещё на {v.picks} {v.picks === 1 ? 'находку' : 'находки'} из {left}</> : 'Силы кончились, пора домой'}</em>
            </div>
            <button className={'btn' + (v.picks === 0 || nobody || !left ? ' primary' : '')} onClick={goHome}>Домой</button>
          </div>
        )}
      </div>
    </>
  );
}

/** One line after another while something is on its way. */
function useWaiting(lines: string[], on: boolean) {
  const [i, setI] = useState(0); useEffect(() => { if (!on) return; setI(Math.floor(Math.random() * lines.length)); const id = setInterval(() => setI((x) => x + 1), 1500); return () => clearInterval(id); }, [on]); // eslint-disable-line react-hooks/exhaustive-deps
  return lines[i % lines.length];
}
/** Between the house and a place: the screen blurs, footsteps cross it, «Загрузка». */
export function Veil() {
  const veil = useStore((s) => s.veil);
  const era = useStore((s) => s.game?.era ?? 0);
  const to = useStore((s) => s.veilP);
  const [pct, setPct] = useState(0), back = useStore((s) => s.veilHome), move = useStore((s) => s.veilMove); const say = useWaiting(move ? SOUTH_SAY : (back ? HOME_SAY : TRIP_SAY)[era <= 1 ? 0 : era <= 3 ? 1 : 2], veil);
  useEffect(() => { if (!veil) { setPct(0); return; } const id = setInterval(() => setPct((p) => (p < Math.round(to * 100) ? Math.min(Math.round(to * 100), p + 4) : p)), 30); return () => clearInterval(id); }, [veil, to]);
  if (!veil) return null;
  return (
    <div className="veil">
      <Footsteps era={era} />
      <div className="veil-text"><span key={say}>{say}</span><b>{pct}%</b></div>
    </div>
  );
}


/** A child is born: the player gives the name, or takes the one the family chose. */
export function NameCard() {
  const g = useStore((s) => s.game); const ids = useStore((s) => s.newborn); const trip = useStore((s) => s.trip);
  const busy = useStore((s) => !!s.story || s.losses.length > 0); const nameChild = useStore((s) => s.nameChild);
  const c = g && ids.length ? g.characters[ids[0]] : undefined;
  const [name, setName] = useState('');
  const [ideas, setIdeas] = useState<string[]>([]);
  useEffect(() => { if (!c || !g) return; setName(c.name); setIdeas([c.name, ...E.nameIdeas(g, c.sex).sort(() => Math.random() - 0.5).slice(0, 3)]); }, [c?.id]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (ids.length && (!c || c.status !== 'alive')) useStore.setState({ newborn: ids.slice(1) }); }, [ids, c]);
  if (!g || !c || busy || trip || g.queue.length || g.phase !== 'play') return null;
  const par = [c.motherId, c.fatherId].map((x) => (x ? g.characters[x]?.name : '')).filter(Boolean);
  return (
    <div className="modal-wrap dim">
      <form className="modal name-card" role="dialog" aria-label="Имя ребёнка" onSubmit={(e) => { e.preventDefault(); nameChild(c.id, name); }}>
        <Portrait c={c} age={E.ageOf(g, c)} era={g.era} size={96} />
        <h2>{c.sex === 'm' ? 'Родился мальчик' : 'Родилась девочка'}</h2>
        {par.length > 0 && <p className="muted">{par.length > 1 ? 'Родители' : 'Родитель'}: {par.join(' и ')}</p>}
        <input value={name} maxLength={14} onChange={(e) => setName(e.target.value)} onFocus={(e) => e.target.select()} aria-label="Имя" />
        <div className="name-ideas">{ideas.map((n) => <button type="button" key={n} className={'btn small' + (n === name ? ' on' : '')} onClick={() => setName(n)}>{n}</button>)}</div>
        <button className="btn primary big" disabled={!name.trim()} autoFocus>Назвать</button>
        <button type="button" className="link" onClick={() => { useStore.getState().updateSettings({ autoNames: true }); useStore.setState({ newborn: [] }); }}>Дальше пусть называют сами</button>
      </form>
    </div>
  );
}

/** Outfitting a journey: who goes and what they take. */
export function Outfit() {
  const g = useStore((s) => s.game);
  const apply = useStore((s) => s.apply);
  const setOverlay = useStore((s) => s.setOverlay);
  const depart = useStore((s) => s.depart);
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
        <h2 className="ask">Отправиться в поход?</h2>
        <p className="story">{HOME[g.era]} без них пройдёт {E.yearsText(E.stepOf(g))}.{E.living(g).length > party.size ? '' : ' Очаг опустеет.'}</p>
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
                <span>{a} {ageWord(a)}{c.nick ? ` · ${c.nick}` : c.id === g.headId ? ' · глава' : ''}</span>
                {on && <q>{farewell(g, c)}</q>}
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
        <div className="outfit-strength"><span className="pips">{Array.from({ length: str.n }, (_, i) => <i key={i} className="on" />)}</span><b>Сил на {str.n} из 5 находок</b><small>Дома работа −{home}%{party.has(g.headId) ? ', единство −5' : ''}</small></div>
        <div className="row-end">
          <button className="btn ghost" onClick={() => { apply((s) => E.chooseDeed(s, 'explore'), 'click'); setOverlay(null); }}>Остаться дома</button>
          <button className="btn primary" onClick={depart}>В путь{spent ? ` (−${spent})` : ''}</button>
        </div>
      </div>
    </div>
  );
}
