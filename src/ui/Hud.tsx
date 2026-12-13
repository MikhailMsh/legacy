import { useEffect, useState } from 'react';
import { useStore } from '../store';
import * as E from '../game/engine';
import { ERAS, ERA_GOALS, FOCUS_ORDER, FOCUS_STAT, HEIRLOOMS, STAT_DESC, STAT_NAMES, TRADITIONS, TRAITS } from '../game/data/core';
import type { StatKey } from '../game/types';
import { FocusIcon, Icon, Portrait, StatIcon } from './icons';
import { ageWord } from '../scene/Character';
import { audio } from '../audio/audio';

const STATS: StatKey[] = ['wealth', 'knowledge', 'honor', 'unity'];

function StatChip({ k, v, prev }: { k: StatKey; v: number; prev?: number }) {
  const [flash, setFlash] = useState<number | null>(null);
  useEffect(() => {
    if (prev === undefined || prev === v) return;
    setFlash(v - prev);
    const id = setTimeout(() => setFlash(null), 1800);
    return () => clearTimeout(id);
  }, [v]); // eslint-disable-line react-hooks/exhaustive-deps
  const low = k !== 'knowledge' && v <= 15;
  return (
    <div className={'stat' + (low ? ' low' : '')} data-tip={`${STAT_NAMES[k]}: ${STAT_DESC[k]}`}>
      <StatIcon k={k} />
      <div className="stat-body">
        <span className="stat-name">{STAT_NAMES[k]}</span>
        <b>{v}</b>
      </div>
      {k !== 'knowledge' && <div className="stat-bar"><i style={{ width: `${v}%` }} /></div>}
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
        <div className="panel crest">
          <div className="crest-emblem"><Icon name="crown" size={26} /></div>
          <div>
            <div className="crest-title">Род {g.familyName}</div>
            <div className="crest-sub">{era.name} · {era.epoch}</div>
            <div className="crest-sub">Год рода {g.year} · поколений: {gen} · глава: <b>{h.name}</b></div>
            <div className="goal" data-tip={`${ERA_GOALS[g.era].name}: ${ERA_GOALS[g.era].hint}. ${prog.label}`}>
              <span className="goal-label">Цель эпохи</span>
              <b>{ERA_GOALS[g.era].name}</b>
              <div className="era-progress"><i style={{ width: `${ust.knowledge ? prog.value * 100 : 0}%` }} /><span>{!ust.knowledge ? 'Знания ещё не открыты' : g.era < 6 ? `Знания ${g.stats.knowledge} / ${ERAS[g.era].knowledgeToNext}` : `Ход ${g.turnsInEra} из 5`}</span></div>
            </div>
          </div>
        </div>
        <div className="panel stats">
          {STATS.filter((k) => ust[k]).map((k) => <StatChip key={k} k={k} v={g.stats[k]} prev={prevStats[k]} />)}
          {!ust.wealth && <div className="stat muted small" style={{ minWidth: 200 }}>Показатели появятся, когда род чему-то научится</div>}
        </div>
        <div className="top-buttons">
          <button className={'icon-btn' + (shopOpen ? ' on' : '')} onClick={() => setShop(!shopOpen)} data-tip="Влияние: потратить достаток и славу"><Icon name="coin" /></button>
          <button className="icon-btn" onClick={() => setOverlay('tree')} data-tip="Древо рода (T)"><Icon name="tree" /></button>
          <button className="icon-btn" onClick={() => setOverlay('chronicle')} data-tip="Летопись и эпохи (L)"><Icon name="scroll" /></button>
          <button className="icon-btn" onClick={() => setOverlay('pause')} data-tip="Меню (Esc)"><Icon name="menu" /></button>
          <MuteButton />
        </div>
      </div>

      {g.traditions.length > 0 && (
        <div className="traditions">
          {g.traditions.map((t) => <span key={t} className="tradition" data-tip={TRADITIONS[t].desc}>{TRADITIONS[t].name}</span>)}
        </div>
      )}

      <CharacterPanel />
      <RelicPanel />
      <ShopPanel />
      <RelicShelf />

      <div className="hud-bottom">
        <div className="panel family-strip">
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
        <div className="panel actions">
          <div className="focus-row">
            {FOCUS_ORDER.map((k) => {
              const open = unl[k];
              return (
                <button key={k} className={'focus' + (g.focus === k ? ' on' : '') + (!open ? ' locked' : '') + (open && adv.focus === k && g.focus !== k ? ' suggest' : '')} onClick={() => open && setFocus(k)} data-tip={open ? era.focusDesc[k] : E.lockHint(k)}>
                  <FocusIcon k={k} />
                  <span className="focus-name">{open ? era.focusNames[k] : '???'}</span>
                  <span className="focus-stat">{open ? STAT_NAMES[FOCUS_STAT[k]] : 'не открыто'}</span>
                </button>
              );
            })}
          </div>
          <div className="advance-col">
            <div className="advice" data-tip="Подсказка летописца">{adv.text}</div>
            <div className="advance-hint">+{gain.amount} {STAT_NAMES[gain.stat].toLowerCase()} · −{E.upkeep(g)} достатка на пропитание</div>
            <button className="btn primary advance" disabled={blocked} onClick={() => advance()}>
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
  const [hiddenKey, setHiddenKey] = useState('');
  const key = `${g.turn}:${g.lastResult?.text ?? ''}`;
  if (hiddenKey === key || !g.lastSummary || !g.lastSummary.lines.length || g.queue.length) return null;
  return (
    <div className="panel report">
      <button className="x" onClick={() => setHiddenKey(key)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
            {g.lastSummary && g.lastSummary.lines.length > 0 && (
        <>
          <h4>Минуло десять лет · год {g.lastSummary.year}</h4>
          <ul>{g.lastSummary.lines.map((l, i) => <li key={i}>{l}</li>)}</ul>
        </>
      )}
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
      {c.notes.length > 0 && <ul className="notes">{c.notes.slice(-5).map((n, i) => <li key={i}><span>{n.year}</span>{n.text}</li>)}</ul>}
      {!readOnly && inter && (
        <button className="btn interact" disabled={g.interactedThisTurn || g.queue.length > 0} onClick={() => apply((s) => E.interact(s, c.id), 'choice')} data-tip={inter.desc}>
          {g.interactedThisTurn ? 'Время с семьёй в этом ходу уже потрачено' : inter.label}
        </button>
      )}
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
  const d = HEIRLOOMS[r.id];
  const honored = g.bought?.includes('honor_relic');
  const ust = E.unlockedStats(g);
  const busy = g.queue.length > 0;
  return (
    <div className="panel side relic-panel">
      <button className="x" onClick={() => setRelic(null)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <div className="modal-kicker"><Icon name="relic" size={14} /> Реликвия рода</div>
      <h3>{d.name}</h3>
      <p>{d.desc}</p>
      <p className="muted small">Появилась в эпоху «{ERAS[r.era].name}», год рода {r.year}. Связана с именем: {r.by}.</p>
      {confirm ? (
        <div className="relic-confirm">
          <p>{confirm === 'sell' ? `Продать за ${E.relicPrice(g)} достатка? Родня этого не простит сразу: −Единство${ust.honor ? ', −Слава' : ''}.` : 'Поднести в дар правителю? +Слава, но вещь уйдёт из рода навсегда.'}</p>
          <div className="row-end"><button className="btn ghost" onClick={() => setConfirm(null)}>Нет</button><button className="btn primary" onClick={() => act(r.id, confirm)}>Да</button></div>
        </div>
      ) : (
        <div className="relic-actions">
          <button className="btn" disabled={honored || busy} onClick={() => act(r.id, 'honor')} data-tip="Раз в 10 лет: +Единство, родня теплеет">{honored ? 'Уже чтили в эти годы' : 'Почтить память'}</button>
          <button className="btn" disabled={busy || !ust.wealth} onClick={() => setConfirm('sell')}>Продать · +{E.relicPrice(g)}</button>
          <button className="btn" disabled={busy || !ust.honor} onClick={() => setConfirm('gift')} data-tip={ust.honor ? '' : 'Слава ещё не открыта'}>Поднести в дар</button>
        </div>
      )}
    </div>
  );
}

function RelicShelf() {
  const g = useStore((s) => s.game)!;
  const cur = useStore((s) => s.relic);
  const setRelic = useStore((s) => s.setRelic);
  if (!g.heirlooms.length) return null;
  return (
    <div className="panel relic-shelf">
      <div className="shelf-title">Реликвии</div>
      {g.heirlooms.map((h) => (
        <button key={h.id} className={'shelf-item' + (cur?.id === h.id ? ' on' : '')} onClick={() => setRelic(cur?.id === h.id ? null : h)} data-tip={HEIRLOOMS[h.id].name}>
          <Icon name="relic" size={18} /><span>{HEIRLOOMS[h.id].name}</span>
        </button>
      ))}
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
      {groups.map(([k, title]) => (
        <div key={k} className="shop-group">
          <h4><StatIcon k={k} size={16} /> {title} <span className="muted small">· есть {ust[k] ? g.stats[k] : '—'}</span></h4>
          {!ust[k] ? <p className="muted small">{STAT_NAMES[k]} ещё не открыт{k === 'honor' ? 'а' : ''}: род должен до этого дорасти.</p> :
            E.SHOP.filter((it) => it.stat === k).map((it) => {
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
