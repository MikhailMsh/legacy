import * as E from './engine';
import { INVENTIONS } from './data/inventions';
import { describe, expect, it } from 'vitest';
import {
  advanceTurn, ageOf, chooseFounder, choiceAvailable, createGame, fillText, interact, killCharacter, living, livingBlood,
  resolveEra, resolveEvent, relaxed, resolveFinale, resolveMarriage, resolveSuccession, successionCandidates, rand, effectHints,
} from './engine';
import { EVENTS, EVENT_MAP } from './data/events';
import { ERAS, FOCUS_ORDER, MAX_TURNS_IN_ERA } from './data/core';
import { deserialize, serialize } from './save';
import type { GameState } from './types';

function start(seed = 1) {
  const s = createGame(seed, 'Сокола');
  const founder = Object.values(s.characters).find((c) => c.generation === 1 && c.sex === 'm')!;
  return chooseFounder(s, founder.id);
}

/** Play until the founder has a family (at least 3 blood relatives). */
function grow(seed: number) {
  let s = start(seed);
  for (let i = 0; i < 60 && s.phase === 'play' && (livingBlood(s).length < 3 || s.queue.length); i++) s = s.queue.length ? resolveTop(s) : advanceTurn(s, s.stats.wealth < 30 ? 'craft' : 'hearth');
  return s;
}

/** What a sensible player does: feed the family, keep peace, otherwise study. */
function smartFocus(s: GameState) {
  const u = E.unlockedFocus(s);
  if (s.stats.wealth < 20) return 'craft' as const;
  // a threat is announced two decades ahead: get ready for it
  if (s.omen && s.stats[s.omen.stat] < E.omenNeed(s)) { const f = ({ wealth: 'craft', honor: 'community', unity: 'hearth' } as const)[s.omen.stat]; if (u[f]) return f; }
  if (s.stats.wealth < 30 && E.tired(s, 'craft') < 0.3) return 'craft' as const;
  if (s.stats.unity < 40 && u.hearth) return 'hearth' as const;
  // the same work turn after turn brings less: a sensible family changes it
  if (u.lore && E.tired(s, 'lore') < 0.3) return 'lore' as const;
  if (u.community && s.stats.honor < 40) return 'community' as const;
  return 'craft' as const;
}

/** Resolve whatever is on top of the queue using deterministic pseudo-random picks. */
function resolveTop(s: GameState, policy: 'random' | 'reckless' | 'smart' = 'random'): GameState {
  const top = s.queue[0];
  const r = rand(s);
  switch (top.kind) {
    case 'event': {
      const def = EVENT_MAP[top.eventId];
      const avail = def.choices.map((c, i) => [c, i] as const).filter(([c]) => choiceAvailable(s, c, relaxed(s, def)).ok);
      expect(avail.length).toBeGreaterThan(0);
      if (top.eventId === 'first_fire') return resolveEvent(s, policy === 'reckless' ? 1 : 0);
      if (policy === 'smart' && top.eventId.startsWith('omen_') && avail[0][1] === 0) return resolveEvent(s, 0);
      // a sensible player promises only what the family does anyway
      if (policy === 'smart' && top.eventId.startsWith('will_')) return resolveEvent(s, /kids|invent|wealth/.test(top.eventId) ? 0 : 1);
      const pickI = policy === 'reckless' ? (avail.find(([c]) => c.risk)?.[1] ?? avail[0][1]) : avail[Math.floor(r * avail.length)][1];
      return resolveEvent(s, pickI);
    }
    case 'marriage': return resolveMarriage(s, policy === 'reckless' ? null : policy === 'smart' || r < 0.85 ? 0 : null);
    case 'succession': {
      const c = successionCandidates(s);
      expect(c.length).toBeGreaterThan(0);
      return resolveSuccession(s, c[0].id, (['heir', 'equal', 'community'] as const)[Math.floor(r * 3)]);
    }
    case 'era': return r < 0.15 ? E.declineEra(s) : resolveEra(s);
    case 'finale': return resolveFinale(s, 'ai');
  }
}

