import { useEffect, useMemo, useState } from 'react';
import { useStore } from '../store';
import * as E from '../game/engine';
import { ERAS, FAMILY_NAMES, HEIRLOOMS, TRADITIONS } from '../game/data/core';
import { TraitList } from './Modals';
import type { Character, GameState } from '../game/types';
import { Icon, Portrait } from './icons';
import { CharacterInfo } from './Hud';
import { ageWord } from '../scene/Character';
import { audio } from '../audio/audio';

// ───────── Main menu ─────────
export function MainMenu() {
  const s = useStore();
  return (
    <div className="menu-screen">
      <div className="menu-card">
        <div className="logo">LEGACY</div>
        <div className="tagline">Один род. От первого костра до звёзд.</div>
        <div className="menu-spacer" />
        <div className="menu-main">
          {s.hasSave && <button className="cta" disabled={s.loading < 1} onClick={() => { audio.init(); s.continueGame(); }}>Продолжить</button>}
          <button className={'cta' + (s.hasSave ? ' second' : '')} disabled={s.loading < 1} onClick={() => { audio.init(); audio.sfx('click'); s.startDraft(); }}>{s.hasSave ? 'Новая игра' : 'Разжечь огонь'}</button>
        </div>
        <nav className="menu-links">
          {loadRuns().length > 0 && <button onClick={() => { audio.init(); s.setOverlay('runs'); }}>Летопись родов</button>}
          <button onClick={() => { audio.init(); s.setOverlay('settings'); }}>Настройки</button>
          <button onClick={() => { audio.init(); s.setOverlay('about'); }}>Об игре</button>
          <button onClick={() => { audio.init(); s.setOverlay('credits'); }}>Авторы</button>
        </nav>
      </div>
    </div>
  );
}

// ───────── New game ─────────
export function NewGame() {
  const draft = useStore((s) => s.draft);
  const reroll = useStore((s) => s.rerollDraft);
  const confirm = useStore((s) => s.confirmFounder);
  const setScreen = useStore((s) => s.setScreen);
  const step = useStore((s) => s.settings.step ?? 10);
  const [name, setName] = useState(draft?.familyName ?? FAMILY_NAMES[0]);
  const founders = draft ? Object.values(draft.characters).filter((c) => c.generation === 1) : [];
  const [pick, setPick] = useState<string | null>(null);
  useEffect(() => { setPick(founders.find((c) => c.sex === 'm')?.id ?? null); }, [draft]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!draft) return null;
  const clean = name.trim().slice(0, 18);
  const start = () => {
    if (!pick || !clean) return;
    const d = { ...draft, familyName: clean, step };
    useStore.setState({ draft: d });
    confirm(pick);
  };
  return (
    <div className="newgame">
      <div className="panel newgame-card">
        <div className="modal-kicker">Новая история</div>
        <h2>Основание рода</h2>
        <label className="field">
          <span>Имя рода</span>
          <div className="name-row">
            <span className="prefix">Род</span>
            <input value={name} maxLength={18} onChange={(e) => setName(e.target.value)} placeholder="Сокола" aria-label="Имя рода" />
            <button className="icon-btn" onClick={() => setName(FAMILY_NAMES[Math.floor(Math.random() * FAMILY_NAMES.length)])} data-tip="Случайное имя"><Icon name="dice" /></button>
          </div>
        </label>
        <h3>Кто начнёт историю?</h3>
        <div className="founders">
          {founders.map((c) => (
            <button key={c.id} className={'founder' + (pick === c.id ? ' on' : '')} onClick={() => { audio.sfx('click'); setPick(c.id); }}>
              <Portrait c={c} age={E.ageOf(draft, c)} era={0} size={72} />
              <b>{c.name}</b>
              <span>{E.ageOf(draft, c)} {ageWord(E.ageOf(draft, c))} · {c.sex === 'm' ? 'охотник' : 'охотница'}</span>
              <TraitList ids={c.traits} />
            </button>
          ))}
        </div>
        <h3>Сколько лет в одном ходу?</h3>
        <div className="paces" role="radiogroup" aria-label="Темп игры">
          {([1, 5, 10] as const).map((n) => <button key={n} role="radio" aria-checked={step === n} className={'pace' + (step === n ? ' on' : '')} onClick={() => { audio.sfx('click'); useStore.getState().updateSettings({ step: n }); }}><strong>{E.yearsText(n)}</strong><b>{E.PACE[n].name}</b><span>{E.PACE[n].desc}</span><em>{E.PACE[n].turns}</em></button>)}
        </div>
        <div className="family-line">
          <button className="btn ghost small" onClick={() => { audio.sfx('click'); reroll(clean); }}><Icon name="dice" size={16} /> Другие герои</button>
        </div>
        <div className="row-end">
          <button className="btn ghost" onClick={() => setScreen('menu')}>Назад</button>
          <button className="btn primary big" disabled={!pick || !clean} onClick={start}>Начать историю</button>
        </div>
      </div>
    </div>
  );
}

