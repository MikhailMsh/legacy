// Hint mode: everything that can be pressed is ringed and explained, and the best next step glows. And the encyclopedia, where the longer words live.
import { useEffect, useMemo, useState } from 'react';
import * as E from '../game/engine';
import { guide } from '../game/data/guide';
import { useStore } from '../store';
import { Icon } from './icons';

interface Spot { sel: string; tag: string; title: string; text: string; page: string }
const T = E.TIPS;
const SPOTS: Spot[] = [
  { sel: '[data-tour="omen"]', tag: 'Беда', ...T.omen, page: 'fate' }, { sel: '[data-tour="sign"]', tag: 'Знамение', ...T.sign, page: 'fate' }, { sel: '[data-tour="vow"]', tag: 'Клятва', ...T.vow, page: 'fate' }, { sel: '[data-tour="era"]', tag: 'Новая эпоха', ...T.era, page: 'eras' },
  { sel: '[data-tour="crest"]', tag: 'Род', title: 'Ваш род', text: 'Имя, эпоха и год. Наведите, чтобы увидеть законы и место рода.', page: 'laws' }, { sel: '[data-tour="goal"]', tag: 'Цель', ...T.goal, page: 'eras' }, { sel: '[data-tour="family"]', tag: 'Люди', ...T.family, page: 'family' },
  { sel: '.panel.stats', tag: 'Запасы', title: 'Запасы рода', text: 'Достаток кормит, Знания открывают новое, Слава защищает, Единство держит семью вместе.', page: 'stats' },
  { sel: '[data-tour="shelf"]', tag: 'Полка', ...T.shelf, page: 'relics' }, { sel: '[data-tour="tree"]', tag: 'Древо', title: 'Древо рода', text: 'Все поколения от основателя. Нажмите на любого, чтобы вспомнить его.', page: 'family' }, { sel: '[data-tour="menu"]', tag: 'Меню', title: 'Меню', text: 'Летопись, настройки, сохранение и энциклопедия.', page: 'turn' },
  { sel: '[data-tour="focus"]', tag: '1. Занятие', ...T.focus, page: 'turn' }, { sel: '[data-tour="deeds"]', tag: '2. Дело', ...T.deeds, page: 'turn' }, { sel: '[data-tour="inv"]', tag: 'Открыть', ...T.inv, page: 'spend' }, { sel: '[data-tour="shop"]', tag: 'Купить', ...T.shop, page: 'spend' }, { sel: '[data-tour="advance"]', tag: '3. Прожить', ...T.advance, page: 'turn' },
];
/** What is most useful right now, and where to press for it. */
function nextStep(g: NonNullable<ReturnType<typeof useStore.getState>['game']>): { sel: string; text: string } {
  const a = E.advice(g);
  if (g.eraReady) return { sel: '[data-tour="era"]', text: a.text };
  if (a.focus) return { sel: `[data-focus="${a.focus}"]`, text: a.text };
  if (g.omen && g.stats[g.omen.stat] < E.omenNeed(g)) { const f = ({ wealth: 'craft', honor: 'community', unity: 'hearth' } as const)[g.omen.stat]; if (E.unlockedFocus(g)[f]) return { sel: `[data-focus="${f}"]`, text: 'Скоро беда. Это занятие быстрее всего поможет к ней подготовиться.' }; }
  if (/изобрести/.test(a.text)) return { sel: '[data-tour="inv"]', text: a.text };
  return { sel: '[data-tour="advance"]', text: a.quiet ? `Всё готово. Можно прожить ${E.yearsText(E.stepOf(g))}.` : a.text };
}

