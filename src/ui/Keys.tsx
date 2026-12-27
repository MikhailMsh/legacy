// The whole game from the keyboard. One listener looks at the topmost window and presses its real buttons, so a key can never do what a click cannot.
// Space or Enter — the main action; 1–9 — the choices of the window; arrows — walk between buttons; letters — windows of the game.
import { useEffect } from 'react';
import * as E from '../game/engine';
import { useStore } from '../store';
import { audio } from '../audio/audio';

/** Windows from the topmost down: the first one that is on the screen listens. */
const WINDOWS = ['.outside-bar', '.travel-card', '.help-card', '.modal-wrap .modal, .modal-wrap .era-card', '.gifts-screen', '.overlay', '.ending-card', '.tour-box', '.newgame-card', '.menu-card', '.find-card', '.panel.side', '.place-bar'];
/** What the digits choose, in the order of the page. */
const CHOICES = '.choice, .cand, .heir, .testament, .era-more, .oath, .find-choice, .founder, .pace, .outfit-who, .outfit-sup, .gift-anc, .menu-buttons .btn, .menu-links button, .name-ideas .btn, .inv-item .btn, .shop-item, .shelf-item, .relic-actions .btn, .btn.interact, .fam-actions .btn, .dare, .walker, .seg button';
const MAIN = '.btn.primary, .cta';
const seen = (b: Element) => { const r = b.getBoundingClientRect(); return r.width > 0 && r.height > 0 && getComputedStyle(b).visibility !== 'hidden'; };
const live = (l: Iterable<Element>) => [...l].filter((b) => seen(b) && !(b as HTMLButtonElement).disabled) as HTMLElement[];
function top(): HTMLElement | null {
  for (const q of WINDOWS) { const l = [...document.querySelectorAll(q)].filter(seen); if (l.length) return l[l.length - 1] as HTMLElement; }
  return null;
}
/** Digits of the game itself: work, deeds, spending. They keep their places while something is still closed. */
function hud(): Map<string, HTMLElement> {
  const m = new Map<string, HTMLElement>(), put = (k: string, q: string) => { const b = document.querySelector(q); if (b && seen(b)) m.set(k, b as HTMLElement); };
  ['hearth', 'craft', 'lore', 'community'].forEach((f, i) => put(String(i + 1), `[data-focus="${f}"]`));
  document.querySelectorAll('.slot.deed').forEach((b, i) => { if (seen(b)) m.set(String(5 + i), b as HTMLElement); });
  put('8', '[data-tour="inv"]'); put('9', '[data-tour="shop"]'); return m;
}
const digits = (): Map<string, HTMLElement> => {
  const w = top(); const tags = () => new Map([...document.querySelectorAll('.find-tag')].slice(0, 9).map((b, i) => [String(i + 1), b as HTMLElement]));
  if (!w) return document.querySelector('.place-foot') ? tags() : hud();
  if (w.matches('.place-bar')) return tags();
  return new Map(live(w.querySelectorAll(CHOICES)).slice(0, 9).map((b, i) => [String(i + 1), b]));
};