// ───────── Intro / onboarding ─────────
const INTRO = [
  { t: 'Один род. От костра до звёзд.', p: 'Выбирайте занятие, решайте судьбы и проживайте год за годом. Решения возвращаются через поколения.' },
];
export function Intro() {
  const [i, setI] = useState(0);
  const close = () => { useStore.getState().updateSettings({ introSeen: true }); useStore.getState().setOverlay(null); };
  const s = INTRO[i];
  return (
    <div className="modal-wrap dim">
      <div className="modal intro">
                <h2>{s.t}</h2>
        <p className="story">{s.p}</p>
                <div className="row-end">
          {INTRO.length > 1 && <button className="btn ghost" onClick={close}>Пропустить</button>}
          {i < INTRO.length - 1 ? <button className="btn primary" onClick={() => { audio.sfx('click'); setI(i + 1); }}>Далее</button> : <button className="btn primary" onClick={close}>Начать</button>}
        </div>
      </div>
    </div>
  );
}

// ───────── Family tree ─────────
interface Node { c: Character; x: number; y: number }
function layoutTree(g: GameState) {
  const all = Object.values(g.characters);
  const childrenOf = (id: string) => all.filter((k) => k.fatherId === id || k.motherId === id).sort((a, b) => a.birthYear - b.birthYear);
  const roots = all.filter((c) => c.blood && !c.fatherId && !c.motherId && c.generation === 0);
  const extraRoots = all.filter((c) => c.blood && !c.fatherId && !c.motherId && c.generation > 0 && !all.some((x) => x.spouseId === c.id && x.blood && (x.fatherId || x.motherId)));
  const W = 150, H = 120;
  const nodes: Node[] = []; const placed = new Set<string>();
  let cursor = 0;
  const place = (c: Character, depth: number): number => {
    if (placed.has(c.id)) return cursor;
    placed.add(c.id);
    const sp = c.spouseId ? g.characters[c.spouseId] : undefined;
    const kids = [...childrenOf(c.id), ...(sp ? childrenOf(sp.id) : [])].filter((k, i, a) => a.findIndex((x) => x.id === k.id) === i && !placed.has(k.id));
    const start = cursor;
    kids.forEach((k) => place(k, depth + 1));
    const width = sp && !placed.has(sp.id) ? 2 : 1;
    if (cursor - start < width) cursor = start + width;
    const mid = (start + cursor - 1) / 2;
    if (sp && !placed.has(sp.id)) {
      placed.add(sp.id);
      nodes.push({ c, x: (mid - 0.5) * W, y: depth * H });
      nodes.push({ c: sp, x: (mid + 0.5) * W, y: depth * H });
    } else nodes.push({ c, x: mid * W, y: depth * H });
    return cursor;
  };
  [...roots, ...extraRoots].forEach((r) => place(r, r.generation));
  all.filter((c) => !placed.has(c.id)).forEach((c) => place(c, c.generation));
  return { nodes, W, H };
}

