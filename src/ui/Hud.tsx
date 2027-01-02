import { OMEN_NAME } from '../game/data/omens';
import { wearing } from '../scene/gear';
import { lookFor } from '../scene/models';
import { HOMES } from '../game/data/homes';
import { modText } from '../game/data/fate';
import { useEffect, useRef, useState } from 'react';
import type React from 'react';
import { useStore } from '../store';
import * as E from '../game/engine';
import { ERAS, ERA_GOALS, FOCUS_ORDER, FOCUS_STAT, HEIRLOOMS, STAT_DESC, STAT_NAMES, TRADITIONS, TRAITS } from '../game/data/core';
import type { Character, GameState, StatKey } from '../game/types';
import { FocusIcon, Icon, Portrait, PropIcon, StatIcon } from './icons';
import { RELIC_PROP } from '../scene/relic-props';
import { ageWord } from '../scene/Character';
import { audio } from '../audio/audio';
import { thought } from '../game/data/heroes';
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
  const hint = useStore((s) => s.statHint?.[k]);
  const low = (k === 'unity' && v <= 25) || (k === 'wealth' && v <= 10);
  const store = useStore((s) => (s.game ? E.storeOf(s.game) : 0));
  return (
    <div className={'stat' + (low ? ' low' : '') + (hint ? ' hint-' + hint : '')} data-tour={'stat-' + k} data-tip={`${STAT_NAMES[k]}: ${(k === 'wealth' ? `${STAT_DESC[k]} Кладовая вмещает ${store}, лишнее портится.` : STAT_DESC[k])}`}>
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

/** A side panel: the cross stays in its corner, only the body scrolls. */
function Side({ onClose, className = '', children }: { onClose: () => void; className?: string; children: React.ReactNode }) {
  return (
    <div className={'panel side ' + className}>
      <button className="x" onClick={onClose} aria-label="Закрыть"><Icon name="close" size={16} /></button>
      <div className="side-body">{children}</div>
    </div>
  );
}

function usePrev<T>(v: T) {
  const [p, setP] = useState<T>(v);
  const [cur, setCur] = useState<T>(v);
  if (v !== cur) { setP(cur); setCur(v); }
  return p;
}

const worn = (c: Character, age: number, era: number) => wearing(c, age, era, lookFor(c, age, era).gear);
/** What the player folded on a phone stays folded next time. */
function useFold(key: string) {
  const [on, set] = useState(() => { try { return localStorage.getItem('legacy-fold-' + key) === '1'; } catch { return false; } });
  return [on, (v: boolean) => { set(v); audio.sfx('click'); try { localStorage.setItem('legacy-fold-' + key, v ? '1' : '0'); } catch { /* private window */ } }] as const;
}
export function Hud() {
  const shopOpen = useStore((st) => st.shop);
  const setShop = useStore((st) => st.setShop);
  const g = useStore((s) => s.game)!;
  const setOverlay = useStore((s) => s.setOverlay);
  const advance = useStore((s) => s.advance);
  const test = useStore((s) => s.settings.test || 0);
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
  const showToast = useStore((s) => s.showToast);
  const shelf = useStore((s) => s.shelf);
  const setShelf = useStore((s) => s.setShelf);
  const unl = E.unlockedFocus(g);
  const ust = E.unlockedStats(g);
  const gen = Math.max(...Object.values(g.characters).filter((c) => c.blood).map((c) => c.generation)) + 1;

  const help = useStore((s) => s.help);
  const [plates, setPlates] = useFold('plates'), [more, setMore] = useFold('more'); // the panel folds only on phones
  const shelfN = E.relics(g).length;
  const lawTip = [`Глава: ${E.known(h)}. Поколений: ${gen}.`, g.home && g.era > 0 ? `Живём ${HOMES[g.home].at}: ${modText(HOMES[g.home].mod)}.` : '', `${E.ERA_MECHANIC[g.era].name}: ${E.mechanicText(g.era, g)}`, ...E.lawList(g).map((l) => `«${l.name}»: ${l.text}.`), g.traditions.length ? `Традиции: ${g.traditions.map((x) => TRADITIONS[x].name).join(', ')}.` : ''].filter(Boolean).join(' ');
  return (
    <div className="hud">
      <div className="hud-top">
        <div className="left-col">
          <div className="panel crest" data-era={g.era} data-tour="crest" data-tip={lawTip}>
            <div className="crest-emblem"><Icon name="crown" size={20} /></div>
            <div className="crest-main">
              <FamilyName text={E.familyTitle(g)} era={g.era} />
              <div className="crest-sub"><span>{era.name}</span><span>год {g.year}</span>{g.flags.plague && g.era === 3 ? <span>идёт мор</span> : null}{g.era === 5 && g.market !== undefined ? <span>рынок: {['обвал', 'спад', 'ровно', 'рост', 'бум'][g.market + 2]}</span> : null}</div>
            </div>
          </div>
          <div className={'goal' + (plates || help ? '' : ' folded')}>
            <div className="era-progress" data-tour="goal" data-tip={`${prog.label}${g.era < 6 ? ` Дальше: «${ERAS[g.era + 1].name}».` : ''}`}><i style={{ width: `${prog.value * 100}%` }} /><span>{g.era < 6 ? <>{es.keyBy === 'family' ? '✓ ' : ''}{es.keyName}<em>{es.turns < es.minTurns ? `ещё ${E.yearsText((es.minTurns - es.turns) * E.stepOf(g))}` : es.keyBy === 'family' ? 'готово' : 'изобретите'}</em></> : g.flags.noAI ? 'Технология будущего' : 'Искусственный разум'}</span></div>
            <Fate g={g} folded={!plates && !help} />
            <button className="fold fold-plates" aria-expanded={plates} aria-label={plates ? 'Свернуть' : 'Развернуть'} onClick={() => setPlates(!plates)}><i /></button>
            {g.eraReady && <button data-tour="era" className="btn primary era-go" disabled={blocked} onClick={() => act(E.proposeEra, 'click')}>В новую эпоху</button>}
          </div>
          <div className="party" data-tour="family">
            {alive.map((c) => {
              const a = E.ageOf(g, c);
              return (
                <button key={c.id} className={'fam' + (selectedId === c.id ? ' on' : '') + (c.id === g.headId ? ' head' : '')} onClick={() => select(selectedId === c.id ? null : c.id)} data-tip={`${c.name}${c.nick ? ` ${c.nick}` : ''}, ${a} ${ageWord(a)}. «${thought(g, c)}»`}>
                  <Portrait c={c} age={a} era={g.era} size={alive.length > 10 ? 34 : 42} />
                  {c.id === g.headId && <span className="fam-crown"><Icon name="crown" size={12} /></span>}
                </button>
              );
            })}
          </div>
        </div>
        {ust.wealth && <div className="panel stats">
          {STATS.filter((k) => ust[k]).map((k) => <StatChip key={k} k={k} v={g.stats[k]} prev={prevStats[k]} />)}
        </div>}
        <div className="top-buttons">
          {shelfN > 0 && <button className={'icon-btn' + (shelf ? ' on' : '')} onClick={() => setShelf(!shelf)} data-tour="shelf" data-tip="Полка рода: реликвии и изобретения"><Icon name="relic" /><small>{shelfN}</small></button>}
          <button className="icon-btn" onClick={() => setOverlay('tree')} data-tour="tree" data-tip="Древо рода (T)"><Icon name="tree" /></button>
          <button className={'icon-btn' + (help ? ' on' : '')} onClick={() => useStore.getState().setHelp(!help)} data-tip="Подсказки: что куда нажимать (H)"><Icon name="help" /></button>
          <button className="icon-btn" data-tour="menu" onClick={() => setOverlay('pause')} data-tip="Меню и летопись (Esc)"><Icon name="menu" /></button>
          <MuteButton />
        </div>
      </div>

      <CharacterPanel />
      <RelicPanel />
      <ShopPanel />
      <InventionPanel />
      {shelf && <RelicShelf onClose={() => setShelf(false)} />}
      <TurnReport hidden={shelf} />

      <div className="hud-bottom">
        {!adv.quiet && <div className="advice">{adv.text}</div>}
        <div className={'panel hotbar' + (more || help ? '' : ' folded')}>
          <div className="slot-group"><small>Занятие на {E.yearsText(E.stepOf(g))}</small>
          <div className="slots" data-tour="focus">
            {FOCUS_ORDER.map((k, i) => {
              if (!unl[k]) return null; // what is not open yet does not take up room
              const open = unl[k]; const on = g.focus === k; const v = open ? E.focusGain(g, k) : null;
              return (
                <button key={k} data-focus={k} className={'slot' + (on ? ' on' : '') + (!open ? ' locked' : '') + (open && adv.focus === k && !on ? ' hinted' : '')} onClick={() => (open ? setFocus(k) : showToast(E.lockHint(k)))} data-tip={open ? `${era.focusDesc[k]} ${E.gainWhy(g, k)}` : E.lockHint(k)}>
                  <FocusIcon k={k} size={26} />
                  <b>{open ? era.focusNames[k] : 'Скоро'}</b>
                  <span>{v ? <Amount v={v.amount} k={v.stat} /> : ' '}{open && E.tired(g, k) > 0 ? <i className="tired">−{Math.round(E.tired(g, k) * 100)}%</i> : null}</span>
                </button>
              );
            })}
          </div></div>
          {deedsOpen(g) && <i className="bar-line" />}
          {deedsOpen(g) && <div className="slot-group"><small>{E.deedRoom(g) > 1 ? 'Дела, можно два' : 'Дело, по желанию'}</small><DeedBar /></div>}
          <i className="bar-line" />
          <div className="slot-group"><small>Траты</small><div className="slots">
            <button className={'slot' + (invOpen ? ' on' : '') + (canInvent ? ' ping' : '')} onClick={() => setInv(!invOpen)} data-tour="inv" data-tip="Изобретения: на что род тратит Знания"><Icon name="bulb" size={26} /><b>Изобретения</b><span>{canInvent ? 'можно!' : ' '}</span></button>
            <button className={'slot' + (shopOpen ? ' on' : '') + (!g.flags.shopOpened && ust.wealth && E.SHOP.some((it) => !E.canBuy(g, it)) ? ' ping' : '')} onClick={() => { if (!g.flags.shopOpened) act((s) => ({ ...s, flags: { ...s.flags, shopOpened: true } }), 'click'); setShop(!shopOpen); }} data-tour="shop" data-tip="Влияние: потратить достаток и славу"><Icon name="coin" size={26} /><b>Влияние</b><span>{' '}</span></button>
          </div></div>
          <div className="advance-wrap">
            <button className="fold fold-more" aria-expanded={more} onClick={() => setMore(!more)}><i /><span>{more ? 'Скрыть' : 'Дела'}</span>{!more && canInvent && <u aria-label="Можно изобрести" />}</button>
            <button className="btn primary advance" data-tour="advance" disabled={blocked} onClick={() => advance()} aria-label={`Прожить ${E.yearsText(test ? E.leapYears(g, test) : E.stepOf(g))}`}><span>Прожить</span><strong>{E.yearsText(test ? E.leapYears(g, test) : E.stepOf(g))}</strong></button>
            <Forecast g={g} />
          </div>
        </div>
      </div>
    </div>
  );
}
/** What is coming, what is special about this turn, and what was promised. Every plate says in words what to do; a click explains it in full. */
function Fate({ g, folded }: { g: GameState; folded: boolean }) {
  const tip = (s: string) => (folded ? s : undefined); // a folded plate says its name under the pointer
  const s = E.signView(g), v = E.vowView(g), o = g.omen, oath = E.oathView(g);
  const wish = g.queue.length ? undefined : E.wishView(g), apply = useStore((st) => st.apply), setOverlay = useStore((st) => st.setOverlay);
  const gifts = E.ancestors(g).length >= 2, gift = E.giftView(g), giftNew = gifts && E.giftOpen(g);
  const tell = (title: string, text: string, chips: { text: string; good: boolean }[]) => { audio.sfx('click'); useStore.setState({ story: { title, text, ids: [], chips } }); };
  const turns = (n: number) => E.yearsText(n * E.stepOf(g));
  return (
    <>
      {o && (() => {
        const need = E.omenNeed(g), have = Math.round(g.stats[o.stat]), ok = have >= need, left = Math.max(1, o.at - g.turn), name = OMEN_NAME(o.stat, g.era, o.n), stat = STAT_NAMES[o.stat]; const by = g.era >= 0 ? ERAS[g.era].focusNames[({ wealth: 'craft', honor: 'community', unity: 'hearth' } as const)[o.stat]] : '';
        return <button data-tour="omen" data-tip={tip(`Беда через ${turns(left)}: ${name}. Нужно: ${stat} ${need}, есть ${have}.`)} className={'fate-chip woe' + (ok ? ' ok' : '')} onClick={() => tell(`Идёт беда: ${name}`, `Она придёт через ${turns(left)}.\n\nЧто делать: к этому сроку нужно ${need} (${stat.toLowerCase()}), сейчас ${have}. Быстрее всего помогает занятие «${by}».\n\nХватит — откупитесь почти без потерь. Не хватит — придётся рискнуть жизнью родича или многое потерять.`, [{ text: `${stat}: ${have} из ${need}`, good: ok }])}>
          <StatIcon k={o.stat} size={18} /><small>Беда через {turns(left)}</small><b>{name}</b><span>{ok ? `Готовы: ${stat} ${have} из ${need}` : `Накопите: ${stat} ${have} из ${need}`}</span><i style={{ width: `${Math.min(100, (have / need) * 100)}%` }} /></button>;
      })()}
      {s && <button data-tour="sign" data-tip={tip(`Знамение: ${s.name}. ${s.hints.map((h) => h.text).join(', ')}.`)} className={'fate-chip sign' + (s.good ? '' : ' odd')} onClick={() => tell(`Знамение: ${s.name}`, `${s.say}\n\nЭто продлится ${E.yearsText(E.stepOf(g))}. Числа под занятиями уже это учитывают.`, s.hints)}>
        <Icon name="dice" size={18} /><small>Знамение на {E.yearsText(E.stepOf(g))}</small><b>{s.name}</b><span>{s.hints.map((h) => <em key={h.text} className={h.good ? 'up' : 'down'}>{h.text}</em>)}</span></button>}
      {v && <button data-tour="vow" data-tip={tip(`Клятва: ${v.goal}. Осталось: ${turns(Math.max(1, v.left))}.`)} className={'fate-chip vow' + (v.done ? ' ok' : '')} onClick={() => tell('Клятва предку', `${v.from} на смертном ложе просил${Object.values(g.characters).find((c) => E.known(c) === v.from || c.name === v.from)?.sex === 'f' ? 'а' : ''}: ${v.goal}. Вы поклялись.\n\nСколько осталось: ${turns(Math.max(1, v.left))}. Сделано: ${v.have} из ${v.need}.`, [{ text: 'Сдержать: Единство +12, Слава +12', good: true }, { text: 'Нарушить: Единство −10, Слава −8', good: false }])}>
        <Icon name="scroll" size={18} /><small>{v.done ? 'Клятва исполнена' : `Клятва, осталось: ${turns(Math.max(1, v.left))}`}</small><b>{v.goal[0].toUpperCase() + v.goal.slice(1)}</b><span>{v.done ? 'Награда придёт, когда пройдут эти годы' : `Сделано: ${v.have} из ${v.need}`}</span><i style={{ width: `${Math.min(100, (v.have / v.need) * 100)}%` }} /></button>}
      {wish && <button data-tip={tip(`Затея: ${wish.title}. ${wish.who.name} ждёт ответа.`)} className="fate-chip wish" onClick={() => apply(E.openWish, 'click')}>
        <Icon name="bulb" size={18} /><small>Затея</small><b>{wish.title}</b><span>{wish.who.name}</span></button>}
      {gifts && <button data-tip={tip(gift ? `Дары предков: ${gift.name}. ${gift.text}.` : 'Дары предков: выберите двоих, они встанут за родом.')} className="fate-chip gifts" onClick={() => setOverlay('gifts')}>
        <Icon name="relic" size={18} /><small>Дары предков</small><b>{gift ? gift.name : 'Выберите двоих'}</b><span>{gift ? gift.text : 'Они встанут за родом'}</span>{giftNew && <u aria-label="Можно выбрать заново" />}</button>}
      {oath && <button data-tip={tip(`Испытание эпохи: ${oath.name}. ${oath.text}.`)} className="fate-chip oath" onClick={() => tell('Испытание эпохи', `«${oath.name}». Вы взяли его сами и несёте до следующей эпохи.`, [{ text: oath.text, good: false }, { text: `В конце эпохи: реликвия и Слава +${E.OATH_HONOR}`, good: true }])}><Icon name="crown" size={18} /><small>Испытание эпохи</small><b>{oath.name}</b><span>{oath.text}</span></button>}
    </>
  );
}
/** The family name always fits its plate, whatever the age's lettering is. */
function FamilyName({ text, era }: { text: string; era: number }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { const fit = () => { const el = ref.current; if (!el) return; el.style.fontSize = ''; let px = parseFloat(getComputedStyle(el).fontSize); while (el.scrollWidth > el.clientWidth + 1 && px > 9) { px -= 1; el.style.fontSize = `${px}px`; } }; fit(); document.fonts?.ready.then(fit); const id = setTimeout(fit, 900); addEventListener('resize', fit); return () => { clearTimeout(id); removeEventListener('resize', fit); }; }, [text, era]);
  return <div ref={ref} className="crest-title era-font">{text}</div>;
}
/** What the next decade will bring for certain; shown while the big button is under the cursor. */
function Forecast({ g }: { g: GameState }) {
  const f = E.forecast(g); const u = E.unlockedStats(g);
  return (
    <div className="forecast" role="tooltip"><b>{E.stepOf(g) === 1 ? 'За этот год' : `За эти ${E.yearsText(E.stepOf(g))}`}</b>
      {(['wealth', 'knowledge', 'honor', 'unity'] as StatKey[]).filter((k) => u[k]).map((k) => <div key={k}><StatIcon k={k} size={17} /><span>{STAT_NAMES[k]}</span><em className={f.d[k] > 0 ? 'good' : f.d[k] < 0 ? 'bad' : ''}>{f.d[k] > 0 ? '+' : f.d[k] < 0 ? '−' : ''}{Math.abs(Math.round(f.d[k]))}</em></div>)}
      <div><Icon name="close" size={17} /><span>Кто-то умрёт</span><em className={f.death > 0.35 ? 'bad' : ''}>{Math.round(f.death * 100)}%</em></div>
      <small>{g.sign ? `С учётом знамения «${E.signView(g)?.name}»` : 'Остальное решит случай'}</small>
    </div>
  );
}
/** A number with the sign of its stock: read at a glance, no abbreviations. */
function Amount({ v, k }: { v: number; k: StatKey }) { return <em className="amt" aria-label={`${v > 0 ? '+' : ''}${v} ${STAT_NAMES[k]}`}>{v > 0 ? '+' : '−'}{Math.abs(v)}<StatIcon k={k} size={15} /></em>; }
function Cost({ text }: { text: string }) { const n = text.match(/\d+/); const k: StatKey | null = /достат/.test(text) ? 'wealth' : /знан/.test(text) ? 'knowledge' : null; return n && k ? <Amount v={-n[0]} k={k} /> : <>{text}</>; }