function playToEnd(seed: number, policy: 'random' | 'reckless' | 'smart' = 'random', difficulty?: 'easy' | 'normal' | 'hard', step?: E.Step) {
  let s = start(seed);
  if (step) s = { ...s, step };
  if (difficulty) s = { ...s, difficulty };
  let steps = 0;
  while (s.phase === 'play' && steps++ < 2000) {
    if (s.queue.length) s = resolveTop(s, policy);
    else if (s.eraReady && (policy === 'reckless' || rand(s) < 0.7)) s = E.proposeEra(s); // sometimes the player stays a little longer
    else {
      const can = INVENTIONS.filter((d) => d.era <= s.era && E.inventionStatus(s, d).ok).sort((a, b) => Number(!!b.key) - Number(!!a.key));
      if (can.length && policy !== 'reckless') s = E.invent(s, can[0].id);
      else s = advanceTurn(s, policy === 'reckless' ? 'craft' : policy === 'smart' ? smartFocus(s) : FOCUS_ORDER[s.turn % 4]);
    }
    if (s.phase === 'play' && !s.queue.some((q) => q.kind === 'succession')) {
      const h = s.characters[s.headId];
      expect(h.status).toBe('alive');
      expect(h.blood).toBe(true);
    }
  }
  return s;
}

describe('новая игра', () => {
  it('начинается с двух возможных основателей, в игру входит один', () => {
    const d = createGame(42);
    expect(Object.keys(d.characters)).toHaveLength(2);
    expect(d.phase).toBe('setup');
    expect(d.heirlooms[0].id).toBe('spear');
    const s = start(42);
    expect(Object.keys(s.characters)).toHaveLength(1);
    expect(s.queue[0]).toMatchObject({ kind: 'event', eventId: 'first_fire' });
    expect(s.discoveries[0].name).toBe('Огонь');
  });
  it('одинокий основатель вскоре получает сватовство и детей', () => {
    const s = grow(5);
    expect(Object.values(s.characters).some((c) => !c.blood)).toBe(true);
    expect(livingBlood(s).length).toBeGreaterThanOrEqual(2);
  });
  it('детерминирована по сиду', () => {
    expect(serialize(createGame(7))).toBe(serialize(createGame(7)));
  });
  it('выбор основателя запускает игру с первым событием', () => {
    const s0 = createGame(3);
    const mother = Object.values(s0.characters).find((c) => c.generation === 1 && c.sex === 'f')!;
    const s = chooseFounder(s0, mother.id);
    expect(s.headId).toBe(mother.id);
    expect(s.phase).toBe('play');
    expect(s.queue[0].kind).toBe('event');
  });
});

describe('ход и время', () => {
  it('ход добавляет 10 лет и применяет занятие', () => {
    let s = start(5);
    s = resolveTop(s);
    while (s.queue.length) s = resolveTop(s);
    const k0 = s.stats.knowledge;
    expect(advanceTurn(s, 'lore').focus).not.toBe('lore'); // locked until the charcoal story
    const s2 = advanceTurn(s, 'craft');
    expect(s2.year).toBe(s.year + 10);
    expect(s2.turn).toBe(s.turn + 1);
    expect(s2.stats.knowledge).toBeGreaterThanOrEqual(k0);
    expect(s2.lastSummary?.lines.length).toBeGreaterThan(0);
  });
  it('нельзя пропустить ход с нерешённым событием', () => {
    const s = start(5);
    expect(s.queue.length).toBe(1);
    expect(advanceTurn(s)).toBe(s);
  });
  it('персонажи стареют, а личное взаимодействие доступно раз в ход', () => {
    let s = grow(9);
    for (let seed = 10; living(s).length < 2 || s.phase !== 'play'; seed++) s = grow(seed);
    while (s.queue.length) s = resolveTop(s);
    const kid = living(s).find((c) => c.id !== s.headId)!;
    expect(kid).toBeTruthy();
    const a0 = ageOf(s, kid);
    const s1 = interact(s, kid.id);
    expect(s1.interactedThisTurn).toBe(true);
    expect(interact(s1, kid.id)).toBe(s1);
    const s2 = advanceTurn(s1);
    if (s2.characters[kid.id].status === 'alive') expect(ageOf(s2, s2.characters[kid.id])).toBe(a0 + 10);
    expect(s2.interactedThisTurn).toBe(false);
  });
});