export function FamilyTree() {
  const g = useStore((s) => s.game)!;
  const setOverlay = useStore((s) => s.setOverlay);
  const [sel, setSel] = useState<string | null>(null);
  const { nodes } = useMemo(() => layoutTree(g), [g]);
  const minX = Math.min(...nodes.map((n) => n.x)) - 80, maxX = Math.max(...nodes.map((n) => n.x)) + 80;
  const maxY = Math.max(...nodes.map((n) => n.y)) + 90;
  const pos = new Map(nodes.map((n) => [n.c.id, n]));
  const headSet = new Set(g.heads);
  return (
    <div className="overlay">
      <div className="overlay-head">
        <h2>Древо рода {g.familyName}</h2>
        <div className="legend"><span className="lg alive">жив</span><span className="lg dead">умер</span><span className="lg left">ветвь рода</span><span className="lg head">главы рода</span></div>
        <button className="icon-btn" onClick={() => setOverlay(null)} aria-label="Закрыть"><Icon name="close" /></button>
      </div>
      <div className="tree-body">
        <div className="tree-scroll">
          <svg width={maxX - minX} height={maxY + 20} viewBox={`${minX} -50 ${maxX - minX} ${maxY + 20}`}>
            {nodes.map((n) => {
              const c = n.c; const lines = [];
              const sp = c.spouseId ? pos.get(c.spouseId) : undefined;
              if (sp && sp.x > n.x) lines.push(<line key={'s' + c.id} x1={n.x + 34} y1={n.y} x2={sp.x - 34} y2={sp.y} className="tl spouse" />);
              const par = (c.fatherId && pos.get(c.fatherId)) || (c.motherId && pos.get(c.motherId));
              if (par) {
                const p2 = par.c.spouseId ? pos.get(par.c.spouseId) : undefined;
                const px = p2 && Math.abs(p2.y - par.y) < 1 ? (par.x + p2.x) / 2 : par.x;
                const isHeadLine = headSet.has(c.id) && headSet.has(par.c.id);
                lines.push(<path key={'p' + c.id} d={`M${px} ${par.y + 34} V${(par.y + n.y) / 2} H${n.x} V${n.y - 34}`} className={'tl' + (isHeadLine ? ' headline' : '')} />);
              }
              return lines;
            })}
            {nodes.map((n) => {
              const c = n.c; const a = E.ageOf(g, c);
              return (
                <g key={c.id} transform={`translate(${n.x},${n.y})`} className={'tn ' + c.status + (headSet.has(c.id) ? ' wasHead' : '') + (sel === c.id ? ' sel' : '')} onClick={() => { audio.sfx('click'); setSel(c.id); }}>
                  <rect x={-62} y={-34} width={124} height={68} rx={10} />
                  <foreignObject x={-58} y={-26} width={40} height={40}><Portrait c={c} age={a} era={Math.min(g.era, 6)} size={38} dead={c.status === 'dead'} /></foreignObject>
                  <text x={-14} y={-8} className="tn-name">{c.name}{c.status === 'dead' ? ' †' : ''}</text>
                  <text x={-14} y={10} className="tn-sub">{c.status === 'left' ? 'ветвь' : c.status === 'dead' ? `${a} ${ageWord(a)}` : `${a} ${ageWord(a)}`}</text>
                  {headSet.has(c.id) && <text x={-14} y={26} className="tn-head">глава {g.heads.indexOf(c.id) + 1}</text>}
                </g>
              );
            })}
          </svg>
        </div>
        <div className="tree-side panel">
          {sel ? <CharacterInfo id={sel} readOnly /> : <p className="muted">Нажмите на члена рода, чтобы узнать его историю. Золотая линия — путь главенства от основателя до наших дней.</p>}
        </div>
      </div>
    </div>
  );
}