function TurnReport({ hidden }: { hidden: boolean }) {
  const g = useStore((s) => s.game)!;
  const trip = useStore((s) => s.trip);
  const [hiddenKey, setHiddenKey] = useState('');
  const [open, setOpen] = useState(false);
  const key = `${g.turn}:${g.lastResult?.text ?? ''}`;
  const busy = useStore((s) => !!s.selectedId || s.shop || s.inv || !!s.relic);
  // whoever opened something else has read the report: it does not come back to be closed again
  useEffect(() => { if (busy || hidden) setHiddenKey(key); }, [busy, hidden]); // eslint-disable-line react-hooks/exhaustive-deps
  if (hidden || busy || hiddenKey === key || !g.lastSummary || g.queue.length || g.turn === 0 || trip) return null;
  const L = g.lastLedger;
  const sum = (xs: { v: number }[]) => xs.reduce((a, x) => a + x.v, 0);
  const row = (x: { src: string; v: number }, i: number) => <li key={i} className={x.v >= 0 ? 'inc' : 'exp'}><span>{x.src}</span><b>{x.v > 0 ? '+' : ''}{x.v}</b></li>;
  return (
    <div className="panel report">
      <button className="x" onClick={() => setHiddenKey(key)} aria-label="Закрыть"><Icon name="close" size={14} /></button>
      <h4>{E.stepOf(g) === 1 ? 'Прошёл год' : `Прошло ${E.yearsText(E.stepOf(g))}`} · год {g.lastSummary.year}</h4>
      {L && E.unlockedStats(g).wealth && (
        <div className="ledger">
          <button className="ledger-head" onClick={() => setOpen(!open)}>
            Достаток: {L.start} → <b>{L.end}</b> <span className={L.end - L.start >= 0 ? 'inc' : 'exp'}>({L.end - L.start >= 0 ? '+' : ''}{L.end - L.start})</span> <small>{open ? 'скрыть' : 'откуда?'}</small>
          </button>
          {open && (
            <>
              {L.carried.length > 0 && <><div className="ledger-sub">Решения перед этим · {sum(L.carried) >= 0 ? '+' : ''}{sum(L.carried)}</div><ul>{L.carried.map(row)}</ul></>}
              <div className="ledger-sub">За эти годы · {sum(L.items) >= 0 ? '+' : ''}{sum(L.items)}</div>
              <ul>{L.items.map(row)}</ul>
            </>
          )}
        </div>
      )}
      {g.lastSummary.lines.length > 0 && <ul>{g.lastSummary.lines.map((l, i) => <li key={i} className={l.startsWith('Помнишь') ? 'echo' : l.startsWith('МИР:') ? 'world-news' : l.startsWith('НОВАЯ ЭПОХА') ? 'era-line' : ''}>{l.replace(/^МИР: /, 'В мире: ')}</li>)}</ul>}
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
          <h3><HeroName id={c.id} readOnly={readOnly} />{c.nick && <em className="nick">{c.nick}</em>} {c.id === g.headId && <span className="badge">Глава рода</span>}</h3>
          <div className="muted">{c.status === 'alive' ? `${a} ${ageWord(a)}` : `прожил${c.sex === 'f' ? 'а' : ''} ${a} ${ageWord(a)}`} · {E.relationToHead(g, c)} · {c.blood ? `поколение ${c.generation + 1}` : 'вошл' + (c.sex === 'f' ? 'а' : 'ёл') + ' в род'}</div>
          {(c.status !== 'alive') && <div className="muted small">{status}</div>}
        </div>
      </div>
      {c.status === 'alive' && <q className="thought">{thought(g, c)}</q>}
      <div className="traits">{c.traits.length ? c.traits.map((t) => <span key={t} className={'trait' + (t === 'frail' || t === 'restless' ? ' bad' : '')} data-tip={TRAITS[t].desc}>{TRAITS[t].name}</span>) : <span className="muted small">Черты ещё не проявились</span>}</div>
      {c.status === 'alive' && worn(c, a, g.era).length > 0 && <div className="muted small">{worn(c, a, g.era).join(' · ')}</div>}
      {c.status === 'alive' && c.id !== g.headId && (
        <div className="loyal-row"><span>Доверие к главе</span><div className="loyal"><i style={{ width: `${(c.loyalty + 100) / 2}%` }} /></div></div>
      )}
      <dl className="kin">
        <dt>Родители</dt><dd>{link(c.fatherId)}{c.fatherId && c.motherId ? ', ' : ''}{c.motherId ? link(c.motherId) : ''}</dd>
        <dt>Супруг(а)</dt><dd>{link(c.spouseId)}</dd>
        <dt>Дети</dt><dd>{kids.length ? kids.map((k, i) => <span key={k.id}>{i ? ', ' : ''}{link(k.id)}</span>) : '—'}</dd>
      </dl>
      {c.status === 'alive' && <Contribution id={c.id} />}
      {c.trial && <p className="muted small">Испытание новичка: до {c.trial.until} года</p>}
      {c.trialResult && !c.trial && <p className="muted small">Итог испытания: {c.trialResult}.</p>}
      {c.vice && <p className="muted small" style={{ color: '#f0a08a' }}>Пьёт. Поможет высокое Единство.</p>}
      {c.lineage === 'spouse' && <p className="muted small">Растёт в роду второго родителя.</p>}
      {(g.disinherited ?? []).includes(c.id) && <p className="muted small">Лишён{c.sex === 'f' ? 'а' : ''} права наследования.</p>}
      {g.heirId === c.id && <p className="muted small"><b>Назначенный наследник.</b></p>}
      {c.notes.length > 0 && <ul className="notes">{c.notes.slice(-5).map((n, i) => <li key={i}><span>{n.year}</span>{n.text}</li>)}</ul>}
      {!readOnly && inter && (
        <button className="btn interact" disabled={g.interactedThisTurn || g.queue.length > 0} onClick={() => apply((s) => E.interact(s, c.id), 'choice')} data-tip={inter.desc}>
          {g.interactedThisTurn ? 'Время с семьёй в эти годы уже потрачено' : inter.label}
        </button>
      )}
      {!readOnly && c.status === 'alive' && <FamilyActions id={c.id} />}
    </div>
  );
}