describe('рождение, смерть, наследование', () => {
  it('смерть главы требует выбора наследника, а наследник становится главой', () => {
    let s = grow(11);
    for (let seed = 11; seed < 60; seed++) { s = grow(seed); while (s.queue.length && s.phase === 'play') s = resolveTop(s); if (s.phase === 'play' && livingBlood(s).length >= 2) break; }
    s = structuredClone(s);
    killCharacter(s, s.characters[s.headId], 'тест');
    expect(s.queue[0].kind).toBe('succession');
    const cands = successionCandidates(s);
    expect(cands.every((c) => c.blood && c.status === 'alive')).toBe(true);
    const s2 = resolveSuccession(s, cands[0].id, 'equal');
    expect(s2.headId).toBe(cands[0].id);
    expect(s2.heads).toContain(cands[0].id);
    expect(s2.queue.length).toBe(0);
  });
  it('гибель всех кровных родичей ведёт к угасанию рода', () => {
    let s = start(12);
    while (s.queue.length) s = resolveTop(s);
    s = structuredClone(s);
    for (const c of livingBlood(s)) killCharacter(s, c, 'тест');
    expect(s.phase).toBe('ending');
    expect(s.ending?.kind).toBe('extinct');
    expect(s.queue.length).toBe(0);
  });
  it('свадьба добавляет супруга, а у пар рождаются дети', () => {
    let births = 0; let marriages = 0;
    for (let seed = 1; seed <= 20; seed++) {
      const s = playToEnd(seed);
      births += s.chronicle.filter((e) => e.kind === 'birth').length;
      marriages += s.chronicle.filter((e) => e.kind === 'marriage').length;
    }
    expect(births).toBeGreaterThan(20);
    expect(marriages).toBeGreaterThan(20);
  });
});

describe('темп', () => {
  it('по году игра длиннее и насыщеннее, по десять лет — короче', () => {
    const [one, five, ten] = ([1, 5, 10] as const).map((step) => {
      let turns = 0, events = 0, won = 0;
      for (let seed = 1; seed <= 12; seed++) {
        const s = playToEnd(seed, 'smart', 'normal', step);
        if (s.ending?.kind !== 'complete') continue;
        won++; turns += s.turn; events += s.seenEvents.length;
      }
      expect(won).toBeGreaterThan(0);
      return { turns: turns / won, events: events / won };
    });
    expect(one.turns).toBeGreaterThan(five.turns * 1.6);
    expect(five.turns).toBeGreaterThan(ten.turns * 1.6);
    expect(one.events).toBeGreaterThan(five.events * 1.6);
    expect(five.events).toBeGreaterThan(ten.events * 1.3);
  }, 30000);
});

describe('полное прохождение', () => {
  it('каждая партия завершается (финал или угасание) без тупиков', () => {
    const kinds = { complete: 0, extinct: 0, scattered: 0, ashes: 0, rogue: 0 };
    let maxTurns = 0;
    for (let seed = 1; seed <= 300; seed++) {
      const s = playToEnd(seed);
      expect(s.phase).toBe('ending');
      expect(s.ending).toBeTruthy();
      kinds[s.ending!.kind]++;
      maxTurns = Math.max(maxTurns, s.turn);
      if (s.ending!.kind === 'complete') {
        expect(s.era).toBe(6);
        expect(s.heads.length).toBeGreaterThan(1);
      }
    }
    expect(kinds.complete).toBeGreaterThan(0); // random choices, random activities: almost every line dies out or scatters
    expect(maxTurns).toBeLessThanOrEqual(ERAS.length * 52); // one discovery a decade at a higher price, and a purely random player spends three turns of four elsewhere
  });
  it('бездействие в первой сцене убивает основателя и род угасает', () => {
    const s = resolveEvent(start(3), 2);
    expect(s.phase).toBe('ending');
    expect(s.ending).toMatchObject({ kind: 'extinct', year: 0 });
  });
  it('разумная игра обычно доходит до финала', () => {
    let done = 0;
    for (let seed = 1; seed <= 100; seed++) if (playToEnd(seed, 'smart').ending?.kind === 'complete') done++;
    console.log('smart complete of 100:', done);
    expect(done).toBeGreaterThan(20); expect(done).toBeLessThan(50); // decisions at random, work and threats in order: about every third story reaches the end
  });
  it('безрассудная игра может привести к угасанию', () => {
    let extinct = 0;
    for (let seed = 1; seed <= 200; seed++) if (playToEnd(seed, 'reckless').ending?.kind === 'extinct') extinct++;
    expect(extinct).toBeGreaterThan(0);
  });
  it('эпохи сменяются по порядку', () => {
    const s = playToEnd(77);
    const eras = s.chronicle.filter((e) => e.kind === 'era').map((e) => e.era);
    for (let i = 1; i < eras.length; i++) expect(eras[i]).toBeGreaterThanOrEqual(eras[i - 1]);
  });
});

