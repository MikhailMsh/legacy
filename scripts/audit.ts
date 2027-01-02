// A sensible bot plays many games and tells where the rules are thin: `npx vite-node scripts/audit.ts [step] [games] [random]`.
import * as E from '../src/game/engine';
import { EVENTS } from '../src/game/data/events';
import { botStep, botTop } from '../src/game/bot';
import { INVENTIONS } from '../src/game/data/inventions';
import type { GameState } from '../src/game/types';

const step = +(process.argv[2] ?? 5) as E.Step, games = +(process.argv[3] ?? 80), greedy = process.argv[4] !== 'random';
const ends: Record<string, number> = {}, eraTurns: number[][] = [[], [], [], [], [], [], []], st = Array.from({ length: 7 }, () => ({ n: 0, wealth: 0, knowledge: 0, honor: 0, unity: 0, people: 0 }));
const seen: Record<string, number> = {}, kinds: Record<string, number> = {}; let turns = 0, quiet = 0, stories = 0, repeat = 0, total = 0, won = 0, wonTurns = 0, wonStories = 0, offered = 0; const lost: number[] = [0, 0, 0, 0, 0, 0, 0];
for (let g = 1; g <= games; g++) {
  let s = E.createGame(g, 'Х'); s = { ...E.chooseFounder(s, Object.keys(s.characters)[0]), step, difficulty: 'normal' }; const own: Record<string, number> = {}; let mine = 0;
  for (let k = 0; k < 2600 && s.phase === 'play'; k++) {
    if (s.queue.length) { const q = s.queue[0]; kinds[q.kind] = (kinds[q.kind] ?? 0) + 1; if (q.kind === 'event') { const id = q.eventId.replace(/^(law|will|omen)_.*/, '$1'); stories++; mine++; own[id] = (own[id] ?? 0) + 1; seen[id] = (seen[id] ?? 0) + 1; if (own[id] > 1) repeat++; total++; } offered++; s = botTop(s, greedy); continue; }
    const now = s.turn, n = botStep(s, greedy); if (n.turn === now) { s = n; continue; }
    const a = st[s.era]; a.n++; a.wealth += s.stats.wealth; a.knowledge += s.stats.knowledge; a.honor += s.stats.honor; a.unity += s.stats.unity; a.people += E.living(s).length; turns++; if (!n.queue.length) quiet++; s = n;
  }
  if (s.phase === 'play' && process.env.WHY) console.log('застряла', g, 'эпоха', s.era, 'ход', s.turn, s.eraTurns.join(' '), 'реликвий', s.inventions?.length, 'дело', E.workDone(s), JSON.stringify(s.stats), INVENTIONS.filter((d) => d.era === s.era && !E.hasInv(s, d.id)).map((d) => d.id + ': ' + E.inventionStatus(s, d).why + ' ' + E.inventionStatus(s, d).cost).join(' ; '));
  const kind = s.phase === 'play' ? 'ЗАСТРЯЛ' : s.ending!.kind; ends[kind] = (ends[kind] ?? 0) + 1; if (kind === 'complete') { won++; wonTurns += s.turn; wonStories += mine; s.eraTurns.forEach((t, e) => eraTurns[e].push(t)); } else lost[s.era]++;
}
console.log(`шаг ${step}, партий ${games}:`, JSON.stringify(ends), 'гибель по эпохам', lost.join(' '));
console.log('дошедшие: ходов', Math.round(wonTurns / won), 'историй', Math.round(wonStories / won), '| по эпохам', eraTurns.map((l) => Math.round(l.reduce((a, b) => a + b, 0) / (l.length || 1))).join(' '));
console.log('тихих ходов', Math.round((quiet / turns) * 100) + '%', 'повторных историй', Math.round((repeat / total) * 100) + '%', 'решений за ход', (offered / turns).toFixed(2), JSON.stringify(kinds));
st.forEach((a, e) => a.n && console.log('эпоха', e, ['wealth', 'knowledge', 'honor', 'unity', 'people'].map((k) => k + ' ' + Math.round((a as never)[k] / a.n)).join('  ')));
console.log('чаще всего за партию:', Object.entries(seen).sort((a, b) => b[1] - a[1]).slice(0, 25).map(([k, v]) => `${k} ${(v / games).toFixed(1)}`).join(', '));
console.log('не встретились:', EVENTS.filter((e) => !seen[e.id] && !/^(law|will|omen)_/.test(e.id)).map((e) => e.id).join(', '));
console.log('историй в эпохе:', [0, 1, 2, 3, 4, 5, 6].map((e) => EVENTS.filter((x) => x.eras?.includes(e)).length).join(' '), 'общих', EVENTS.filter((x) => !x.eras).length);