/** The name itself is the field: press it and write another. */
function HeroName({ id, readOnly }: { id: string; readOnly: boolean }) {
  const c = useStore((s) => s.game!.characters[id]); const apply = useStore((s) => s.apply);
  const [v, setV] = useState<string | null>(null);
  useEffect(() => setV(null), [id]);
  const done = () => { if (v !== null && v.trim()) apply((s) => E.rename(s, id, v), 'click'); setV(null); };
  if (v !== null) return <input className="hero-name" autoFocus value={v} maxLength={14} aria-label="Имя" onFocus={(e) => e.target.select()} onChange={(e) => setV(e.target.value)} onBlur={done} onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Enter') done(); if (e.key === 'Escape') setV(null); }} />;
  return readOnly || c.status !== 'alive' ? <>{c.name}</> : <button className="hero-name" onClick={() => setV(c.name)} data-tip="Дать другое имя">{c.name}<svg viewBox="0 0 24 24" width="14" height="14" aria-hidden><path d="M4 20l1-5L16 4l4 4L9 19z" fill="none" stroke="currentColor" strokeWidth="2" strokeLinejoin="round" /></svg></button>;
}

function Contribution({ id }: { id: string }) {
  const g = useStore((s) => s.game)!;
  const c = g.characters[id];
  const a = E.ageOf(g, c);
  const worker = a >= 14;
  const tr = c.traits.map((t) => TRAITS[t]).filter((t) => t.focus);
  return (
    <div className="contrib">
      <div><span>Расход</span><b>{E.mouthOf(g) < 1 ? '−1 достаток на двоих' : '−1 достаток'} за {E.yearsText(E.stepOf(g))}</b></div>
      <div><span>Вклад</span><b>{worker ? '+1 достатка к «' + ERAS[g.era].focusNames.craft + '»' : 'пока ребёнок'}</b></div>
      {tr.length > 0 && <div><span>Черты</span><b>{tr.map((t) => `${t.name}: +2 к «${ERAS[g.era].focusNames[t.focus!]}»`).join(', ')}</b></div>}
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
    <Side onClose={() => select(null)}>
      <CharacterInfo id={id} />
    </Side>
  );
}