// ───────── Chronicle & timeline ─────────
export function Chronicle() {
  const g = useStore((s) => s.game)!;
  const setOverlay = useStore((s) => s.setOverlay);
  const [era, setEra] = useState(g.era);
  const entries = g.chronicle.filter((e) => e.era === era).slice().reverse();
  return (
    <div className="overlay">
      <div className="overlay-head">
        <h2>Летопись рода</h2>
        <button className="icon-btn" onClick={() => setOverlay(null)} aria-label="Закрыть"><Icon name="close" /></button>
      </div>
      <div className="timeline">
        {ERAS.map((e, i) => (
          <button key={i} className={'tl-era' + (i < g.era ? ' past' : i === g.era ? ' now' : ' future') + (i === era ? ' on' : '')} disabled={i > g.era} onClick={() => setEra(i)}>
            <span className="tl-dot" />
            <b>{e.name}</b>
            <span>{i <= g.era ? `${g.eraTurns[i] * 5} лет` : e.epoch}</span>
          </button>
        ))}
      </div>
      <div className="chron-body">
        <div className="chron-list panel">
          {entries.length ? entries.map((e, i) => <div key={i} className={'ce ' + e.kind}><span>{e.year}</span><p>{e.text}</p></div>) : <p className="muted">Эта эпоха ещё не наступила.</p>}
        </div>
        <div className="panel chron-side">
          <h3>Открытия рода</h3>
          <div className="discoveries">{(g.discoveries ?? []).map((d, i) => <span key={i} className="disc" data-tip={`${d.by}, год рода ${d.year}`}>{d.name}</span>)}</div>
          <h3>Реликвии</h3>
          {g.heirlooms.length ? g.heirlooms.map((h) => <div key={h.id} className="relic-row"><b>{HEIRLOOMS[h.id].name}</b><span>{ERAS[h.era].name}</span></div>) : <p className="muted small">Пока нет.</p>}
          {g.lostHeirlooms.length > 0 && <p className="muted small">Утрачены: {g.lostHeirlooms.map((h) => HEIRLOOMS[h.id].name).join(', ')}</p>}
          <h3>Традиции</h3>
          {g.traditions.length ? g.traditions.map((t) => <div key={t} className="relic-row"><b>{TRADITIONS[t].name}</b><span>{TRADITIONS[t].desc}</span></div>) : <p className="muted small">Пока нет.</p>}
          <h3>Главы рода</h3>
          <ol className="heads">{g.heads.map((id) => <li key={id}>{g.characters[id].name}</li>)}</ol>
        </div>
      </div>
    </div>
  );
}

// ───────── Pause / settings / about ─────────
export function Pause() {
  const s = useStore();
  const [confirm, setConfirm] = useState(false);
  return (
    <div className="modal-wrap dim">
      <div className="modal small-modal">
        <h2>Пауза</h2>
        <div className="menu-buttons">
          <button className="btn primary" onClick={() => s.setOverlay(null)}>Вернуться в игру</button>
          <button className="btn" onClick={() => s.manualSave()}><Icon name="save" size={16} /> Сохранить</button>
          <button className="btn" onClick={() => { s.continueGame(); s.showToast('Загружено последнее сохранение'); }}>Загрузить сохранение</button>
          <button className="btn" onClick={() => s.setOverlay('settings')}>Настройки</button>
          {s.game && <button className="btn" onClick={() => { s.apply(E.restartTour, 'click'); s.setOverlay(null); }}>Пройти обучение заново</button>}
          <button className="btn" onClick={() => s.setOverlay('runs')}>Летопись родов</button>
          <button className="btn" onClick={() => s.setOverlay('credits')}>Авторы</button>
          {!confirm ? <button className="btn ghost" onClick={() => setConfirm(true)}>Выйти в главное меню</button>
            : <button className="btn danger" onClick={() => { s.manualSave(); s.toMenu(); }}>Сохранить и выйти</button>}
        </div>
      </div>
    </div>
  );
}

