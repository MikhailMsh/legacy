// A quiet little house in the corner opens the view from the street; there, one plate names the house and lets the player back in.
import { ERAS } from '../game/data/core';
import { HOMES } from '../game/data/homes';
import { useStore } from '../store';

export function OutsideBar() {
  const g = useStore((s) => s.game), out = useStore((s) => s.outside), hush = useStore((s) => s.hush), look = useStore((s) => s.lookOutside);
  const free = useStore((s) => !s.overlay && !s.story && !s.losses.length && !s.newborn.length && !s.trip && !s.passing && !s.help && !s.veil);
  if (!g) return null;
  const where = g.era > 0 && g.home ? HOMES[g.home].at : g.flags.south && g.era < 2 ? 'на юге' : '';
  return (
    <>
      <div className={'hush' + (hush ? ' on' : '')} aria-hidden />
      {!out && free && !g.visit && !g.queue.length && <button className="look-out" onClick={() => look(true)} data-tip="Посмотреть на дом снаружи (O)" aria-label="Посмотреть на дом снаружи">
        <svg viewBox="0 0 24 24" width="22" height="22" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round" aria-hidden><path d="M3.5 11.5 12 4l8.5 7.5" /><path d="M6 10v9.5h12V10" /><path d="M10 19.5V14h4v5.5" /></svg>
      </button>}
      {out && <div className="outside-bar"><div><b>Род {g.familyName}</b><span>{ERAS[g.era].name}, год {g.year}{where && `, ${where}`}</span></div><button className="btn primary" onClick={() => look(false)}>Войти в дом</button></div>}
    </>
  );
}