function RelicPanel() {
  const r = useStore((s) => s.relic);
  const g = useStore((s) => s.game)!;
  const setRelic = useStore((s) => s.setRelic);
  const setShelf = useStore((s) => s.setShelf);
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
    <Side onClose={() => setRelic(null)} className="relic-panel">
      <button className="link back" onClick={() => setShelf(true)}>← Вся полка</button>
      <div className="modal-kicker">{inv ? 'Изобретение рода · реликвия' : 'Реликвия рода'}</div>
      <div className="relic-pic"><PropIcon name={RELIC_PROP[v.id] ?? 'chest'} size={96} /><h3>{v.name}</h3></div>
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
          <button className="btn" disabled={honored || busy} onClick={() => act(v.id, 'honor')} data-tip="Один раз за эти годы: +Единство, родня теплеет">{honored ? 'Уже чтили в эти годы' : 'Почтить память'}</button>
          {!inv && <>
            <button className="btn" disabled={busy || !ust.wealth} onClick={() => setConfirm('sell')}>Продать · +{E.relicPrice(g)}</button>
            <button className="btn" disabled={busy || !ust.honor} onClick={() => setConfirm('gift')} data-tip={ust.honor ? '' : 'Слава ещё не открыта'}>Поднести в дар</button>
          </>}
        </div>
      )}
    </Side>
  );
}

