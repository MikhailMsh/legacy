import { useEffect, useState } from 'react';
import { useStore } from '../store';
import * as E from '../game/engine';
import { ERAS, ERA_GOALS, FOCUS_ORDER, FOCUS_STAT, HEIRLOOMS, STAT_DESC, STAT_NAMES, TRADITIONS, TRAITS } from '../game/data/core';
import type { StatKey } from '../game/types';
import { FocusIcon, Icon, Portrait, StatIcon } from './icons';
import { ageWord } from '../scene/Character';
import { audio } from '../audio/audio';
import { INVENTIONS, INV, KEY_INVENTION } from '../game/data/inventions';

const STATS: StatKey[] = ['wealth', 'knowledge', 'honor', 'unity'];

function StatChip({ k, v, prev }: { k: StatKey; v: number; prev?: number }) {
  const [flash, setFlash] = useState<number | null>(null);
  useEffect(() => {
    if (prev === undefined || prev === v) return;
    setFlash(v - prev);
    const id = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(id);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const low = (k === 'unity' && v <= 25) || (k === 'wealth' && v <= 10);
  return (
    <div className={'stat' + (low ? ' low' : '')} data-tour={'stat-' + k} data-tip={`${STAT_NAMES[k]}: ${STAT_DESC[k]}`}>
      <StatIcon k={k} />
      <div className="stat-body">
        <span className="stat-name">{STAT_NAMES[k]}</span>
        <b>{v}{k === 'unity' ? '%' : ''}</b>
      </div>
      {k === 'unity' && <div className="stat-bar"><i style={{ width: `${v}%` }} /></div>}
      {flash !== null && <span className={'flash ' + (flash > 0 ? 'up' : 'down')}>{flash > 0 ? '+' : ''}{flash}</span>}
    </div>
  );
}

function usePrev<T>(v: T) {
  const [p, setP] = useState<T>(v);
  const [cur, setCur] = useState<T>(v);
  if (v !== cur) { setP(cur); setCur(v); }
  return p;
}

export function Hud() {
  const shopOpen = useStore((st) => st.shop);
  const setShop = useStore((st) => st.setShop);
  const g = useStore((s) => s.game)!;
  const setOverlay = useStore((s) => s.setOverlay);
  const advance = useStore((s) => s.advance);
  const setFocus = useStore((s) => s.setFocus);
  const select = useStore((s) => s.select);
  const selectedId = useStore((s) => s.selectedId);
  const prevStats = usePrev(g.stats);
  const h = E.head(g);
  const era = ERAS[g.era];
  const prog = E.eraProgress(g);
  const es = E.eraStatus(g);
  const act = useStore((st) => st.act);
  const invOpen = useStore((st) => st.inv);
  const setInv = useStore((st) => st.setInv);
  const canInvent = INVENTIONS.some((d) => d.era <= g.era && E.inventionStatus(g, d).ok);
  const blocked = g.queue.length > 0;
  const gain = E.focusGain(g, g.focus);
  const alive = E.living(g).sort((a, b) => (a.id === g.headId ? -1 : b.id === g.headId ? 1 : E.ageOf(g, b) - E.ageOf(g, a)));
  const adv = E.advice(g);
  const unl = E.unlockedFocus(g);
  const ust = E.unlockedStats(g);
  const gen = Math.max(...Object.values(g.characters).filter((c) => c.blood).map((c) => c.generation)) + 1;

  return (
    <div className="hud">
      <div className="hud-top">
        <div className="left-col">
        <div className="panel crest" data-era={g.era} data-tour="crest">
          <div className="crest-emblem"><Icon name="crown" size={26} /></div>
          <div>
            <div className="crest-title era-font" data-tip={g.surnameWhy ?? "Титул рода растёт с Достатком и Славой: «Знатный род», «Дом», «Княжеский дом», в новое время — фамилия и «Династия»."}>{E.familyTitle(g)}</div>
            <div className="crest-sub">{era.name} · {era.epoch}</div>
            <div className="crest-sub">Год рода {g.year} · поколений: {gen} · глава: <b>{h.name}</b></div>
            <div className="era-law" data-tip={E.ERA_MECHANIC[g.era].desc}>Закон эпохи: <b>{E.ERA_MECHANIC[g.era].name}</b>{g.flags.plague && g.era === 3 ? ' · идёт мор' : ''}{g.era === 5 && g.market !== undefined ? ` · рынок: ${['обвал', 'спад', 'ровно', 'рост', 'бум'][g.market + 2]}` : ''}</div>
            <div className="goal" data-tour="goal" data-tip={prog.label}>
              <span className="goal-label">{g.era < 6 ? 'К новой эпохе' : 'Последняя цель'}</span>
              <b>{g.era < 6 ? `«${ERAS[g.era + 1].name}»` : g.flags.noAI ? 'Технология будущего' : 'Искусственный разум'}</b>
              <div className="era-progress"><i style={{ width: `${prog.value * 100}%` }} /><span>{g.era < 6 ? `${es.keyBy ? '✓' : '○'} ${es.keyName} · изобр. ${Math.min(es.prep, es.prepNeed)}/${es.prepNeed} · ходы ${Math.min(es.turns, es.minTurns)}/${es.minTurns}` : g.flags.noAI ? 'Разум спит — выберите иной путь' : 'Создайте в «Изобретениях»'}</span></div>
              {g.eraReady && <button data-tour="era" className="btn primary era-go" disabled={blocked} onClick={() => act(E.proposeEra, 'click')}>Новая эпоха открыта — перейти?</button>}
            </div>
          </div>
        </div>
        {g.traditions.length > 0 && (
          <div className="traditions">
            {g.traditions.map((t) => <span key={t} className="tradition" data-tip={TRADITIONS[t].desc}>{TRADITIONS[t].name}</span>)}
          </div>
        )}
        <RelicShelf />
        </div>
        <div className="panel stats">
          {STATS.filter((k) => ust[k]).map((k) => <StatChip key={k} k={k} v={g.stats[k]} prev={prevStats[k]} />)}
          {!ust.wealth && <div className="stat muted small" style={{ minWidth: 200 }}>Показатели появятся, когда род чему-то научится</div>}
        </div>
        <div className="top-buttons">
          <button className={'icon-btn' + (invOpen ? ' on' : '') + (canInvent ? ' ping' : '')} onClick={() => setInv(!invOpen)} data-tour="inv" data-tip="Изобретения: потратить Знания"><Icon name="bulb" /></button>
          <button className={'icon-btn' + (shopOpen ? ' on' : '') + (!g.flags.shopOpened && E.unlockedStats(g).wealth && E.SHOP.some((it) => !E.canBuy(g, it)) ? ' ping' : '')} onClick={() => { if (!g.flags.shopOpened) act((s) => ({ ...s, flags: { ...s.flags, shopOpened: true } }), 'click'); setShop(!shopOpen); }} data-tour="shop" data-tip="Влияние: потратить достаток и славу"><Icon name="coin" /></button>
          <button className="icon-btn" onClick={() => setOverlay('tree')} data-tour="tree" data-tip="Древо рода (T)"><Icon name="tree" /></button>
          <button className="icon-btn" onClick={() => setOverlay('chronicle')} data-tip="Летопись и эпохи (L)"><Icon name="scroll" /></button>
          <button className="icon-btn" onClick={() => setOverlay('pause')} data-tip="Меню (Esc)"><Icon name="menu" /></button>
          <MuteButton />
        </div>
      </div>

      <CharacterPanel />
      <RelicPanel />
      <ShopPanel />
      <InventionPanel />

      <div className="hud-bottom">
        <div className="panel family-strip" data-tour="family">
          {alive.map((c) => {
            const a = E.ageOf(g, c);
            return (
              <button key={c.id} className={'fam' + (selectedId === c.id ? ' on' : '') + (c.id === g.headId ? ' head' : '')} onClick={() => select(selectedId === c.id ? null : c.id)} data-tip={`${c.name}, ${a} ${ageWord(a)} — ${E.relationToHead(g, c)}`}>
                <Portrait c={c} age={a} era={g.era} size={40} />
                {c.id === g.headId && <span className="fam-crown"><Icon name="crown" size={12} /></span>}
              </button>
            );
          })}
        </div>
        <div className="actions-col">
        <TurnReport />
        <DeedBar />
        <div className="panel actions">
          <div className="focus-row" data-tour="focus">
            {FOCUS_ORDER.map((k) => {
              const open = unl[k];
              return (
                <button key={k} className={'focus' + (g.focus === k ? ' on' : '') + (!open ? ' locked' : '') } onClick={() => open && setFocus(k)} data-tip={open ? era.focusDesc[k] : E.lockHint(k)}>
                  <FocusIcon k={k} />
                  <span className="focus-name">{open ? era.focusNames[k] : '???'}</span>
                  <span className="focus-stat">{open ? STAT_NAMES[FOCUS_STAT[k]] : 'не открыто'}</span>
                  {g.focus === k && <span className="focus-tag sel">ваш выбор</span>}
                  {open && adv.focus === k && g.focus !== k && <span className="focus-tag tip">совет</span>}
                </button>
              );
            })}
          </div>
          <div className="advance-col">
            <div className="advice" data-tip="Подсказка летописца">{adv.text}</div>
            <div className="advance-hint" data-tip="Прогноз без случайных событий: доход от занятия минус пропитание семьи. Точный расчёт — в отчёте после хода.">
              {gain.stat === 'wealth'
                ? <><span>Прогноз достатка: <b className={gain.amount - E.upkeep(g) >= 0 ? 'inc' : 'exp'}>{gain.amount - E.upkeep(g) >= 0 ? '+' : ''}{gain.amount - E.upkeep(g)}</b></span><span className="muted">+{gain.amount} занятие · −{E.upkeep(g)} пропитание</span></>
                : <><span>Прогноз: +{gain.amount} {STAT_NAMES[gain.stat].toLowerCase()}</span><span className="muted">достаток −{E.upkeep(g)} на пропитание</span></>}
            </div>
            <button className="btn primary advance" data-tour="advance" disabled={blocked} onClick={() => advance()}>
              Прожить 10 лет <Icon name="next" size={18} />
            </button>
          </div>
        </div>
        </div>
      </div>
    </div>
  );
}

function TurnReport() {
  const g = useStore((s) => s.game)!;
  const trip = useStore((s) => s.trip);
  const [hiddenKey, setHiddenKey] = useState('');
  const [open, setOpen] = useState(false);
  const key = `${g.turn}:${g.lastResult?.text ?? ''}`;
  if (hiddenKey === key || !g.lastSummary || g.queue.length || g.turn === 0 || trip) return null;
  const L = g.lastLedger;
  const sum = (xs: { v: number }[]) => xs.reduce((a, x) => a + x.v, 0);
  const row = (x: { src: string; v: number }, i: number) => <li key={i} className={x.v >= 0 ? 'inc' : 'exp'}><span>{x.src}</span><b>{x.v > 0 ? '+' : ''}{x.v}</b></li>;
  return (
    <div className="panel report">
      <button className="x" onClick={() => setHiddenKey(key)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <h4>Минуло десять лет · год {g.lastSummary.year}</h4>
      {L && E.unlockedStats(g).wealth && (
        <div className="ledger">
          <button className="ledger-head" onClick={() => setOpen(!open)}>
            Достаток: {L.start} → <b>{L.end}</b> <span className={L.end - L.start >= 0 ? 'inc' : 'exp'}>({L.end - L.start >= 0 ? '+' : ''}{L.end - L.start})</span> <small>{open ? 'скрыть' : 'откуда?'}</small>
          </button>
          {open && (
            <>
              {L.carried.length > 0 && <><div className="ledger-sub">Решения после прошлого хода · {sum(L.carried) >= 0 ? '+' : ''}{sum(L.carried)}</div><ul>{L.carried.map(row)}</ul></>}
              <div className="ledger-sub">За эти десять лет · {sum(L.items) >= 0 ? '+' : ''}{sum(L.items)}</div>
              <ul>{L.items.map(row)}</ul>
            </>
          )}
        </div>
      )}
      {g.lastSummary.lines.length > 0 && <ul>{g.lastSummary.lines.map((l, i) => <li key={i} className={l.startsWith('МИР:') ? 'world-news' : l.startsWith('НОВАЯ ЭПОХА') ? 'era-line' : ''}>{l.replace(/^МИР: /, '🌍 ')}</li>)}</ul>}
    </div>
  );
}

export function CharacterInfo({ id, readOnly = false }: { id: string; readOnly?: boolean }) {
  const g = useStore((s) => s.game)!;
  const apply = useStore((s) => s.apply);
  const select = useStore((s) => s.select);
  const c = g.characters[id];
  if (!c) return null;
  const a = E.ageOf(g, c);
  const inter = E.interactionFor(g, c);
  const link = (cid?: string) => { const x = cid ? g.characters[cid] : undefined; return x ? <button className="link" onClick={() => select(x.id)}>{x.name}{x.status === 'dead' ? ' †' : ''}</button> : '—'; };
  const kids = Object.values(g.characters).filter((k) => k.fatherId === c.id || k.motherId === c.id);
  const status = c.status === 'dead' ? `умер${c.sex === 'f' ? 'ла' : ''}: ${c.deathCause}` : c.status === 'left' ? 'покинул' + (c.sex === 'f' ? 'а' : '') + ' дом, основав ветвь рода' : E.stageOf(a) === 'child' ? 'ребёнок' : E.stageOf(a) === 'youth' ? 'юность' : E.stageOf(a) === 'elder' ? 'старейшина' : 'взрослый';
  return (
    <div className="char-info">
      <div className="char-head">
        <Portrait c={c} age={a} era={g.era} size={64} dead={c.status === 'dead'} />
        <div>
          <h3>{c.name} {c.id === g.headId && <span className="badge">Глава рода</span>}</h3>
          <div className="muted">{c.status === 'alive' ? `${a} ${ageWord(a)}` : `прожил${c.sex === 'f' ? 'а' : ''} ${a} ${ageWord(a)}`} · {E.relationToHead(g, c)} · {c.blood ? `поколение ${c.generation + 1}` : 'вошл' + (c.sex === 'f' ? 'а' : 'ёл') + ' в род'}</div>
          <div className="muted small">{status}</div>
        </div>
      </div>
      <div className="traits">{c.traits.length ? c.traits.map((t) => <span key={t} className={'trait' + (t === 'frail' || t === 'restless' ? ' bad' : '')} data-tip={TRAITS[t].desc}>{TRAITS[t].name}</span>) : <span className="muted small">Черты ещё не проявились</span>}</div>
      {c.status === 'alive' && c.id !== g.headId && (
        <div className="loyal-row"><span>Доверие к главе</span><div className="loyal"><i style={{ width: `${(c.loyalty + 100) / 2}%` }} /></div></div>
      )}
      <dl className="kin">
        <dt>Родители</dt><dd>{link(c.fatherId)}{c.fatherId && c.motherId ? ', ' : ''}{c.motherId ? link(c.motherId) : ''}</dd>
        <dt>Супруг(а)</dt><dd>{link(c.spouseId)}</dd>
        <dt>Дети</dt><dd>{kids.length ? kids.map((k, i) => <span key={k.id}>{i ? ', ' : ''}{link(k.id)}</span>) : '—'}</dd>
      </dl>
      {c.status === 'alive' && <Contribution id={c.id} />}
      {c.trial && <p className="muted small">Испытание новичка: решится к {c.trial.until} году рода{c.trial.extended ? ' (уже продлено)' : ''}. Помогают Единство, доверие и добрые черты.</p>}
      {c.trialResult && !c.trial && <p className="muted small">Итог испытания: {c.trialResult}.</p>}
      {c.vice && <p className="muted small" style={{ color: '#f0a08a' }}>Пьёт: не работает, болеет чаще. Высокое Единство помогает бросить.</p>}
      {c.lineage === 'spouse' && <p className="muted small">Растёт в роду второго родителя: жив{c.sex === 'f' ? 'а' : ''}, связь сохранена, но наследником не станет.</p>}
      {(g.disinherited ?? []).includes(c.id) && <p className="muted small">Лишён{c.sex === 'f' ? 'а' : ''} права наследования.</p>}
      {g.heirId === c.id && <p className="muted small"><b>Назначенный наследник.</b></p>}
      {c.notes.length > 0 && <ul className="notes">{c.notes.slice(-5).map((n, i) => <li key={i}><span>{n.year}</span>{n.text}</li>)}</ul>}
      {!readOnly && inter && (
        <button className="btn interact" disabled={g.interactedThisTurn || g.queue.length > 0} onClick={() => apply((s) => E.interact(s, c.id), 'choice')} data-tip={inter.desc}>
          {g.interactedThisTurn ? 'Время с семьёй в этом ходу уже потрачено' : inter.label}
        </button>
      )}
      {!readOnly && c.status === 'alive' && <FamilyActions id={c.id} />}
    </div>
  );
}

function Contribution({ id }: { id: string }) {
  const g = useStore((s) => s.game)!;
  const c = g.characters[id];
  const a = E.ageOf(g, c);
  const worker = a >= 14;
  const tr = c.traits.map((t) => TRAITS[t]).filter((t) => t.focus);
  return (
    <div className="contrib">
      <div><span>Расход</span><b>−1,2 достатка</b><small>каждые 10 лет, пропитание</small></div>
      <div><span>Вклад</span><b>{worker ? '+1 достатка к «' + ERAS[g.era].focusNames.craft + '»' : 'пока ребёнок'}</b><small>{worker ? 'когда род выбирает это занятие (считаются до 10 взрослых)' : 'начнёт помогать с 14 лет'}</small></div>
      {tr.length > 0 && <div><span>Черты</span><b>{tr.map((t) => `${t.name}: +2 к «${ERAS[g.era].focusNames[t.focus!]}»`).join(', ')}</b><small>когда род выбирает это занятие</small></div>}
    </div>
  );
}

function FamilyActions({ id }: { id: string }) {
  const g = useStore((s) => s.game)!;
  const act = useStore((s) => s.act);
  const [ask, setAsk] = useState<null | 'heir' | 'dis' | 'exile'>(null);
  useEffect(() => setAsk(null), [id]);
  const c = g.characters[id];
  const fa = E.familyActions(g, c);
  if (!fa.canHeir && !fa.canDisinherit && !fa.canExile) return null;
  const busy = g.queue.length > 0;
  const older = E.livingBlood(g).filter((x) => x.id !== id && x.id !== g.headId && E.ageOf(g, x) > E.ageOf(g, c));
  const text = {
    heir: `${c.name} станет главой после ${E.head(g).name}.${older.length ? ` Обойдённые старшие (${older.map((x) => x.name).join(', ')}) обидятся: −${3 * Math.min(older.length, 3)} Единства, их доверие −15.` : ' Старших, кого обходят, нет — обид не будет.'}`,
    dis: `${c.name} не сможет стать главой, пока жив хоть один другой кровный родич. Единство −5, доверие ${c.sex === 'f' ? 'её' : 'его'} −40. Отменить нельзя.`,
    exile: `${c.name} навсегда покинет дом${c.spouseId && !g.characters[c.spouseId]?.blood ? ' вместе с супругом' : ''} и перестанет быть членом семьи. Единство −8${E.unlockedStats(g).honor ? ', Слава −3' : ''}, родители и супруг обидятся. Дети останутся в роду. Отменить нельзя.`,
  };
  if (ask) return (
    <div className="relic-confirm">
      <p>{text[ask]}</p>
      <div className="row-end"><button className="btn ghost" onClick={() => setAsk(null)}>Отмена</button>
        <button className="btn primary" onClick={() => { act((s) => ask === 'heir' ? E.nameHeir(s, id) : ask === 'dis' ? E.disinherit(s, id) : E.exile(s, id), ask === 'exile' ? 'death' : 'chime'); setAsk(null); }}>Подтвердить</button></div>
    </div>
  );
  return (
    <div className="fam-actions">
      <span className="muted small">Решения главы:</span>
      {fa.canHeir && <button className="btn small" disabled={busy} onClick={() => setAsk('heir')}>Назначить наследником</button>}
      {fa.canDisinherit && <button className="btn small ghost" disabled={busy} onClick={() => setAsk('dis')}>Лишить наследства</button>}
      {fa.canExile && <button className="btn small ghost danger" disabled={busy} onClick={() => setAsk('exile')}>Изгнать</button>}
    </div>
  );
}

function CharacterPanel() {
  const id = useStore((s) => s.selectedId);
  const select = useStore((s) => s.select);
  if (!id) return null;
  return (
    <div className="panel side">
      <button className="x" onClick={() => select(null)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <CharacterInfo id={id} />
    </div>
  );
}

function RelicPanel() {
  const r = useStore((s) => s.relic);
  const g = useStore((s) => s.game)!;
  const setRelic = useStore((s) => s.setRelic);
  const act = useStore((s) => s.relicAct);
  const [confirm, setConfirm] = useState<null | 'sell' | 'gift'>(null);
  useEffect(() => setConfirm(null), [r?.id]);
  if (!r) return null;
  const v = E.relics(g).find((x) => x.id === r.id);
  if (!v) return null;
  const honored = g.bought?.includes('honor_relic');
  const ust = E.unlockedStats(g);
  const busy = g.queue.length > 0;
  const inv = v.kind === 'invention';
  return (
    <div className="panel side relic-panel">
      <button className="x" onClick={() => setRelic(null)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <div className="modal-kicker"><span className="relic-ico">{v.icon}</span> {inv ? 'Изобретение рода · реликвия' : 'Реликвия рода'}</div>
      <h3>{v.name}</h3>
      <p>{v.desc}</p>
      <dl className="kin">
        <dt>Эпоха</dt><dd>{ERAS[v.era].name}, год рода {v.year}</dd>
        {v.gen !== undefined && v.gen > 0 && <><dt>Поколение</dt><dd>{v.gen}-е</dd></>}
        <dt>{inv ? 'Создатель' : 'Связана с'}</dt><dd>{v.by}</dd>
        <dt>Действие</dt><dd>{inv ? v.effect : 'Память рода. Почитание сплачивает семью.'}</dd>
        {inv && INV[v.id]?.key && <><dt>Значение</dt><dd>Ключевое открытие эпохи «{ERAS[v.era].name}»</dd></>}
      </dl>
      {confirm ? (
        <div className="relic-confirm">
          <p>{confirm === 'sell' ? `Продать за ${E.relicPrice(g)} достатка? Родня этого не простит сразу: −Единство${ust.honor ? ', −Слава' : ''}.` : 'Поднести в дар правителю? +Слава, но вещь уйдёт из рода навсегда.'}</p>
          <div className="row-end"><button className="btn ghost" onClick={() => setConfirm(null)}>Нет</button><button className="btn primary" onClick={() => act(v.id, confirm)}>Да</button></div>
        </div>
      ) : (
        <div className="relic-actions">
          <button className="btn" disabled={honored || busy} onClick={() => act(v.id, 'honor')} data-tip="Раз в 10 лет: +Единство, родня теплеет">{honored ? 'Уже чтили в эти годы' : 'Почтить память'}</button>
          {inv ? <p className="muted small">Изобретение нельзя продать: это знание рода, оно остаётся навсегда.</p> : <>
            <button className="btn" disabled={busy || !ust.wealth} onClick={() => setConfirm('sell')}>Продать · +{E.relicPrice(g)}</button>
            <button className="btn" disabled={busy || !ust.honor} onClick={() => setConfirm('gift')} data-tip={ust.honor ? '' : 'Слава ещё не открыта'}>Поднести в дар</button>
          </>}
        </div>
      )}
    </div>
  );
}

function RelicShelf() {
  const g = useStore((s) => s.game)!;
  const cur = useStore((s) => s.relic);
  const setRelic = useStore((s) => s.setRelic);
  const [collapsed, setCollapsed] = useState(false);
  const all = E.relics(g);
  if (!all.length) return null;
  const eras = [...new Set(all.map((r) => r.era))];
  return (
    <div className={'panel relic-shelf' + (collapsed ? ' collapsed' : '')} data-tour="shelf">
      <button className="shelf-title" onClick={() => setCollapsed(!collapsed)} data-tip="Все реликвии и изобретения рода">Полка рода · {all.length} {collapsed ? '▸' : '▾'}</button>
      {!collapsed && <div className="shelf-scroll">
        {eras.map((e) => (
          <div key={e} className="shelf-era">
            <div className="shelf-era-name">{ERAS[e].name}</div>
            <div className="shelf-row">
              {all.filter((r) => r.era === e).map((r) => (
                <button key={r.key} className={'shelf-item' + (cur?.id === r.id ? ' on' : '') + (r.kind === 'heirloom' ? ' heir' : '')} onClick={() => setRelic(cur?.id === r.id ? null : { kind: r.kind, id: r.id })} data-tip={`${r.name} — ${r.kind === 'invention' ? 'изобретение' : 'реликвия'}`}>
                  <span className="relic-ico">{r.icon}</span>
                </button>
              ))}
            </div>
          </div>
        ))}
      </div>}
    </div>
  );
}

function RivalSection() {
  const g = useStore((s) => s.game)!;
  const act = useStore((s) => s.act);
  const [ask, setAsk] = useState(false);
  if (!g.rival) return null;
  const opts = E.warOptions(g);
  return (
    <div className="shop-group rival">
      <h4>⚔ Соперники: {E.rivalName(g)}</h4>
      <p className="muted small">Сила врага: {g.rival.strength}/100 (растёт со временем). Враждуют с {g.rival.since} года. Время от времени нападают сами.</p>
      {opts.map((o) => (
        <button key={o.id} className={'shop-item' + (o.id === 'nuke' ? ' nuke' : '')} disabled={!!o.why} onClick={() => (o.id === 'nuke' ? setAsk(true) : act((s) => E.wage(s, o.id), o.id === 'peace' ? 'chime' : 'death'))} data-tip={o.why ?? o.desc}>
          <b>{o.id === 'nuke' ? '☢ ' : ''}{o.name}</b><span className="cost">{o.chance ? `≈${Math.round(o.chance * 100)}%` : ''}</span>
          <small>{o.why ?? o.desc}</small>
        </button>
      ))}
      {ask && (
        <div className="relic-confirm nuke-confirm">
          <p><b>Вы уверены?</b> Это нельзя отменить. Враг исчезнет, но мир вернётся в каменный век: почти половина семьи может погибнуть, Слава обнулится, часть реликвий будет потеряна. Изобретения останутся на полке.</p>
          <div className="row-end"><button className="btn ghost" onClick={() => setAsk(false)}>Нет</button><button className="btn primary danger" onClick={() => { setAsk(false); act((s) => E.wage(s, 'nuke'), 'death'); }}>Нанести удар</button></div>
        </div>
      )}
    </div>
  );
}

function InventionPanel() {
  const open = useStore((s) => s.inv);
  const g = useStore((s) => s.game)!;
  const setInv = useStore((s) => s.setInv);
  const act = useStore((s) => s.act);
  if (!open) return null;
  const ust = E.unlockedStats(g);
  const list = INVENTIONS.filter((d) => d.era <= g.era && !E.hasInv(g, d.id) && d.cost > 0 && (!d.branch || g.flags.noAI));
  const next = INVENTIONS.filter((d) => d.era === g.era + 1).slice(0, 3);
  const lore = ERAS[g.era].focusNames.lore;
  return (
    <div className="panel side inv-panel">
      <button className="x" onClick={() => setInv(false)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <div className="modal-kicker"><Icon name="bulb" size={14} /> Изобретения рода</div>
      <p className="muted small">
        {ust.knowledge ? <>Знания: <b>{g.stats.knowledge}</b>. Их дают занятие «{lore}» и понемногу само время; учёные черты (мудрый, любознательный) ускоряют. Знания не пропадают со сменой поколений и тратятся только когда вы сами выбираете изобретение. Каждое изобретение навсегда встаёт на полку реликвий.</> : 'Знания ещё не открыты: род должен научиться запоминать.'}
      </p>
      <p className="muted small">Ключевое открытие эпохи (★) нужно миру для перехода в новую эпоху — его могут сделать и другие народы. Освоенное соседями стоит вдвое дешевле.</p>
      {list.map((d) => {
        const st = E.inventionStatus(g, d);
        return (
          <div key={d.id} className={'inv-item' + (st.ok ? ' ok' : '')}>
            <div className="inv-top"><span className="relic-ico">{d.icon}</span><b>{d.name}{d.key ? ' ★' : ''}</b><span className="muted small">{ERAS[d.era].name}</span></div>
            <p className="small">{d.desc}</p>
            <div className="inv-eff">{d.effects.map((e) => E.effectLabel(g, e)).join(' · ')}</div>
            <div className="inv-cost">
              <span>Знания: {st.cost}{st.adopted ? ' (перенять у соседей, −50%)' : ''} · есть {g.stats.knowledge}{st.remaining ? ` · не хватает ${st.remaining}` : ''}</span>
              {st.wealth > 0 && <span>Материалы: {st.wealth} достатка</span>}
            </div>
            <button className="btn primary small" disabled={!st.ok} onClick={() => act((s) => E.invent(s, d.id), 'era')} data-tip={st.why ?? 'Знания и материалы спишутся один раз'}>{st.ok ? 'Изобрести' : st.why}</button>
          </div>
        );
      })}
      {!list.length && <p className="muted">Все изобретения этой эпохи уже в роду.</p>}
      {next.length > 0 && <p className="muted small">В следующей эпохе: {next.map((d) => d.name).join(', ')}…</p>}
    </div>
  );
}

function ShopPanel() {
  const open = useStore((s) => s.shop);
  const g = useStore((s) => s.game)!;
  const setShop = useStore((s) => s.setShop);
  const buy = useStore((s) => s.buy);
  if (!open) return null;
  const ust = E.unlockedStats(g);
  const busy = g.queue.length > 0;
  const groups: ['wealth' | 'honor', string][] = [['wealth', 'Потратить достаток'], ['honor', 'Потратить славу']];
  return (
    <div className="panel side shop-panel">
      <button className="x" onClick={() => setShop(false)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <div className="modal-kicker"><Icon name="coin" size={14} /> Влияние рода</div>
      <p className="muted small">Каждое дело — раз в 10 лет. Траты сразу видны в показателях.</p>
      <RivalSection />
      {groups.map(([k, title]) => (
        <div key={k} className="shop-group">
          <h4><StatIcon k={k} size={16} /> {title} <span className="muted small">· есть {ust[k] ? g.stats[k] : '—'}</span></h4>
          {!ust[k] ? <p className="muted small">{STAT_NAMES[k]} ещё не открыт{k === 'honor' ? 'а' : ''}: род должен до этого дорасти.</p> :
            E.SHOP.filter((it) => it.stat === k && (!it.eras || it.eras.includes(g.era))).map((it) => {
              const why = busy ? 'Сначала решите текущее событие' : E.canBuy(g, it);
              return (
                <button key={it.id} className="shop-item" disabled={!!why} onClick={() => buy(it.id)} data-tip={why ?? it.desc}>
                  <b>{it.name}</b><span className="cost">−{it.cost}</span>
                  <small>{why && why !== 'Уже сделано в эти годы' && !why.startsWith('Нужно') ? why : it.desc}{why === 'Уже сделано в эти годы' ? ' · уже сделано' : ''}</small>
                </button>
              );
            })}
        </div>
      ))}
    </div>
  );
}

export function MuteButton({ floating = false }: { floating?: boolean }) {
  const muted = useStore((s) => s.settings.muted);
  const update = useStore((s) => s.updateSettings);
  return (
    <button className={'icon-btn' + (floating ? ' mute-btn' : '')} onClick={() => { audio.init(); update({ muted: !muted }); }} data-tip={muted ? 'Включить звук' : 'Выключить звук'} aria-label={muted ? 'Включить звук' : 'Выключить звук'}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9v6h4l5 4V5L8 9z" />
        {muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />}
      </svg>
    </button>
  );
}


/** One optional undertaking for the decade, beside the family's work. */
function DeedBar() {
  const g = useStore((s) => s.game);
  const apply = useStore((s) => s.apply);
  const setOverlay = useStore((s) => s.setOverlay);
  if (!g || g.turn < 1) return null;
  const kinds: E.DeedKind[] = ['explore', 'build', 'teach'];
  return (
    <div className="panel deed-bar" data-tour="deeds">
      <span className="deed-title">Дело десятилетия</span>
      {kinds.map((k) => {
        const st = E.deedStatus(g, k);
        const on = g.deed === k;
        return (
          <button key={k} className={'deed' + (on ? ' on' : '') + (!st.ok ? ' off' : '')} disabled={!st.ok && !on}
            onClick={() => { if (k === 'explore') { if (!on) apply((s) => E.chooseDeed(s, k), 'click'); setOverlay('outfit'); } else apply((s) => E.chooseDeed(s, k), 'click'); }} data-tip={`${E.DEED_DESC[k]}${st.why ? ` — ${st.why}` : ''}`}>
            <b>{st.name}</b><span>{st.ok ? st.cost : st.why}</span>
          </button>
        );
      })}
    </div>
  );
}