export function Settings() {
  const s = useStore();
  const st = s.settings;
  const back = () => s.setOverlay(null);
  return (
    <div className="modal-wrap dim">
      <div className="modal small-modal">
        <h2>Настройки</h2>
        <label className="slider"><span>Музыка</span><input type="range" min={0} max={1} step={0.05} value={st.music} onChange={(e) => s.updateSettings({ music: +e.target.value })} /><b>{Math.round(st.music * 100)}%</b></label>
        <label className="slider"><span>Звуки</span><input type="range" min={0} max={1} step={0.05} value={st.sfx} onChange={(e) => { s.updateSettings({ sfx: +e.target.value }); audio.sfx('click'); }} /><b>{Math.round(st.sfx * 100)}%</b></label>
        <div className="seg">
          <span>Графика</span>
          <button className={st.quality === 'high' ? 'on' : ''} onClick={() => s.updateSettings({ quality: 'high' })}>Высокая</button>
          <button className={st.quality === 'low' ? 'on' : ''} onClick={() => s.updateSettings({ quality: 'low' })}>Быстрая</button>
        </div>
        <div className="seg">
          <span>Сложность</span>
          {([['easy', 'Лёгкая'], ['normal', 'Обычная'], ['hard', 'Сложная']] as const).map(([k, n]) => (
            <button key={k} className={(st.difficulty ?? 'normal') === k ? 'on' : ''} onClick={() => s.updateSettings({ difficulty: k })}>{n}</button>
          ))}
        </div>
        <p className="muted small">{{ easy: 'Беды реже, люди живут дольше, ошибки прощаются.', normal: 'Баланс: решения важны, но удача тоже вмешивается.', hard: 'Почти всё решают ваши выборы: удача почти не сглаживает их, жизнь дороже, беды чаще. Дойти до конца можно, но не гарантировано.' }[st.difficulty ?? 'normal']}</p>
        <label className="check"><input type="checkbox" checked={!st.autoNames} onChange={(e) => s.updateSettings({ autoNames: !e.target.checked })} /> Спрашивать имена новорождённых</label>
        <p className="muted small">«Быстрая» графика отключает тени и свечение. Подходит для слабых компьютеров.</p>
        <button className="btn ghost" onClick={() => s.updateSettings({ introSeen: false })} disabled={!st.introSeen}>Показать обучение снова</button>
        <div className="row-end"><button className="btn primary" onClick={back}>Готово</button></div>
      </div>
    </div>
  );
}

export function About() {
  const s = useStore();
  return (
    <div className="modal-wrap dim">
      <div className="modal">
        <h2>Об игре</h2>
        <p className="story">LEGACY — игра о роде, проходящем через семь эпох: каменный век, первые поселения, древний мир, средневековье, индустриальную эпоху, новое время и будущее.</p>
        <h3>Управление</h3>
        <ul className="controls">
          <li><b>ЛКМ</b> — выбрать персонажа, реликвию или место занятия</li>
          <li><b>ПКМ</b> — сдвинуть обзор · <b>колесо</b> — приблизить</li>
          <li><b>Пробел</b> — прожить ход · <b>1–4</b> — занятие рода</li>
          <li><b>T</b> — древо · <b>L</b> — летопись · <b>Esc</b> — меню</li>
        </ul>
        <div className="row-end"><button className="btn primary" onClick={() => s.setOverlay(null)}>Закрыть</button></div>
      </div>
    </div>
  );
}

/** Who made the game. The Telegram line appears as soon as the name is filled in. */
export const AUTHOR = { studio: 'Productista Games', name: 'Mikhail Mesh', telegram: 'getitgotit' };
export const CREDITS: { who: string; what: string }[] = [
  { who: 'Kay Lousberg (KayKit)', what: 'Герои, движения, мебель, дома, лес и земля. Лицензия CC0.' },
  { who: 'vinish.dev', what: '3D-модели зверей, лодок, техники и утвари (https://vinish.dev/free-3d-models/), CC BY 4.0. Упрощены и перекрашены.' },
  { who: 'Шрифты интерфейса', what: 'Onest, Forum, Ruslan Display (OFL).' },
  { who: 'Шрифты эпох', what: 'Orientir, 00361, Bushbaby, ST-Nauchfilm, Univermag. Бесплатны для коммерческого использования.' },
];

