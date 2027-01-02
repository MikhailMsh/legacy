// A sensible bot plays many games and tells where the rules are thin: `npx vite-node scripts/audit.ts [step] [games]`.
import * as E from '../src/game/engine';
import { EVENTS, EVENT_MAP, eventDef } from '../src/game/data/events';
import { INVENTIONS } from '../src/game/data/inventions';
import type { GameState } from '../src/game/types';

const step = +(process.argv[2] ?? 5) as E.Step, games = +(process.argv[3] ?? 80);
const focus = (s: GameState) => {
  const u = E.unlockedFocus(s); if (s.stats.wealth < 22) return 'craft' as const;
  if (s.omen && s.stats[s.omen.stat] < E.omenNeed(s)) { const f = ({ wealth: 'craft', honor: 'community', unity: 'hearth' } as const)[s.omen.stat]; if (u[f]) return f; }
  if (s.stats.wealth < 34 && E.tired(s, 'craft') < 0.3) return 'craft' as const;
  if (s.stats.unity < 45 && u.hearth) return 'hearth' as const; if (u.lore && E.tired(s, 'lore') < 0.3) return 'lore' as const;
  if (u.community && s.stats.honor < 45) return 'community' as const; return 'craft' as const;
};
function top(s: GameState): GameState {
  const q = s.queue[0], r = E.rand(s);
  if (q.kind === 'marriage') return E.resolveMarriage(s, 0);
  if (q.kind === 'succession') return E.resolveSuccession(s, E.successionCandidates(s)[0].id, 'equal');
  if (q.kind === 'era') return E.resolveEra(s);
  if (q.kind === 'finale') return E.resolveFinale(s, 'ai');
  const d = EVENT_MAP[q.eventId], can = d.choices.map((c, i) => ({ c, i })).filter((x) => E.choiceAvailable(s, x.c, E.relaxed(s, d)).ok);
  if (q.eventId === 'first_fire') return E.resolveEvent(s, 0); if (q.eventId.startsWith('omen_') && can[0].i === 0) return E.resolveEvent(s, 0);
  if (q.eventId.startsWith('will_')) return E.resolveEvent(s, /kids|invent|wealth/.test(q.eventId) ? 0 : 1);
  // a careful person avoids a deadly chance when there is another way
  const calm = can.filter((x) => !(x.c.risk && x.c.risk.effects.some((e) => e.t === 'death') && E.riskP(s, x.c) > 0.2)); const l = calm.length ? calm : can;
  return E.resolveEvent(s, l[Math.floor(r * l.length)].i);
}
const ends: Record<string, number> = {}, eraTurns: number[][] = [[], [], [], [], [], [], []], st = Array.from({ length: 7 }, () => ({ n: 0, wealth: 0, knowledge: 0, honor: 0, unity: 0, people: 0 }));
const seen: Record<string, number> = {}, kinds: Record<string, number> = {}; let turns = 0, quiet = 0, stories = 0, repeat = 0, total = 0, won = 0, wonTurns = 0, wonStories = 0, offered = 0; const lost: number[] = [0, 0, 0, 0, 0, 0, 0];
for (let g = 1; g <= games; g++) {
  let s = E.createGame(g, 'Х'); s = { ...E.chooseFounder(s, Object.keys(s.characters)[0]), step, difficulty: 'normal' }; const own: Record<string, number> = {}; let mine = 0;
  for (let k = 0; k < 6000 && s.phase === 'play'; k++) {
    if (s.queue.length) { const q = s.queue[0]; kinds[q.kind] = (kinds[q.kind] ?? 0) + 1; if (q.kind === 'event') { const id = q.eventId.replace(/^(law|will|omen)_.*/, '$1'); stories++; mine++; own[id] = (own[id] ?? 0) + 1; seen[id] = (seen[id] ?? 0) + 1; if (own[id] > 1) repeat++; total++; } offered++; s = top(s); continue; }
    if (s.eraReady) { s = E.proposeEra(s); continue; }
    const can = INVENTIONS.filter((d) => d.era <= s.era && E.inventionStatus(s, d).ok).sort((a, b) => Number(!!b.key) - Number(!!a.key)); if (can.length) { s = E.invent(s, can[0].id); continue; }
    if (s.stats.wealth > 45 && E.deedStatus(s, 'build').ok) s = { ...s, deed: 'build' }; else if (s.stats.wealth > 40 && E.deedStatus(s, 'teach' as never).ok) s = { ...s, deed: 'teach' as never };
    const a = st[s.era]; a.n++; a.wealth += s.stats.wealth; a.knowledge += s.stats.knowledge; a.honor += s.stats.honor; a.unity += s.stats.unity; a.people += E.living(s).length; const n = E.advanceTurn(s, focus(s)); turns++; if (!n.queue.length) quiet++; s = n;
  }
  const kind = s.phase === 'play' ? 'ЗАСТРЯЛ' : s.ending!.kind; ends[kind] = (ends[kind] ?? 0) + 1; if (kind === 'complete') { won++; wonTurns += s.turn; wonStories += mine; s.eraTurns.forEach((t, e) => eraTurns[e].push(t)); } else lost[s.era]++;
}
console.log(`шаг ${step}, партий ${games}:`, JSON.stringify(ends), 'гибель по эпохам', lost.join(' '));
console.log('дошедшие: ходов', Math.round(wonTurns / won), 'историй', Math.round(wonStories / won), '| по эпохам', eraTurns.map((l) => Math.round(l.reduce((a, b) => a + b, 0) / (l.length || 1))).join(' '));
console.log('тихих ходов', Math.round((quiet / turns) * 100) + '%', 'повторных историй', Math.round((repeat / total) * 100) + '%', 'решений за ход', (offered / turns).toFixed(2), JSON.stringify(kinds));
st.forEach((a, e) => a.n && console.log('эпоха', e, ['wealth', 'knowledge', 'honor', 'unity', 'people'].map((k) => k + ' ' + Math.round((a as never)[k] / a.n)).join('  ')));
console.log('чаще всего за партию:', Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${(v / games).toFixed(1)}`).join(', '));
console.log('не встретились:', EVENTS.filter((e) => !seen[e.id] && !/^(law|will|omen)_/.test(e.id)).map((e) => e.id).join(', '));
console.log('историй в эпохе:', [0, 1, 2, 3, 4, 5, 6].map((e) => EVENTS.filter((x) => x.eras?.includes(e)).length).join(' '), 'общих', EVENTS.filter((x) => !x.eras).length); void eventDef;
