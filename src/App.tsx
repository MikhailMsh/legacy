import { useEffect, useLayoutEffect, useRef, useState } from 'react';
import * as E from './game/engine';
import { BOOT_SAY, HOUSE_SAY } from './game/data/waiting';
import { TALK } from './game/data/chatter';
import { gameReady, loadShare } from './load';
import { OutsideBar } from './ui/OutsideBar';
import { Keys } from './ui/Keys';
import { useSceneReady } from './scene/Ready';
import { useStore } from './store';
import { World } from './scene/World';
import { TitleScene } from './scene/Title';
import { Hud, MuteButton } from './ui/Hud';
import { LossCard, QueueModal, StoryCard, TimeWarp, TipCard, TravelCard, PlaceHud, Veil, Outfit, NameCard } from './ui/Modals';
import { About, Chronicle, Ending, FamilyTree, MainMenu, NewGame, Pause, Settings, Runs, Credits } from './ui/Screens';
import { Passing } from './ui/Passing';
import { Gifts } from './ui/Gifts';
import { audio } from './audio/audio';

// One hint for every [data-tip]. It follows its element: gone or covered — the hint goes too.
function Tooltip() {
  const [tip, setTip] = useState<{ el: HTMLElement; text: string; key: string } | null>(null);
  const box = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let el: HTMLElement | null = null, raf = 0, last = '';
    const hide = () => { el = null; last = ''; cancelAnimationFrame(raf); setTip(null); };
    const tick = () => {
      if (!el || !el.isConnected || !el.matches(':hover') || !el.dataset.tip) return hide();
      const r = el.getBoundingClientRect();
      const key = `${el.dataset.tip}|${r.x | 0},${r.y | 0},${r.width | 0},${r.height | 0}|${window.innerWidth},${window.innerHeight}`;
      if (key !== last) { last = key; setTip({ el, text: el.dataset.tip, key }); }
      raf = requestAnimationFrame(tick);
    };
    const over = (e: MouseEvent) => {
      const next = (e.target as Element).closest?.('[data-tip]') as HTMLElement | null;
      if (!next?.dataset.tip) return hide();
      if (next === el) return;
      cancelAnimationFrame(raf); el = next; last = ''; tick();
    };
    document.addEventListener('mouseover', over);
    document.addEventListener('mousedown', hide);
    document.addEventListener('keydown', hide);
    document.documentElement.addEventListener('mouseleave', hide);
    return () => {
      cancelAnimationFrame(raf);
      document.removeEventListener('mouseover', over); document.removeEventListener('mousedown', hide);
      document.removeEventListener('keydown', hide); document.documentElement.removeEventListener('mouseleave', hide);
    };
  }, []);
  // placed by its real size: above the element, below it when there is no room, always inside the window
  useLayoutEffect(() => {
    const t = box.current; if (!t || !tip) return;
    const r = tip.el.getBoundingClientRect(), w = t.offsetWidth, h = t.offsetHeight, gap = 8;
    const vw = window.innerWidth, vh = window.innerHeight;
    const above = r.top - h - gap, under = r.bottom + gap;
    const top = above >= gap ? above : under + h <= vh - gap ? under : Math.max(gap, vh - h - gap);
    t.style.left = `${Math.round(Math.max(gap, Math.min(vw - w - gap, r.left + r.width / 2 - w / 2)))}px`;
    t.style.top = `${Math.round(top)}px`;
  }, [tip]);
  if (!tip) return null;
  return <div ref={box} className="tooltip" role="tooltip">{tip.text}</div>;
}