function RelicShelf({ onClose }: { onClose: () => void }) {
  const g = useStore((s) => s.game)!;
  const cur = useStore((s) => s.relic);
  const setRelic = useStore((s) => s.setRelic);
  const all = E.relics(g);
  if (!all.length || cur) return null;
  const eras = [...new Set(all.map((r) => r.era))];
  return (
    <Side onClose={onClose} className="shelf-panel">
      <div className="modal-kicker">Полка рода</div>
      {eras.map((e) => (
        <div key={e} className="shelf-era">
          <div className="shelf-era-name">{ERAS[e].name}</div>
          <div className="shelf-row">
            {all.filter((r) => r.era === e).map((r) => (
              <button key={r.key} className={'shelf-item' + (r.kind === 'heirloom' ? ' heir' : '')} onClick={() => setRelic({ kind: r.kind, id: r.id })} data-tip={r.name}>
                <PropIcon name={RELIC_PROP[r.id] ?? 'chest'} size={58} /><span>{r.name}</span>
              </button>
            ))}
          </div>
        </div>
      ))}
    </Side>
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
      <h4>Соперники: {E.rivalName(g)}</h4>
      <p className="muted small">Сила врага: {g.rival.strength}/100 </p>
      {opts.map((o) => (
        <button key={o.id} className={'shop-item' + (o.id === 'nuke' ? ' nuke' : '')} disabled={!!o.why} onClick={() => (o.id === 'nuke' ? setAsk(true) : act((s) => E.wage(s, o.id), o.id === 'peace' ? 'chime' : 'death'))} data-tip={o.why ?? o.desc}>
          <b>{o.name}</b><span className="cost">{o.chance ? `≈${Math.round(o.chance * 100)}%` : ''}</span>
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
  return (
    <Side onClose={() => setInv(false)} className="inv-panel">
      <div className="modal-kicker"><Icon name="bulb" size={14} /> Изобретения рода</div>
      <div className="inv-have">{ust.knowledge ? <>Знаний: <b>{g.stats.knowledge}</b></> : 'Знания ещё не открыты'}</div>
      {list.map((d) => {
        const st = E.inventionStatus(g, d);
        return (
          <div key={d.id} data-tip={d.desc} className={'inv-item' + (st.ok ? ' ok' : '')}>
            <PropIcon name={RELIC_PROP[d.id] ?? 'chest'} size={54} />
            <div className="inv-main">
              <div className="inv-top"><b>{d.name}{d.key ? ' ★' : ''}</b>{st.adopted && <em>вдвое дешевле</em>}</div>
              <div className="inv-eff">{d.effects.map((e) => E.effectLabel(g, e)).join(' · ')}</div>
              <div className="inv-bar" data-tip={`Отложено ${st.paid} из ${st.full} знаний`}><i style={{ width: `${Math.min(100, (st.paid / Math.max(1, st.full)) * 100)}%` }} /><i className="can" style={{ width: `${Math.min(100, ((st.paid + g.stats.knowledge) / Math.max(1, st.full)) * 100)}%` }} /><span>{st.paid ? `${st.paid} / ` : ''}{st.full} знаний{st.wealth ? ` · ${st.wealth} достатка` : ''}</span></div>
              {st.ok ? <button className="btn primary small" onClick={() => act((s) => E.invent(s, d.id), 'era')}>Изобрести</button>
                : st.canPut && st.remaining > 0 ? <button className="btn small" onClick={() => act((s) => E.putKnowledge(s, d.id), 'click')}>Отложить {Math.min(g.stats.knowledge, st.cost)} знаний</button>
                : <span className="inv-why">{st.why}</span>}
            </div>
          </div>
        );
      })}
      {!list.length && <p className="muted">Все изобретения этой эпохи уже в роду.</p>}
    </Side>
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
    <Side onClose={() => setShop(false)} className="shop-panel">
      <div className="modal-kicker"><Icon name="coin" size={14} /> Влияние рода</div>
      <RivalSection />
      {groups.map(([k, title]) => (
        <div key={k} className="shop-group">
          <h4><StatIcon k={k} size={16} /> {title} <span className="muted small">· есть {ust[k] ? g.stats[k] : '—'}</span></h4>
          {!ust[k] ? <p className="muted small">{STAT_NAMES[k]} ещё не открыт{k === 'honor' ? 'а' : ''}: род должен до этого дорасти.</p> :
            E.SHOP.filter((it) => it.stat === k && (!it.eras || it.eras.includes(g.era))).map((it) => {
              const why = busy ? 'Сначала решите текущее событие' : E.canBuy(g, it);
              return (
                <button key={it.id} className="shop-item" disabled={!!why} onClick={() => buy(it.id)} data-tip={why ?? it.desc}>
                  <b>{it.name}</b><span className="cost">−{E.priceOf(g, it)}</span>
                  <small>{why && why !== 'Уже сделано в эти годы' && !why.startsWith('Нужно') ? why : it.desc}{why === 'Уже сделано в эти годы' ? ' · уже сделано' : ''}</small>
                </button>
              );
            })}
        </div>
      ))}
    </Side>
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


const DEED_GLYPH: Record<E.DeedKind, 'walk' | 'house' | 'book' | 'crown'> = { explore: 'walk', build: 'house', teach: 'book', work: 'crown' };
/** One optional undertaking for the decade, beside the family's work. */
/** Side deeds appear when there is somebody to do them. */
const deedsOpen = (g: GameState) => g.turn >= 3 || (g.turn >= 1 && E.living(g).length >= 2);
function DeedBar() {
  const g = useStore((s) => s.game);
  const apply = useStore((s) => s.apply);
  const setOverlay = useStore((s) => s.setOverlay);
  const showToast = useStore((s) => s.showToast);
  if (!g || !deedsOpen(g)) return null;
  const kinds: E.DeedKind[] = ['explore', 'build', 'teach', 'work'];
  return (
    <div className="slots" data-tour="deeds">
      {kinds.map((k) => {
        const st = E.deedStatus(g, k);
        const on = g.deed === k || g.deed2 === k;
        const click = () => {
          if (!st.ok && !on) { showToast(st.why ?? 'Сейчас нельзя'); return; }
          if (k === 'explore') { if (!on) apply((s) => E.chooseDeed(s, k), 'click'); setOverlay('outfit'); } else apply((s) => E.chooseDeed(s, k), 'click');
        };
        return (
          <button key={k} className={'slot deed' + (on ? ' on' : '') + (!st.ok ? ' off' : '')} onClick={click} data-tip={`${st.name}. ${E.DEED_DESC[k]}${st.why ? ` ${st.why}.` : ''}`}>
            <Icon name={DEED_GLYPH[k]} size={26} />
            <b>{k === 'explore' ? 'Поход' : k === 'build' ? 'Стройка' : k === 'work' ? E.workName(g.era) : 'Учёба'}</b>{k === 'work' && <i className="work-steps">{[0, 1, 2].map((i) => <i key={i} className={i < E.workDone(g) ? 'on' : ''} />)}</i>}<span>{st.ok ? <Cost text={st.cost} /> : k === 'explore' && /взросл/.test(st.why ?? '') ? 'нужны двое' : /^Нужно \d+/.test(st.why ?? '') ? `мало: ещё ${Math.max(1, +st.why!.match(/\d+/)![0] - Math.round(g.stats.wealth))}` : (k === 'build' || (k === 'work' && E.workDone(g) >= 3)) && E.unlockedStats(g).wealth ? 'готово' : 'позже'}</span>
          </button>
        );
      })}
    </div>
  );
}