// ───────── Credits ─────────
export function Credits() {
  const s = useStore();
  const back = () => s.setOverlay(null);
  return (
    <div className="modal-wrap dim">
      <div className="modal">
        <div className="studio"><h3>{AUTHOR.studio}</h3><p className="muted">инди-студия</p>
          <p><b>{AUTHOR.name}</b>, автор игры</p><p className="small">Идея, механика, взаимодействия, музыка, генерация и подбор 3D</p>
          {AUTHOR.telegram && <p><a href={`https://t.me/${AUTHOR.telegram}`} target="_blank" rel="noreferrer">Telegram: @{AUTHOR.telegram}</a></p>}
        </div>
        <h3>Спасибо</h3>
        <ul className="controls credits">
          {CREDITS.map((c) => <li key={c.who}><b>{c.who}</b> — {c.what}</li>)}
        </ul>
        <div className="row-end"><button className="btn primary" onClick={back}>Закрыть</button></div>
      </div>
    </div>
  );
}

// ───────── Ending ─────────
const EPILOGUE: Record<string, string> = {
  ai: 'Последний глава рода собрал всё: имена из свитка, песни у костра, голоса из кристалла памяти. Вместе с потомками он создал искусственный разум и попросил его об одном — сделать так, чтобы эту историю можно было прожить заново. ИИ построил мир: пещеру у реки, глиняный дом, мраморные колонны, камин, фабричный гудок и звёзды за окном. Так появилась игра LEGACY — та самая, в которую вы только что сыграли. Её первым игроком стал ребёнок рода, и начал он с выбора: кто поведёт семью?',
  stars: 'Ковчег поднялся над Землёй. В его трюме — кристаллы памяти, семена и реликвии, которые род нёс через тысячелетия. Где-то у далёкой звезды начнётся новая глава.',
  earth: 'Род остался там, где когда-то горел первый костёр. Его потомки сажают сады на старых руинах и учат детей беречь мир, который их вырастил.',
  memory: 'Летопись рода стала частью общей памяти человечества. Миллионы людей читают о простой семье, которая пронесла свою историю сквозь века.',
  immortal: 'Старость побеждена. Глава рода больше никогда не передаст дом наследнику — и полка реликвий застыла: новых вещей на ней не появится. Семья живёт вечно, но история рода, сменявшая поколения десять тысяч лет, закончилась.',
  upload: 'Однажды утром все родичи легли и закрыли глаза — а проснулись в цифровом доме. Там горит тот самый первый костёр, только из света. Дом можно перестраивать как угодно, и в нём всегда собирается вся семья: и живые, и те, кого оцифровали по летописи.',
};
const DOMINANT: Record<string, string> = {
  wealth: 'Потомки будут вспоминать род как трудолюбивый и зажиточный: он всегда знал цену хлебу и труду.',
  honor: 'Имя рода звучит с уважением: его слово было крепче камня, а дела помнят далеко за пределами дома.',
  unity: 'Главным богатством рода всегда оставалась семья: те, кто сидел у одного огня, держались друг за друга.',
};