export function HelpMode() {
  const g = useStore((s) => s.game)!; const close = () => useStore.getState().setHelp(false); const open = useStore((s) => s.openGuide);
  const [at, setAt] = useState<number | null>(null); const [box, setBox] = useState<{ i: number; r: DOMRect }[]>([]); const [best, setBest] = useState<DOMRect | null>(null);
  const step = useMemo(() => nextStep(g), [g]);
  useEffect(() => {
    let last = ''; const look = () => {
      const seen = SPOTS.map((s, i) => ({ i, r: document.querySelector(s.sel)?.getBoundingClientRect() })).filter((x): x is { i: number; r: DOMRect } => !!x.r && x.r.width > 0); const b = document.querySelector(step.sel)?.getBoundingClientRect() ?? null;
      const key = [...seen.map((x) => x.r), b].map((r) => (r ? `${r.x | 0},${r.y | 0},${r.width | 0},${r.height | 0}` : '')).join('|'); if (key !== last) { last = key; setBox(seen); setBest(b); }
    };
    look(); const id = setInterval(look, 250); return () => clearInterval(id);
  }, [step.sel]);
  const s = at === null ? null : SPOTS[at];
  return (
    <div className="help" role="dialog" aria-label="Режим подсказок">
      {box.map(({ i, r }) => { const low = r.top > window.innerHeight * 0.55, side = r.left < 60 && r.width < 300 && !low; return (
        <button key={i} className={'help-ring' + (at === i ? ' on' : '')} style={{ left: r.x - 4, top: r.y - 4, width: r.width + 8, height: r.height + 8 }} onClick={() => setAt(at === i ? null : i)} onPointerEnter={(e) => e.pointerType === 'mouse' && setAt(i)} aria-label={SPOTS[i].title}>
          <span className={side ? 'h-side' : low ? 'h-up' : 'h-down'}>{SPOTS[i].tag}</span></button>); })}
      {best && <i className="help-best" style={{ left: best.x - 7, top: best.y - 7, width: best.width + 14, height: best.height + 14 }} />}
      <div className="help-card panel">
        <button className="x" onClick={close} aria-label="Выключить подсказки"><Icon name="close" size={18} /></button>
        <h3>{s ? s.title : 'Что сделать сейчас'}</h3><p>{s ? s.text : step.text}</p>
        {!s && <p className="muted small">Яркая рамка показывает, куда нажать. Наведите на любую другую рамку, и я объясню, что это.</p>}
        <div className="row-end"><button className="btn ghost" onClick={() => open(s?.page ?? 'turn')}>Прочитать подробнее</button><button className="btn primary" onClick={close}>Играть</button></div>
      </div>
    </div>
  );
}

export function Guide() {
  const g = useStore((s) => s.game), inGame = useStore((s) => s.screen === 'game'), close = () => useStore.getState().setOverlay(null); const first = useStore((s) => s.guidePage);
  const pages = useMemo(() => guide(inGame ? g : null), [g, inGame]); const [id, setId] = useState(first ?? 'turn'); const [q, setQ] = useState('');
  const page = pages.find((p) => p.id === id) ?? pages[0]; const find = q.trim().toLowerCase();
  const items = find ? pages.flatMap((p) => p.items).filter((e) => `${e.title} ${e.text}`.toLowerCase().includes(find)) : page.items;
  return (
    <div className="modal-wrap dim">
      <div className="modal guide">
        <button className="x" onClick={close} aria-label="Закрыть"><Icon name="close" size={18} /></button>
        <nav><h2>Энциклопедия</h2><input value={q} onChange={(e) => setQ(e.target.value)} placeholder="Найти" aria-label="Найти в энциклопедии" />{pages.map((p) => <button key={p.id} className={!find && p.id === page.id ? 'on' : ''} onClick={() => { setQ(''); setId(p.id); }}>{p.title}</button>)}
          {inGame && g && <button className="show" onClick={() => { useStore.getState().apply(E.restartTour, 'click'); useStore.getState().setHelp(true); close(); }}>Показать на экране</button>}</nav>
        <div className="guide-body" key={find ? 'find' : page.id}><h2>{find ? 'Найдено' : page.title}</h2><p className="lead">{find ? (items.length ? `Статей: ${items.length}` : 'Ничего не нашлось. Попробуйте другое слово.') : page.intro}</p>
          {items.map((e, i) => <article key={e.title + i} className={e.mark ? 'own' : ''}><h4>{e.title}{e.mark && <em>{e.mark}</em>}</h4><p>{e.text}</p>{e.chips && <div className="hints">{e.chips.map((c) => <span key={c.text} className={'hint ' + (c.good ? 'good' : 'bad')}>{c.text}</span>)}</div>}</article>)}
          {!find && page.id === 'turn' && <ul className="controls"><li><b>Пробел</b> прожить годы</li><li><b>1–4</b> занятие</li><li><b>H</b> подсказки на экране</li><li><b>Колесо</b> ближе и дальше</li><li><b>T</b> древо</li><li><b>L</b> летопись</li><li><b>Esc</b> меню</li></ul>}
        </div>
      </div>
    </div>
  );
}
