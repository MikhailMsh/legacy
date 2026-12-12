import { describe, expect, it } from 'vitest';
import {
  advanceTurn, ageOf, chooseFounder, choiceAvailable, createGame, fillText, interact, killCharacter, living, livingBlood,
  resolveEra, resolveEvent, resolveFinale, resolveMarriage, resolveSuccession, successionCandidates, rand, effectHints,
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

/** Resolve whatever is on top of the queue using deterministic pseudo-random picks. */
function resolveTop(s: GameState, policy: 'random' | 'reckless' = 'random'): GameState {
  const top = s.queue[0];
  const r = rand(s);
  switch (top.kind) {
    case 'event': {
      const def = EVENT_MAP[top.eventId];
      const avail = def.choices.map((c, i) => [c, i] as const).filter(([c]) => choiceAvailable(s, c).ok);
      expect(avail.length).toBeGreaterThan(0);
      const pickI = policy === 'reckless' ? (avail.find(([c]) => c.risk)?.[1] ?? avail[0][1]) : avail[Math.floor(r * avail.length)][1];
      return resolveEvent(s, pickI);
    }
    case 'marriage': return resolveMarriage(s, policy === 'reckless' ? null : r < 0.85 ? 0 : null);
    case 'succession': {
      const c = successionCandidates(s);
      expect(c.length).toBeGreaterThan(0);
      return resolveSuccession(s, c[0].id, (['heir', 'equal', 'community'] as const)[Math.floor(r * 3)]);
    }
    case 'era': return resolveEra(s);
    case 'finale': return resolveFinale(s, 'stars');
  }
}

function playToEnd(seed: number, policy: 'random' | 'reckless' = 'random') {
  let s = start(seed);
  let steps = 0;
  while (s.phase === 'play' && steps++ < 2000) {
    if (s.queue.length) s = resolveTop(s, policy);
    else s = advanceTurn(s, policy === 'reckless' ? 'craft' : FOCUS_ORDER[s.turn % 4]);
    if (s.phase === 'play' && !s.queue.some((q) => q.kind === 'succession')) {
      const h = s.characters[s.headId];
      expect(h.status).toBe('alive');
      expect(h.blood).toBe(true);
    }
  }
  return s;
}

describe('новая игра', () => {
  it('создаёт семью из пяти человек с главой и реликвией', () => {
    const s = createGame(42);
    expect(Object.keys(s.characters)).toHaveLength(5);
    expect(s.phase).toBe('setup');
    expect(s.heirlooms[0].id).toBe('spear');
    const kids = Object.values(s.characters).filter((c) => c.generation === 2);
    expect(kids).toHaveLength(2);
    kids.forEach((k) => expect(ageOf(s, k)).toBeLessThan(14));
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
  it('ход добавляет 5 лет и применяет занятие', () => {
    let s = start(5);
    s = resolveTop(s);
    while (s.queue.length) s = resolveTop(s);
    const k0 = s.stats.knowledge;
    const s2 = advanceTurn(s, 'lore');
    expect(s2.year).toBe(s.year + 5);
    expect(s2.turn).toBe(s.turn + 1);
    expect(s2.stats.knowledge).toBeGreaterThan(k0 + 6);
    expect(s2.lastSummary?.lines.length).toBeGreaterThan(0);
  });
  it('нельзя пропустить ход с нерешённым событием', () => {
    const s = start(5);
    expect(s.queue.length).toBe(1);
    expect(advanceTurn(s)).toBe(s);
  });
  it('персонажи стареют, а личное взаимодействие доступно раз в ход', () => {
    let s = start(9);
    while (s.queue.length) s = resolveTop(s);
    const kid = living(s).find((c) => ageOf(s, c) < 14)!;
    const a0 = ageOf(s, kid);
    const s1 = interact(s, kid.id);
    expect(s1.interactedThisTurn).toBe(true);
    expect(interact(s1, kid.id)).toBe(s1);
    const s2 = advanceTurn(s1);
    if (s2.characters[kid.id].status === 'alive') expect(ageOf(s2, s2.characters[kid.id])).toBe(a0 + 5);
    expect(s2.interactedThisTurn).toBe(false);
  });
});

describe('рождение, смерть, наследование', () => {
  it('смерть главы требует выбора наследника, а наследник становится главой', () => {
    let s = start(11);
    while (s.queue.length) s = resolveTop(s);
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

describe('полное прохождение', () => {
  it('каждая партия завершается (финал или угасание) без тупиков', () => {
    const kinds = { complete: 0, extinct: 0 };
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
    expect(kinds.complete).toBeGreaterThan(200);
    expect(maxTurns).toBeLessThanOrEqual(ERAS.length * MAX_TURNS_IN_ERA + 3);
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

describe('данные и сохранения', () => {
  it('у каждого события есть вариант без условий и корректный текст', () => {
    const s = start(1);
    const anyId = Object.keys(s.characters)[1];
    for (const e of EVENTS) {
      expect(e.choices.some((c) => !c.req && !c.effects.some((x) => x.t === 'stat' && x.k === 'wealth' && x.v < -4))).toBe(true);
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