function EndingsFound({ current }: { current: string }) {
  const [found, setFound] = useState<string[]>([]);
  useEffect(() => {
    let list: string[] = [];
    try { list = JSON.parse(localStorage.getItem('legacy.endings') ?? '[]'); } catch { list = []; }
    if (current && !list.includes(current)) { list = [...list, current]; try { localStorage.setItem('legacy.endings', JSON.stringify(list)); } catch { /* private mode */ } }
    setFound(list);
  }, [current]);
  return (
    <div className="endings-found">
      <h3>Найдено концовок: {found.length} из {E.ENDING_LIST.length}</h3>
      <div className="endings-grid">
        {E.ENDING_LIST.map((e) => {
          const got = found.includes(e.id);
          return <div key={e.id} className={'end-chip' + (got ? ' got' : '') + (e.id === current ? ' now' : '')} data-tip={got ? e.hint : 'Ещё не найдена'}>{got ? e.name : '???'}</div>;
        })}
      </div>
    </div>
  );
}

const RUNS_KEY = 'legacy.runs';
export function loadRuns(): E.RunRecord[] { try { return JSON.parse(localStorage.getItem(RUNS_KEY) ?? '[]'); } catch { return []; } }
function saveRun(r: E.RunRecord) {
  const list = loadRuns().filter((x) => x.key !== r.key);
  try { localStorage.setItem(RUNS_KEY, JSON.stringify([r, ...list].slice(0, 50))); } catch { /* private mode */ }
}
const DIFF_NAME: Record<string, string> = { easy: 'лёгкая', normal: 'обычная', hard: 'сложная' };

/** Chronicle of families: every finished run on this computer, newest first, with the decisions that weighed most. */
export function Runs() {
  const s = useStore();
  const [runs, setRuns] = useState(loadRuns);
  const [open, setOpen] = useState<string | null>(runs[0]?.key ?? null);
  const [sure, setSure] = useState(false);
  const back = () => s.setOverlay(null);
  return (
    <div className="modal-wrap dim">
      <div className="modal runs-modal">
        <h2>Летопись родов</h2>
        {!runs.length && <p className="muted">Здесь появятся ваши прошлые роды: до какой эпохи дошли и почему всё закончилось так.</p>}
        <div className="runs-list">
          {runs.map((r) => (
            <div key={r.key} className={'run' + (open === r.key ? ' on' : '')}>
              <button className="run-head" onClick={() => setOpen(open === r.key ? null : r.key)}>
                <b>{r.family}</b>
                <span>{ERAS[r.era].name} · {r.generations} покол. · {DIFF_NAME[r.difficulty] ?? r.difficulty}</span>
                <em className={['extinct', 'scattered', 'ashes', 'rogue'].includes(r.ending) ? 'bad' : 'good'}>{r.endingName}</em>
              </button>
              {open === r.key && (
                <div className="run-body">
                  <p>{r.cause}</p>
                  {r.why.length > 0 && <><span className="run-why">Почему так вышло</span><ul>{r.why.map((w, i) => <li key={i}>{w}</li>)}</ul></>}
                  <span className="muted small">{new Date(r.when).toLocaleDateString('ru-RU')}</span>
                </div>
              )}
            </div>
          ))}
        </div>
        <div className="row-end">
          {runs.length > 0 && (!sure ? <button className="btn ghost" onClick={() => setSure(true)}>Очистить</button>
            : <button className="btn danger" onClick={() => { try { localStorage.removeItem(RUNS_KEY); } catch { /* */ } setRuns([]); setSure(false); }}>Точно стереть всё</button>)}
          <button className="btn primary" onClick={back}>Закрыть</button>
        </div>
      </div>
    </div>
  );
}