import { Guide, HelpMode } from './ui/Help';
export default function App() {
  const loading = useStore((s) => s.loading);
  const screen = useStore((s) => s.screen);
  const overlay = useStore((s) => s.overlay);
  const game = useStore((s) => s.game);
  const toast = useStore((s) => s.toast);
  useStore((s) => s.story);
  const passing = useStore((s) => !!s.passing), outside = useStore((s) => s.outside);
  const era = game?.era ?? 0;

  // The loading picture is also the curtain between the menu and the game: it comes down softly, the scenes change behind it, and it rises when the new one is really there
  const [shown, setShown] = useState(screen), group = (s: string) => (s === 'game' ? 'game' : 'menu'), seen = useSceneReady((s) => s.seen);
  const wait = useRef(0), [shut, setShut] = useState(true);
  useEffect(() => {
    if (screen === shown) return; if (group(screen) === group(shown)) { setShown(screen); return; }
    { const e = useStore.getState().game?.era ?? 0; (window as unknown as { __say?: (l: string[]) => void }).__say?.(group(screen) === 'game' ? HOUSE_SAY[e <= 1 ? 0 : e <= 3 ? 1 : 2] : BOOT_SAY); }
    setShut(true); const b = document.getElementById('boot'), t0 = performance.now(); let id = 0, off = false;
    // a busy machine may be late with the picture, so the scenes change only when it truly covers everything
    const look = () => { if (b && +getComputedStyle(b).opacity < 0.99 && performance.now() - t0 < 4000) { id = requestAnimationFrame(look); return; } id = requestAnimationFrame(() => { void (group(screen) === 'game' ? gameReady(useStore.getState().game?.era ?? 0) : Promise.resolve()).then(() => { if (off) return; wait.current = useSceneReady.getState().seen; setShown(screen); }); }); };
    // the line under the footsteps: the share of the files, and the last hundredths for the scene itself
    const share = (window as unknown as { __share?: (v: number) => void }).__share, toGame = group(screen) === 'game'; let top = 0; const t1 = performance.now();
    const draw = () => { const k = toGame ? loadShare() * 0.96 : 0.96, soft = Math.min(k, (performance.now() - t1) / 700); top = Math.max(top, soft); share?.(top); }; draw(); const bar = setInterval(draw, 80);
    id = requestAnimationFrame(look); return () => { off = true; cancelAnimationFrame(id); clearInterval(bar); };
  }, [screen, shown]);
  // The first menu does not wait for its scene: the loading picture is the same view, so the buttons come over it and the living scene grows through
  const [cover, setCover] = useState(''), [early, setEarly] = useState(false);
  useEffect(() => { if (loading < 1 || early) return; const b = document.getElementById('boot'); if (b) { const c = getComputedStyle(b); setCover(`${c.backgroundImage} ${c.backgroundPosition} / ${c.backgroundSize} no-repeat ${c.backgroundColor}`); } setEarly(true); requestAnimationFrame(() => setShut(false)); }, [loading >= 1]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!cover || seen < 1) return; const id = setTimeout(() => setCover(''), 1100); return () => clearTimeout(id); }, [cover, seen]);
  useEffect(() => { if (loading >= 1 && screen === shown && seen > wait.current) setShut(false); }, [seen, loading >= 1, screen, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (!shut || loading < 1 || screen !== shown) return; const id = setTimeout(() => setShut(false), 32000); return () => clearTimeout(id); }, [shut, loading >= 1, screen, shown]); // eslint-disable-line react-hooks/exhaustive-deps
  const first = useRef(true);
  useEffect(() => { const b = document.getElementById('boot'); if (!b) return; if (!shut) (window as unknown as { __share?: (v: number) => void }).__share?.(1); b.classList.toggle('gone', !shut); if (!shut && first.current) { first.current = false; setTimeout(() => b.classList.add('quiet'), 900); } }, [shut]);
  useEffect(() => { audio.setEra(era); }, [era]);
  // the family talks among itself when nothing presses
  useEffect(() => {
    if (shown !== 'game') return; let id = 0, last = '';
    const talk = () => {
      const s = useStore.getState(), g = s.game; id = window.setTimeout(talk, 13000 + Math.random() * 11000);
      if (!g || g.phase !== 'play' || g.queue.length || s.story || s.overlay || s.passing || s.trip || s.outside || s.chat || s.help || g.visit || document.hidden) return;
      const who = E.living(g).filter((c) => E.ageOf(g, c) >= 4); if (!who.length) return; const c = who[Math.floor(Math.random() * who.length)], other = who.filter((x) => x.id !== c.id);
      const all = TALK[g.era].filter((x) => x !== last && (other.length || !x.includes('{x}'))); last = all[Math.floor(Math.random() * all.length)]; const key = Date.now();
      useStore.setState({ chat: { id: c.id, text: last.replace('{x}', other[Math.floor(Math.random() * other.length)]?.name ?? ''), key } }); setTimeout(() => { if (useStore.getState().chat?.key === key) useStore.setState({ chat: null }); }, 4600);
    };
    id = window.setTimeout(talk, 9000); return () => clearTimeout(id);
  }, [shown]);
  useEffect(() => {
    const st = useStore.getState().settings; audio.setVolumes(st.music, st.sfx); audio.setMuted(st.muted);
    const unlock = () => audio.init();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  const help = useStore((s) => s.help);

  const inGame = shown === 'game' && !!game;
  const ended = inGame && game!.phase === 'ending';
  return (
    <div className={'app era-' + era + (passing ? ' is-passing' : '')}>
      {shown === 'game' ? <World interactive={inGame && !ended && !overlay} /> : <TitleScene dim={shown === 'newgame' || !!overlay} />}
      {cover && shown !== 'game' && <div className={'title-cover' + (seen > 0 ? ' gone' : '')} style={{ background: cover }} />}
      {shown === 'menu' && <MainMenu />}
      {shown === 'newgame' && <NewGame />}
      {inGame && !ended && !outside && <Hud />}
      {inGame && !ended && <OutsideBar />}
      {inGame && !ended && !overlay && !outside && !useStore.getState().story && <QueueModal />}
      {inGame && !overlay && !outside && <StoryCard />}
      {inGame && !overlay && !outside && <LossCard />}
      {inGame && !overlay && !outside && <NameCard />}
      {inGame && !overlay && !outside && <TipCard />}
      {ended && !overlay && <Ending />}
      {overlay === 'tree' && inGame && <FamilyTree />}
      {overlay === 'gifts' && inGame && <Gifts />}
      {overlay === 'chronicle' && inGame && <Chronicle />}
      {overlay === 'pause' && <Pause />}
      {overlay === 'settings' && <Settings />}
      {overlay === 'about' && <About />}
      {overlay === 'runs' && <Runs />}
      {overlay === 'credits' && <Credits />}
      {overlay === 'outfit' && inGame && <Outfit />}
      <TravelCard />
      {inGame && <PlaceHud />}
      {inGame && <Passing />}
      <Veil />
      {overlay === 'howto' && <Guide />}
      {inGame && !ended && help && !overlay && !passing && <HelpMode />}
      <TimeWarp />
      {!(inGame && !ended) && <MuteButton floating />}
      {toast && <div className="toast">{toast}</div>}
      <Tooltip />
      <Keys />
    </div>
  );
}