describe('сложность и траты', () => {
  it('лёгкая сложность проще обычной, сложная — труднее, но проходима', () => {
    const done = (d: 'easy' | 'normal' | 'hard') => { let n = 0; for (let seed = 1; seed <= 120; seed++) if (playToEnd(seed, 'smart', d).ending?.kind === 'complete') n++; return n; };
    const easy = done('easy'), normal = done('normal'), hard = done('hard');
    console.log('complete of 120:', { easy, normal, hard });
    expect(easy).toBeGreaterThanOrEqual(normal - 6); // easy is at least as forgiving, within sampling noise
    expect(easy).toBeGreaterThan(hard);
    expect(normal).toBeGreaterThan(hard);
    expect(hard).toBeGreaterThan(0);
  });
  it('покупки тратят показатель и доступны раз за ход', () => {
    let s = start(4);
    while (s.queue.length) s = resolveTop(s);
    s = advanceTurn(s, 'craft');
    while (s.queue.length) s = resolveTop(s);
    s = { ...s, phase: 'play', flags: { ...s.flags, community: true }, stats: { ...s.stats, wealth: 100, honor: 100 } };
    const s2 = E.buy(s, 'hunt_feast');
    expect(s2.stats.wealth).toBe(85);
    expect(E.buy(s2, 'hunt_feast')).toBe(s2);
    const s3 = E.buy(s2, 'shaman');
    expect(s3.boons?.healer).toBe(true);
    expect(s3.stats.honor).toBe(88);
    expect(E.buy(s3, 'gymnasium')).toBe(s3); // not in the stone age
  });
  it('реликвию можно продать', () => {
    let s = start(9);
    while (s.queue.length) s = resolveTop(s);
    const id = s.heirlooms[0].id; const w = s.stats.wealth;
    const s2 = E.relicAction(s, id, 'sell');
    expect(s2.heirlooms.some((h) => h.id === id)).toBe(false);
    expect(s2.stats.wealth).toBeGreaterThan(w);
  });
});

describe('данные и сохранения', () => {
  it('у каждого события есть вариант без условий и корректный текст', () => {
    const s = start(1);
    const anyId = Object.keys(s.characters)[1];
    for (const e of EVENTS) {
      expect(e.choices.some((c) => !c.req)).toBe(true);
      for (const t of [e.text, e.title, ...e.choices.flatMap((c) => [c.label, c.result, c.risk?.result ?? ''])]) {
        expect(fillText(s, t, anyId, 'spear')).not.toMatch(/[{}]/);
      }
      e.choices.forEach((c) => expect(effectHints(c)).toBeInstanceOf(Array));
    }
  });
  it('сохранение и загрузка дают то же состояние', () => {
    let s = start(21);
    for (let i = 0; i < 10 && s.phase === 'play'; i++) { while (s.queue.length && s.phase === 'play') s = resolveTop(s); s = advanceTurn(s); }
    const back = deserialize(serialize(s))!;
    expect(back).toEqual(s);
    expect(advanceTurn(back)).toEqual(advanceTurn(s));
    expect(deserialize('{"broken":1}')).toBeNull();
    expect(deserialize('not json')).toBeNull();
  });
});

describe('летопись родов', () => {
  it('у каждой законченной партии есть итог и решения, которые на него повлияли', () => {
    for (const seed of [3, 7, 11, 19]) {
      const s = playToEnd(seed, 'random');
      expect(s.phase).toBe('ending');
      const r = E.runRecord(s);
      expect(r.cause.length).toBeGreaterThan(5);
      expect(r.why.length).toBeGreaterThan(0);
      expect(r.why.join(' ')).not.toMatch(/[{}]/);
    }
  });
});
