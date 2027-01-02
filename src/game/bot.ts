// A player made of rules: used only by the tests and by scripts/audit.ts, never by the game itself.
import * as E from './engine';
import { EVENT_MAP } from './data/events';
import { INVENTIONS } from './data/inventions';
import type { Effect, GameState } from './types';

/** What a choice is worth to somebody who reads it. */
const worth = (s: GameState, l: Effect[]) => l.reduce((a, e) => a + (e.t === 'stat' ? e.v * ({ wealth: s.stats.wealth < 30 ? 1.5 : 1, knowledge: 0.8, honor: 0.5, unity: s.stats.unity < 45 ? 1.5 : 0.6 } as Record<string, number>)[e.k] : e.t === 'death' ? -40 : e.t === 'leave' ? -12 : e.t === 'heirloom' ? 5 : e.t === 'adopt' || e.t === 'birth' ? 10 : 0), 0);

export const botFocus = (s: GameState) => {
  const u = E.unlockedFocus(s); if (s.stats.wealth < 22) return 'craft' as const;
  if (s.omen && s.stats[s.omen.stat] < E.omenNeed(s)) { const f = ({ wealth: 'craft', honor: 'community', unity: 'hearth' } as const)[s.omen.stat]; if (u[f]) return f; }
  if (s.stats.unity < 38 && u.hearth) return 'hearth' as const;
  // whatever the next age still lacks: money for the great work, or knowledge
  const st = E.eraStatus(s), price = +(E.deedStatus(s, 'work').cost.match(/\d+/)?.[0] ?? 0), left = INVENTIONS.filter((d) => d.era === s.era && !d.branch && !E.hasInv(s, d.id)).map((d) => E.inventionStatus(s, d).full), learnt = !left.length || s.stats.knowledge > Math.max(...left);
  if (st.work < 3 && s.stats.wealth < price + 20 + s.era * 4 && E.tired(s, 'craft') < 0.3 && (learnt || s.turn % 2)) return 'craft' as const;
  if (learnt && u.lore) return s.stats.unity < 60 && u.hearth && E.tired(s, 'hearth') < 0.3 ? 'hearth' as const : u.community && E.tired(s, 'community') < 0.3 ? 'community' as const : 'craft' as const;
  if (s.stats.unity < 45 && u.hearth) return 'hearth' as const; if (u.lore && E.tired(s, 'lore') < 0.3) return 'lore' as const;
  if (u.community && s.stats.honor < 45) return 'community' as const; return 'craft' as const;
};
/** Settles the top of the queue. `greedy` weighs the choices like an attentive person, otherwise they are taken at random, but without needless deadly risks. */
export function botTop(s: GameState, greedy = true): GameState {
  const q = s.queue[0], r = E.rand(s);
  if (q.kind === 'marriage') return E.resolveMarriage(s, 0);
  if (q.kind === 'succession') return E.resolveSuccession(s, E.successionCandidates(s)[0].id, 'equal');
  if (q.kind === 'era') return E.resolveEra(s);
  if (q.kind === 'finale') return E.resolveFinale(s, 'ai');
  const d = EVENT_MAP[q.eventId], can = d.choices.map((c, i) => ({ c, i })).filter((x) => E.choiceAvailable(s, x.c, E.relaxed(s, d)).ok);
  if (q.eventId === 'first_fire') return E.resolveEvent(s, 0); if (q.eventId.startsWith('omen_') && can[0].i === 0) return E.resolveEvent(s, 0);
  if (q.eventId.startsWith('will_')) return E.resolveEvent(s, /kids|invent|wealth/.test(q.eventId) ? 0 : 1);
  if (greedy) return E.resolveEvent(s, can.map((x) => { const p = E.riskP(s, x.c); return { i: x.i, v: (1 - p) * worth(s, x.c.effects) + p * worth(s, x.c.risk?.effects ?? []) + r * 3 }; }).sort((a, b) => b.v - a.v)[0].i);
  // a careful person avoids a deadly chance when there is another way
  const calm = can.filter((x) => !(x.c.risk && x.c.risk.effects.some((e) => e.t === 'death') && E.riskP(s, x.c) > 0.2)); const l = calm.length ? calm : can;
  return E.resolveEvent(s, l[Math.floor(r * l.length)].i);
}

/** A deed for this turn: the great work first, then the house, now and then a lesson. */
export function botDeed(s: GameState): GameState {
  const cost = (k: E.DeedKind) => +(E.deedStatus(s, k).cost.match(/\d+/)?.[0] ?? 0), spare = (k: E.DeedKind) => s.stats.wealth - cost(k) > 14 + s.era * 3 && (!s.omen || s.omen.stat !== 'wealth' || s.stats.wealth - cost(k) >= E.omenNeed(s));
  if (E.deedStatus(s, 'work').ok && spare('work')) return { ...s, deed: 'work' };
  if (E.houseLevel(s) < 2 && E.deedStatus(s, 'build').ok && spare('build')) return { ...s, deed: 'build' };
  return s.turn % 6 === 0 && s.stats.knowledge < 12 && E.deedStatus(s, 'teach').ok ? { ...s, deed: 'teach' } : s;
}
/** One step of the game: a decision, a new age, a discovery or a turn. */
export function botStep(s: GameState, greedy = true): GameState {
  if (s.queue.length) return botTop(s, greedy);
  if (s.eraReady) return E.proposeEra(s);
  const can = INVENTIONS.filter((d) => d.era <= s.era && E.inventionStatus(s, d).ok).sort((a, b) => Number(!!b.key) - Number(!!a.key)); if (can.length) return E.invent(s, can[0].id);
  return E.advanceTurn(botDeed(s), botFocus(s));
}
