// Gifts of the ancestors: two of the dead stand behind the family. Two medallions, a golden thread between them, the story of the one under the pointer.
import { useState } from 'react';
import * as E from '../game/engine';
import { VIRTUE } from '../game/data/gifts';
import { useStore } from '../store';
import { ageWord } from '../scene/Character';
import { Icon, Portrait } from './icons';

type Slots = [string | null, string | null];
const records = (n: number) => (n % 10 === 1 && n % 100 !== 11 ? 'запись' : n % 10 >= 2 && n % 10 <= 4 && (n % 100 < 12 || n % 100 > 14) ? 'записи' : 'записей');
const lived = (a: E.Ancestor) => (a.c.deathYear ?? a.c.birthYear) - a.c.birthYear;

export function Gifts() {
  const g = useStore((s) => s.game)!;
  const all = E.ancestors(g), open = E.giftOpen(g);
  const by = (id: string | null) => all.find((a) => a.c.id === id);
  const [slots, setSlots] = useState<Slots>(() => [by(g.gifts?.ids[0] ?? null)?.c.id ?? null, by(g.gifts?.ids[1] ?? null)?.c.id ?? null]);
  const [last, setLast] = useState(1); // the slot filled latest: a third choice replaces the other one
  const [over, setOver] = useState<string | null>(null);
  const [seen, setSeen] = useState<string | null>(slots[0] ?? slots[1]);

  const close = () => useStore.getState().setOverlay(null);
  const toggle = (id: string) => {
    setSeen(id);
    if (!open) return;
    const at = slots.indexOf(id), next: Slots = [...slots];
    if (at >= 0) next[at] = null;
    else {
      const i = !slots[0] ? 0 : !slots[1] ? 1 : 1 - last;
      next[i] = id; setLast(i);
    }
    setSlots(next);
  };
  const both = slots[0] && slots[1] ? (slots as [string, string]) : null;
  const view = both ? E.giftView(g, both) : undefined;
  const same = !!both && !!g.gifts && both.every((id) => g.gifts!.ids.includes(id));
  const shown = by(over) ?? by(seen);
  const stand = () => {
    if (!both) return;
    useStore.getState().apply((s) => E.chooseGifts(s, both), 'chime');
    useStore.setState({ overlay: null });
  };

  const medal = (i: 0 | 1) => {
    const a = by(slots[i]);
    if (!a) return <div className="gift-slot"><div className="gift-medal empty"><span>Выберите предка</span></div><b>&nbsp;</b><small>&nbsp;</small></div>;
    return (
      <div className="gift-slot">
        <button className="gift-medal" key={a.c.id} disabled={!open} onClick={() => toggle(a.c.id)} onPointerEnter={() => setOver(a.c.id)} onPointerLeave={() => setOver(null)} aria-label={open ? `Убрать: ${E.known(a.c)}` : E.known(a.c)}>
          <Portrait c={a.c} age={lived(a)} era={g.era} size={132} />
        </button>
        <b>{E.known(a.c)}</b><small>{VIRTUE[a.virtue]}</small>
      </div>
    );
  };

  return (
    <div className="gifts-screen" role="dialog" aria-modal="true" aria-label="Дары предков" data-era={g.era}>
      <button className="gifts-x" onClick={close} aria-label="Закрыть"><Icon name="close" size={20} /></button>
      <div className="gifts-in">
        <header>
          <h2>Дары предков</h2>
          <p>Двое из ушедших встают за родом. Вместе их нравы дают новую силу.</p>
        </header>

        <section className="gift-stage">
          {medal(0)}
          <div className={'gift-thread' + (both ? ' tied' : '')} aria-hidden>
            <svg viewBox="0 0 200 60">
              <path className="faint" d="M2 14 Q100 58 198 14" />
              {both && <path className="gold" key={both.join()} d="M2 14 Q100 58 198 14" pathLength={1} />}
            </svg>
            <i />
          </div>
          {medal(1)}
        </section>

        <section className="gift-power" aria-live="polite">
          {view ? (
            <div className="gift-name" key={both!.join()}>
              <h3 className="era-font">{view.name}</h3>
              <div className="hints">{view.hints.map((h) => <em key={h.text} className={'hint ' + (h.good ? 'good' : 'bad')}>{h.text}</em>)}</div>
            </div>
          ) : <p className="gift-wait">{slots[0] || slots[1] ? 'Нужен ещё один предок' : 'Выберите двоих из тех, кто внизу'}</p>}
        </section>

        <section className="gift-list" aria-label="Предки">
          {all.map((a) => {
            const on = slots.includes(a.c.id);
            return (
              <button key={a.c.id} className={'gift-anc' + (on ? ' on' : '') + (shown?.c.id === a.c.id ? ' seen' : '')} aria-pressed={on} onClick={() => toggle(a.c.id)}
                onPointerEnter={() => setOver(a.c.id)} onPointerLeave={() => setOver(null)} onFocus={() => setSeen(a.c.id)}>
                <Portrait c={a.c} age={lived(a)} era={g.era} size={54} />
                <b>{E.known(a.c)}</b><small>{VIRTUE[a.virtue]}</small>
              </button>
            );
          })}
        </section>

        <aside className="gift-story">
          {shown ? (
            <div key={shown.c.id}>
              <h4>{E.known(shown.c)}</h4>
              <p className="years">Годы {shown.c.birthYear}–{shown.c.deathYear}, прожито {lived(shown)} {ageWord(lived(shown))}</p>
              {shown.story.length ? <ul>{shown.story.map((l, i) => <li key={i}>{l}</li>)}</ul> : <p className="none">Записей не осталось.</p>}
              {shown.more > 0 && <p className="more">Откроется позже: ещё {shown.more} {records(shown.more)}</p>}
            </div>
          ) : <p className="none">Наведите на лицо, и здесь появится история.</p>}
        </aside>

        <footer>
          {open
            ? <button className="btn primary big" disabled={!both || same} onClick={stand}>Встать за род</button>
            : <p className="gift-locked">Новый выбор сделает следующий глава рода</p>}
          {open && same && <small>Эти двое уже стоят за родом</small>}
        </footer>
      </div>
    </div>
  );
}
