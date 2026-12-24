import { useEffect, useState } from 'react';
import { useStore } from './store';
import { World } from './scene/World';
import { TitleScene } from './scene/Title';
import { Hud, MuteButton } from './ui/Hud';
import { LossCard, QueueModal, StoryCard, TimeWarp, TipCard, TravelCard, PlaceHud, Veil, Outfit, NameCard } from './ui/Modals';
import { About, Chronicle, Ending, FamilyTree, Intro, MainMenu, NewGame, Pause, Settings, Runs, Credits } from './ui/Screens';
import { Passing } from './ui/Passing';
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
  const loading = useStore((s) => s.loading);
  const screen = useStore((s) => s.screen);
  const overlay = useStore((s) => s.overlay);
  const game = useStore((s) => s.game);
  const toast = useStore((s) => s.toast);
  useStore((s) => s.story);
  const passing = useStore((s) => !!s.passing);
  const era = game?.era ?? 0;

  useEffect(() => { if (loading < 1) return; const b = document.getElementById('boot'); b?.classList.add('gone'); const id = setTimeout(() => b?.remove(), 900); return () => clearTimeout(id); }, [loading >= 1]); // eslint-disable-line react-hooks/exhaustive-deps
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
      if (e.key === 'Escape') {
        // Esc always takes one step out to the game itself, never back through a chain of windows
        if (s.story) s.closeStory(); else if (s.losses.length) s.closeLosses(); else if (s.overlay) s.setOverlay(null);
        else if (s.inv || s.shop || s.shelf || s.relic || s.selectedId) s.closeAll();
        else if (!s.spot && s.outcome < 0) s.setOverlay('pause');
        return;
      }
      if (e.code === 'Space' && (s.story || s.losses.length)) { e.preventDefault(); if (s.story) s.closeStory(); else s.closeLosses(); return; }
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
    <div className={'app era-' + era + (passing ? ' is-passing' : '')}>
      {screen === 'game' ? <World interactive={inGame && !ended && !overlay} /> : <TitleScene dim={screen === 'newgame' || !!overlay} />}
      {screen === 'menu' && <MainMenu />}
      {screen === 'newgame' && <NewGame />}
      {inGame && !ended && <Hud />}
      {inGame && !ended && !overlay && !useStore.getState().story && <QueueModal />}
      {inGame && !overlay && <StoryCard />}
      {inGame && !overlay && <LossCard />}
      {inGame && !overlay && <NameCard />}
      {inGame && !overlay && <TipCard />}
      {ended && !overlay && <Ending />}
      {overlay === 'tree' && inGame && <FamilyTree />}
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
      {overlay === 'intro' && <Intro />}
      <TimeWarp />
      {!(inGame && !ended) && <MuteButton floating />}
      {toast && <div className="toast">{toast}</div>}
      <Tooltip />
    </div>
  );
}