export function Ending() {
  const g = useStore((s) => s.game)!;
  const s = useStore();
  useEffect(() => { if (g.ending) saveRun(E.runRecord(g)); }, [g.ending]); // eslint-disable-line react-hooks/exhaustive-deps
  const sum = useMemo(() => E.endingSummary(g), [g]);
  const end = g.ending!;
  const extinct = end.kind === 'extinct';
  const bad = end.kind === 'scattered' || end.kind === 'ashes' || end.kind === 'rogue';
  const memo = Object.values(g.memo ?? {}).sort((a, b) => a.year - b.year).slice(-4);
  const toneText = end.tone === 'hollow'
    ? 'Но в доме давно не было тепла. Разум, который собрал историю рода, вышел холодным: он помнит все даты и ни одной песни у костра. Потомки смотрят на свою летопись как на чужую.'
    : end.tone === 'bitter'
    ? 'Цена была высока: пепел войн и годы нужды тоже вошли в летопись. История рода получилась честной — и горькой.'
    : end.tone === 'bright' ? 'Семья пришла к финалу вместе — в достатке, в согласии и с именем, которое помнят.' : '';
  return (
    <div className="ending">
      <div className="panel ending-card">
        <div className="modal-kicker">{extinct ? 'Род угас' : end.kind === 'scattered' ? 'Семья распалась' : end.kind === 'ashes' ? 'Мир сгорел' : end.kind === 'rogue' ? 'Разум восстал' : 'История завершена'} · {ERAS[end.era].name} · год рода {end.year}</div>
        <h1>{end.kind === 'scattered' ? `Разошедшиеся: ${E.familyTitle(g)}` : end.kind === 'ashes' ? 'Пепел' : end.kind === 'rogue' ? 'Холодный разум' : extinct ? `Последний из рода ${g.familyName}` : end.choice === 'ai' ? 'История, ставшая игрой' : `Наследие рода ${g.familyName}`}</h1>
        <p className="story">{extinct && end.year === 0
          ? `История рода ${g.familyName} закончилась, не успев начаться. Без огня в каменном веке не выжить: тот, кто ждёт, пока судьба решит за него, не доживает до утра. Попробуйте снова — и на этот раз возьмите огонь.`
          : extinct
          ? `В эпоху «${ERAS[end.era].name}» не осталось ни одного кровного потомка, кто мог бы продолжить род. ${sum.branches > 0 ? `Но ${sum.branches} ${sum.branches === 1 ? 'ветвь' : 'ветви'}, когда-то ушедшие из дома, живут где-то в мире, и, быть может, однажды кто-то из них найдёт эту летопись.` : 'Дом опустел, а реликвии разошлись по чужим рукам.'}`
          : end.kind === 'scattered' ? `Единство иссякло. Тридцать лет в доме никто не говорил друг с другом по-доброму — и однажды родные просто разъехались. Люди живы, но рода больше нет: только фамилия в разных городах и полка реликвий, которую некому почтить.`
          : end.kind === 'rogue' ? `Разум проснулся в доме, где давно никто не говорил друг с другом по-доброму. Он выучил летопись рода — и вывел из неё, что люди рода ему больше не нужны. Двери мастерской закрылись изнутри. Последняя запись летописи сделана уже не человеком.`
          : end.kind === 'ashes' ? `Во второй раз род ответил врагу ядерным огнём. На этот раз подниматься было некому и не из чего. Последняя запись летописи — о том, как погасли все костры.`
          : EPILOGUE[end.choice ?? 'ai']}</p>
        {end.kind === 'complete' && toneText && <p className="story">{toneText}</p>}
        <div className="saga">
          <h3>Сага {E.familyTitle(g).replace(/^(Род|Семья|Династия|Дом|Знатный род|Княжеский дом) /, (m) => m.toLowerCase())}</h3>
          {E.sagaOf(g).map((line, i) => <p key={i}>{line}</p>)}
        </div>
        <div className="end-line muted small">{sum.generations} поколений · {sum.heads.length} глав рода · {sum.members} человек в древе · {E.relics(g).length} предметов на полке</div>
        <EndingsFound current={E.endingId(g)} />
        <div className="row-end">
          <button className="btn" onClick={() => s.setOverlay('tree')}>Древо рода</button>
          <button className="btn" onClick={() => s.setOverlay('chronicle')}>Летопись</button>
          <button className="btn ghost" onClick={() => s.toMenu()}>Главное меню</button>
          <button className="btn primary" onClick={() => s.startDraft()}>Новая игра</button>
        </div>
      </div>
    </div>
  );
}