export function Keys() {
  useEffect(() => {
    let walking = false, ate = false; // walking: the light stands on a button because of the arrows or Tab, not after a click
    const app = document.querySelector('.app')!;
    // small numbers on the buttons: only where there is a real keyboard
    const label = () => {
      const now = digits(); for (const b of document.querySelectorAll('[data-key]')) if (now.get(b.getAttribute('data-key')!) !== b) b.removeAttribute('data-key');
      for (const [k, b] of now) if (b.getAttribute('data-key') !== k) b.setAttribute('data-key', k);
    };
    let due = 0; const watch = new MutationObserver(() => { if (!due) due = window.setTimeout(() => { due = 0; label(); }, 120); }); watch.observe(app, { childList: true, subtree: true, attributes: true, attributeFilter: ['disabled'] }); label();

    const press = (b: HTMLElement | null | undefined) => { if (!b) return false; b.click(); return true; };
    const go = (w: HTMLElement, by: number) => {
      const all = live(w.querySelectorAll('button, [role="button"], input[type="range"], input[type="checkbox"]')).filter((b) => !b.matches('.x, .gifts-x')); if (!all.length) return;
      const list = by === 0 ? all : all, at = list.indexOf(document.activeElement as HTMLElement), next = list[at < 0 ? (by > 0 ? Math.max(0, list.findIndex((b) => b.matches(CHOICES))) : list.length - 1) : (at + by + list.length) % list.length];
      walking = true; next.focus(); next.scrollIntoView({ block: 'nearest' }); next.classList.add('walked'); next.addEventListener('blur', () => next.classList.remove('walked'), { once: true });
    };
    const act = () => {
      const s = useStore.getState(), w = top(), f = document.activeElement as HTMLElement | null;
      if (walking && f && f !== document.body && f.matches('button, [role="button"], input[type="checkbox"]') && (!w || w.contains(f) || !w.matches('.modal'))) { walking = false; press(f); return; } // taken: the next press belongs to the main button again
      if (w && !w.matches('.panel.side, .place-bar')) {
        const main = live(w.querySelectorAll(MAIN)); if (main.length) { press(main[main.length - 1]); return; }
        // a window of choices has no main button: the first press shows the first choice, the second one takes it
        if (live(w.querySelectorAll(CHOICES)).length) go(w, 1); return;
      }
      if (w?.matches('.place-bar')) { press(live(w.querySelectorAll(MAIN))[0]); return; }
      if (s.screen === 'game' && s.game?.phase === 'play' && !s.game.visit) s.advance();
    };
    const escape = () => {
      const s = useStore.getState(); if (s.screen === 'newgame') { s.setScreen('menu'); return; } if (s.overlay) { s.setOverlay(null); return; } if (s.screen !== 'game' || !s.game) return;
      if (s.outside) { s.lookOutside(false); return; }
      // Esc always takes one step out to the game itself, never back through a chain of windows
      if (s.story) s.closeStory(); else if (s.losses.length) s.closeLosses(); else if (s.help) s.setHelp(false);
      else if (s.outcome >= 0) press(live(document.querySelectorAll('.find-card.result .btn.primary'))[0]); else if (s.spot) s.setSpot(null);
      else if (s.inv || s.shop || s.shelf || s.relic || s.selectedId) s.closeAll(); else s.setOverlay('pause');
    };
    const down = (e: KeyboardEvent) => {
      const t = e.target as HTMLElement, s = useStore.getState(); if (e.ctrlKey || e.metaKey || e.altKey) return;
      const typing = t.tagName === 'TEXTAREA' || (t.tagName === 'INPUT' && !['checkbox', 'range'].includes((t as HTMLInputElement).type));
      if (typing) { if (e.key === 'Escape') t.blur(); return; } // Enter in a field belongs to its form
      const eat = () => { e.preventDefault(); ate = e.code === 'Space' || e.code === 'Enter'; };
      if (s.passing || s.veil || s.hush || !document.getElementById('boot')?.classList.contains('gone')) { if (e.code === 'Space') eat(); return; } // the years have a listener of their own
      if (e.key === 'Tab') { walking = true; return; }
      if (e.code === 'Space' || e.code === 'Enter' || e.code === 'NumpadEnter') { eat(); if (!e.repeat) act(); return; }
      if (e.key === 'Escape') { eat(); escape(); return; }
      if (e.repeat && !e.key.startsWith('Arrow')) return;
      const d = /^(?:Digit|Numpad)([1-9])$/.exec(e.code)?.[1]; if (d) { const b = digits().get(d); if (b && !(b as HTMLButtonElement).disabled) { e.preventDefault(); walking = false; press(b); } return; }
      if (e.key.startsWith('Arrow')) { if ((t as HTMLInputElement).type === 'range' && /Left|Right/.test(e.key)) return; const w = top(); if (w && !w.matches('.place-bar')) { e.preventDefault(); go(w, /Down|Right/.test(e.key) ? 1 : -1); } return; }
      if (e.code === 'KeyM') { audio.init(); s.updateSettings({ muted: !s.settings.muted }); return; }
      if (s.screen !== 'game' || !s.game || s.game.phase !== 'play') return;
      if (e.code === 'KeyO') { s.lookOutside(!s.outside); return; } if (s.outside) return;
      // the same key opens and closes a window
      const over = (o: 'tree' | 'chronicle' | 'gifts') => { if (s.overlay === o) s.setOverlay(null); else if (!s.overlay && !s.story && !s.losses.length) s.setOverlay(o); };
      if (e.code === 'KeyT') over('tree'); else if (e.code === 'KeyL') over('chronicle');
      else if (s.overlay || s.story || s.losses.length) return;
      else if (e.code === 'KeyH') s.setHelp(!s.help);
      else if (s.game.visit) return;
      else if (e.code === 'KeyR') s.setShelf(!s.shelf);
      else if (e.code === 'KeyG') press(document.querySelector<HTMLElement>('.fate-chip.gifts'));
      else if (e.code === 'KeyE') press(live(document.querySelectorAll('.era-go'))[0]);
      else if (e.code === 'KeyF') { const l = E.living(s.game), i = l.findIndex((c) => c.id === s.selectedId); s.select(i + 1 < l.length ? l[i + 1].id : l[0]?.id ?? null); }
    };
    // a button that keeps the light after a click must not be pressed by Space for the second time
    const up = (e: KeyboardEvent) => { if (ate && (e.code === 'Space' || e.code === 'Enter')) { e.preventDefault(); ate = false; } };
    const click = () => { walking = false; };
    window.addEventListener('keydown', down); window.addEventListener('keyup', up, true); window.addEventListener('pointerdown', click);
    return () => { watch.disconnect(); clearTimeout(due); window.removeEventListener('keydown', down); window.removeEventListener('keyup', up, true); window.removeEventListener('pointerdown', click); };
  }, []);
  return null;
}
