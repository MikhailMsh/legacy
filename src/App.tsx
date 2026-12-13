import { useEffect, useState } from 'react';
import { useStore } from './store';
import { World } from './scene/World';
import { Hud } from './ui/Hud';
import { QueueModal, StoryCard, TimeWarp } from './ui/Modals';
import { About, Chronicle, Ending, FamilyTree, Intro, MainMenu, NewGame, Pause, Settings } from './ui/Screens';
import { FOCUS_ORDER } from './game/data/core';
import { audio } from './audio/audio';

function Tooltip() {
  const [tip, setTip] = useState<{ text: string; x: number; y: number } | null>(null);
  useEffect(() => {
    const over = (e: MouseEvent) => {
      const el = (e.target as HTMLElement).closest?.('[data-tip]') as HTMLElement | null;
      if (!el) { setTip(null); return; }
      const r = el.getBoundingClientRect();
      setTip({ text: el.dataset.tip!, x: r.left + r.width / 2, y: r.top });
    };
    const out = () => setTip(null);
    document.addEventListener('mouseover', over);
    document.addEventListener('mousedown', out);
    return () => { document.removeEventListener('mouseover', over); document.removeEventListener('mousedown', out); };
  }, []);
  if (!tip) return null;
  const below = tip.y < 120;
  return <div className={'tooltip' + (below ? ' below' : '')} style={{ left: Math.min(Math.max(tip.x, 140), window.innerWidth - 140), top: below ? tip.y + 52 : tip.y - 10 }}>{tip.text}</div>;
}

export default function App() {
  const screen = useStore((s) => s.screen);
  const overlay = useStore((s) => s.overlay);
  const game = useStore((s) => s.game);
  const toast = useStore((s) => s.toast);
  useStore((s) => s.story);
  const era = game?.era ?? 0;

  useEffect(() => { audio.setEra(era); }, [era]);
  useEffect(() => {
    const st = useStore.getState().settings; audio.setVolumes(st.music, st.sfx); audio.setMuted(st.muted);
    const unlock = () => audio.init();
    window.addEventListener('pointerdown', unlock, { once: true });
    return () => window.removeEventListener('pointerdown', unlock);
  }, []);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      const s = useStore.getState();
      if ((e.target as HTMLElement)?.tagName === 'INPUT') return;
      if (s.screen !== 'game' || !s.game) return;
      if (e.key === 'Escape') { s.setOverlay(s.overlay ? null : 'pause'); if (!s.overlay) s.select(null); return; }
      if (s.overlay || s.game.phase !== 'play') return;
      if (e.code === 'Space') { e.preventDefault(); s.advance(); }
      else if (e.key === 't' || e.key === 'T' || e.key === 'е' || e.key === 'Е') s.setOverlay('tree');
      else if (e.key === 'l' || e.key === 'L' || e.key === 'д' || e.key === 'Д') s.setOverlay('chronicle');
      else if (['1', '2', '3', '4'].includes(e.key) && !s.game.queue.length) s.setFocus(FOCUS_ORDER[+e.key - 1]);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  const inGame = screen === 'game' && !!game;
  const ended = inGame && game!.phase === 'ending';
  return (
    <div className={'app era-' + era}>
      <World interactive={inGame && !ended && !overlay} />
      {screen === 'menu' && <MainMenu />}
      {screen === 'newgame' && <NewGame />}
      {inGame && !ended && <Hud />}
      {inGame && !ended && !overlay && !useStore.getState().story && <QueueModal />}
      {inGame && !overlay && <StoryCard />}
      {ended && !overlay && <Ending />}
      {overlay === 'tree' && inGame && <FamilyTree />}
      {overlay === 'chronicle' && inGame && <Chronicle />}
      {overlay === 'pause' && <Pause />}
      {overlay === 'settings' && <Settings />}
      {overlay === 'about' && <About />}
      {overlay === 'intro' && <Intro />}
      <TimeWarp />
      <MuteButton />
      {toast && <div className="toast">{toast}</div>}
      <Tooltip />
    </div>
  );
}

function MuteButton() {
  const muted = useStore((s) => s.settings.muted);
  const update = useStore((s) => s.updateSettings);
  return (
    <button className="icon-btn mute-btn" onClick={() => { audio.init(); update({ muted: !muted }); }} data-tip={muted ? 'Включить звук' : 'Выключить звук'} aria-label={muted ? 'Включить звук' : 'Выключить звук'}>
      <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden>
        <path d="M4 9v6h4l5 4V5L8 9z" />
        {muted ? <path d="M16 9l5 6M21 9l-5 6" /> : <path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a7.5 7.5 0 0 1 0 11" />}
      </svg>
    </button>
  );
}
