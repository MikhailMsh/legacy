// The years go by: a line of years fills up, seasons drift over the house, and whatever happened comes up in its own year.
// Meanwhile everything the next scene needs is being fetched; the line waits just before its end until that is done.
import { useEffect, useRef, useState } from 'react';
import { useStore } from '../store';
import { yearsText } from '../game/engine';

const SAY = ['Луны идти. Много лун.', 'Зерно, жатва, зима. Снова зерно.', 'И текли годы, как река к морю.', 'О, сколь быстротечны лета земные!', 'Календарь на стене худеет.', 'Время летит. Опять понедельник.', 'Перемотка хронологии.'];
const SEASONS = ['Весна', 'Лето', 'Осень', 'Зима'];
const BITS = Array.from({ length: 20 }, (_, i) => ({ x: (i * 37) % 100, d: (i * 0.618) % 1, s: 0.7 + ((i * 0.37) % 1) * 0.7 }));

export function Passing() {
  const p = useStore((s) => s.passing); const era = useStore((s) => s.game?.era ?? 0); const done = useStore((s) => s.endPassing);
  const [at, setAt] = useState(0); const skip = useRef(false);
  useEffect(() => {
    if (!p) return; skip.current = false; setAt(0);
    let id = 0; let x = 0; let last = performance.now();
    const step = () => {
      const now = performance.now(); const dt = Math.min(now - last, 300); last = now; const cur = useStore.getState().passing; if (!cur || cur.key !== p.key) return;
      x = Math.min(cur.ready ? 1 : 0.93, x + (dt / cur.ms) * (skip.current ? 5 : 1)); setAt(x); passingNow.x = x;
      if (x >= 1) { passingNow.x = 0; done(); return; } id = requestAnimationFrame(step);
    };
    id = requestAnimationFrame(step);
    const key = (e: KeyboardEvent) => { if (e.code === 'Space' || e.code === 'Escape' || e.code === 'Enter') { e.preventDefault(); e.stopPropagation(); skip.current = true; } };
    window.addEventListener('keydown', key, true);
    return () => { cancelAnimationFrame(id); window.removeEventListener('keydown', key, true); passingNow.x = 0; };
  }, [p?.key]); // eslint-disable-line react-hooks/exhaustive-deps
  if (!p) return null;
  const year = p.from + Math.min(p.years, Math.floor(at * p.years + 0.0001)); const season = Math.min(3, Math.floor(at * 4));
  const ticks = p.years === 1 ? 4 : p.years;
  const seen = p.marks.filter((m) => m.at <= at);
  return (
    <div className={'passing season-' + season} onPointerDown={() => { skip.current = true; }} role="status" aria-label={`Проходит ${yearsText(p.years)}`}>
      <div className="season-tint" />
      <div className="season-bits" aria-hidden>{BITS.map((b, i) => <i key={i} style={{ left: `${b.x}%`, animationDelay: `${-b.d * 5}s`, transform: `scale(${b.s})` }} />)}</div>
      <div className="passing-card">
        <div className="passing-year"><span>год</span><b>{year}</b></div>
        <div className="passing-say">{p.say ?? (p.years === 1 ? SEASONS[season] : SAY[era])}</div>
        <div className="passing-line"><i style={{ width: `${at * 100}%` }} />
          {Array.from({ length: ticks + 1 }, (_, i) => <u key={i} className={at >= i / ticks - 0.001 ? 'on' : ''} style={{ left: `${(i / ticks) * 100}%` }} />)}
          {p.marks.map((m, i) => <s key={i} className={`${m.kind}${m.at <= at ? ' on' : ''}`} style={{ left: `${m.at * 100}%` }} />)}
        </div>
        <div className="passing-news">{seen.slice(-1).map((m) => <p key={m.text} className={m.kind}>{m.text}</p>)}</div>
      </div>
    </div>
  );
}
/** Read by the lights and the people every frame, without waking the interface. */
export const passingNow = { x: 0 };
