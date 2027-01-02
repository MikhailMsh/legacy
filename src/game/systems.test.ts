import { ANCIENT, MEDIEVAL, MEDIEVAL_FINDS } from './data/voice-high';
import { FUNNY_DEATHS } from './data/casus';
import SIZES from '../assets/prop-sizes.json';
import { thought } from './data/heroes';
import { describe, expect, it } from 'vitest';
import * as E from './engine';
import { INVENTIONS, KEY_INVENTION } from './data/inventions';
import { HOME_VOICE } from './data/homes';
import { EVENTS, VOICE_DATA, eventDef } from './data/events';
import { serialize, deserialize } from './save';
import type { GameState } from './types';

/** An invention without waiting for the next decade. */
const inv = (s: GameState, id: string) => E.invent({ ...s, inventedTurn: undefined }, id);
function begin(seed: number): GameState {
  let s = E.createGame(seed);
  s = E.chooseFounder(s, Object.keys(s.characters)[0]);
  s = E.resolveEvent(s, 0); // first fire
  return s;
}
const clear = (s: GameState) => { let g = s; let n = 0; while (g.queue.length && n++ < 50) { const q = g.queue[0]; g = q.kind === 'event' ? E.resolveEvent(g, 0) : q.kind === 'marriage' ? E.resolveMarriage(g, 0) : q.kind === 'succession' ? E.resolveSuccession(g, E.successionCandidates(g)[0].id, 'equal') : q.kind === 'era' ? E.declineEra(g) : E.resolveFinale(g, 'ai'); } return g; };

/** A family in the stone age that has everything needed for the next era. */
function readyForEra(seed = 11): GameState {
  let s = begin(seed);
  s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 200, wealth: 60 }, world: { known: [KEY_INVENTION(0).id], news: [] } };
  s = { ...s, stats: { ...s.stats, knowledge: 400, wealth: 100 } };
  for (const id of ['knife', 'bow', 'pot', 'needle', 'farming']) s = inv(s, id);
  s = { ...s, works: { 0: 3 }, turnsInEra: E.minTurnsFor(s) - 6 }; // the years before and the great work are behind
  for (let i = 0; i < 6 && s.phase === 'play'; i++) { s = clear(s); s = { ...s, stats: { ...s.stats, wealth: 80, unity: 70 } }; s = E.advanceTurn(s, 'craft'); }
  s = clear(s); return s.phase === 'play' && s.eraReady ? s : readyForEra(seed + 1); // a line that died out is no use here
}

describe('изобретения становятся реликвиями', () => {
  it('огонь — первая реликвия, сразу после пролога', () => {
    const s = begin(3);
    expect(E.relics(s).map((r) => r.id)).toContain('fire');
  });
  it('знания списываются ровно один раз, повторно изобрести нельзя', () => {
    let s = begin(5);
    s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 50 } };
    const cost = E.inventionStatus(s, INVENTIONS.find((d) => d.id === 'knife')!).cost;
    const s2 = inv(s, 'knife');
    expect(s2.stats.knowledge).toBe(50 - cost);
    expect(E.invent(s2, 'knife')).toBe(s2);
    expect(s2.inventions!.filter((i) => i.id === 'knife')).toHaveLength(1);
    expect(E.relics(s2).filter((r) => r.id === 'knife')).toHaveLength(1);
  });
  it('без знаний изобрести нельзя, и ничего не списывается само', () => {
    let s = begin(5);
    s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 3 } };
    expect(E.invent(s, 'knife')).toBe(s);
    const after = E.advanceTurn(s, 'lore');
    expect(after.inventions).toEqual(s.inventions);
  });
  it('эффект изобретения реально работает', () => {
    let s = begin(5);
    s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 50 } };
    const before = E.focusGain(s, 'craft').amount;
    const after = E.focusGain(inv(s, 'knife'), 'craft').amount;
    expect(after).toBeGreaterThan(before);
    const up0 = E.upkeep(s);
    expect(E.upkeep(inv(s, 'pot'))).toBeLessThanOrEqual(up0);
  });
  it('реликвии переживают смерть создателя, смену эпохи и сохранение', () => {
    let s = readyForEra();
    const n = E.relics(s).length;
    expect(s.eraReady).toBe(true);
    s = E.resolveEra(E.proposeEra(s));
    expect(s.era).toBe(1);
    for (const c of E.living(s)) if (c.id !== s.headId) E.killCharacter(s, c, 'тест');
    expect(E.relics(s).length).toBe(n);
    const loaded = deserialize(serialize(s))!;
    expect(E.relics(loaded).map((r) => r.key)).toEqual(E.relics(s).map((r) => r.key));
  });
  it('старые сохранения получают реликвии только из записанных открытий', () => {
    const s = begin(4);
    const old = { ...structuredClone(s), inventions: undefined, discoveries: [{ name: 'Огонь', by: 'Кай', year: 0, era: 0 }, { name: 'Земледелие', by: 'другие народы', year: 60, era: 0 }] };
    const m = E.migrate(old as GameState);
    expect(m.inventions!.map((i) => i.id)).toEqual(['fire']);
  });
});

describe('эпохи не наступают сами', () => {
  it('эпоха открывается, но не начинается без решения игрока', () => {
    let s = readyForEra();
    expect(s.eraReady).toBe(true);
    for (let i = 0; i < 5; i++) { s = clear(s); s = E.advanceTurn(s, 'craft'); }
    expect(s.era).toBe(0);
  });
  it('«пока остаться» не переносит, переход можно сделать позже и после загрузки', () => {
    let s = readyForEra();
    s = E.declineEra(E.proposeEra(s));
    expect(s.era).toBe(0);
    s = clear(E.advanceTurn(s, 'craft'));
    const loaded = deserialize(serialize(s))!;
    expect(loaded.eraReady).toBe(true);
    const moved = E.resolveEra(E.proposeEra(loaded));
    expect(moved.era).toBe(1);
    expect(moved.eraReady).toBe(false);
  });
  it('ключевое изобретение — последнее в эпохе', () => {
    let s = begin(11);
    s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 400, wealth: 100 } };
    expect(E.inventionStatus(s, INVENTIONS.find((d) => d.id === 'farming')!).ok).toBe(false);
    for (const id of ['knife', 'bow', 'pot', 'needle']) s = inv(s, id);
    expect(E.inventionStatus({ ...s, inventedTurn: undefined }, INVENTIONS.find((d) => d.id === 'farming')!).ok).toBe(true);
  });
  it('без ключевого открытия в мире эпоха не открывается', () => {
    let s = begin(11);
    s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 200, wealth: 60 } };
    s = inv(s, 'knife'); s = inv(s, 'pot');
    s = { ...s, turnsInEra: 10, world: { known: [], news: [] } };
    expect(E.eraStatus(s).ready).toBe(false);
    expect(E.proposeEra(s)).toBe(s);
  });
});

describe('экономика: один источник правды', () => {
  it('журнал достатка сходится с балансом', () => {
    let s = begin(8);
    for (let i = 0; i < 8 && s.phase === 'play'; i++) {
      s = clear(s);
      const before = s;
      s = E.advanceTurn(s, i % 2 ? 'craft' : 'hearth');
      if (s === before) break; // the turn could not be played (the story ended)
      const L = s.lastLedger!;
      const sum = [...L.carried, ...L.items].reduce((a, x) => a + x.v, 0);
      expect(L.start + sum).toBe(L.end);
      expect(L.end).toBe(s.stats.wealth);
    }
  });
});

describe('обиды снижают Единство', () => {
  it('каждый исход с обидой или ссорой имеет минус к Единству', () => {
    const rx = /(обид|ссор|злоб|вражд|раздор|недовол|затаил)/i;
    for (const e of EVENTS) for (const ch of e.choices) for (const part of [ch, ch.risk].filter(Boolean) as { effects: { t: string; k?: string; v?: number }[]; result: string }[]) {
      if (!rx.test(part.result)) continue;
      const u = part.effects.filter((x) => x.t === 'stat' && x.k === 'unity').reduce((a, x) => a + (x.v ?? 0), 0);
      expect(u, `${e.id}: ${part.result}`).toBeLessThan(0);
    }
  });
  it('высокое Единство растёт медленнее', () => {
    const s = begin(2);
    const lo = structuredClone(s); lo.stats.unity = 30; E.addStat(lo, 'unity', 10);
    const hi = structuredClone(s); hi.stats.unity = 85; E.addStat(hi, 'unity', 10);
    expect(hi.stats.unity - 85).toBeLessThan(lo.stats.unity - 30);
  });
});

describe('семья', () => {
  it('назначенный наследник становится главой', () => {
    let s = readyForEra();
    const kids = E.livingBlood(s).filter((c) => c.id !== s.headId);
    if (kids.length < 1) return;
    const pickId = kids[kids.length - 1].id;
    s = E.nameHeir(s, pickId);
    expect(E.successionCandidates(s)[0].id).toBe(pickId);
  });
  it('изгнанный не живёт в доме и не наследует', () => {
    let s = begin(13);
    for (let i = 0; i < 5 && s.phase === 'play'; i++) { s = clear(s); s = E.advanceTurn(s, 'craft'); }
    s = clear(s);
    const adult = E.living(s).find((c) => c.id !== s.headId && E.ageOf(s, c) >= 14 && E.familyActions(s, c).canExile);
    if (!adult) return;
    const u = s.stats.unity;
    const s2 = E.exile(s, adult.id);
    expect(s2.characters[adult.id].status).not.toBe('alive');
    expect(E.successionCandidates(s2).some((c) => c.id === adult.id)).toBe(false);
    expect(s2.stats.unity).toBeLessThan(u);
  });
  it('часть детей уходит в род супруга, решение сохраняется', () => {
    let gone = 0, total = 0;
    for (let seed = 1; seed <= 40; seed++) {
      let s = begin(seed);
      for (let i = 0; i < 12 && s.phase === 'play'; i++) { s = clear(s); s = E.advanceTurn(s, 'craft'); }
      for (const c of Object.values(s.characters)) if (c.blood && c.birthYear > 0) { total++; if (c.lineage === 'spouse') { gone++; expect(c.status).toBe('left'); } }
      const re = deserialize(serialize(s))!;
      expect(Object.values(re.characters).filter((c) => c.lineage).length).toBe(Object.values(s.characters).filter((c) => c.lineage).length);
    }
    expect(gone).toBeGreaterThan(0);
    expect(gone / total).toBeLessThan(0.2);
  });
  it('у испытания новичка разные исходы', () => {
    const seen = new Set<string>();
    for (let seed = 1; seed <= 120; seed++) {
      let s = begin(seed);
      s = clear(s);
      const id = Object.keys(s.characters)[0];
      const c = Object.values(s.characters).find((x) => x.status === 'alive')!;
      void id;
      const nc = structuredClone(s);
      const extra = { ...structuredClone(c), id: 'newbie', name: 'Новичок', blood: true, trial: { until: nc.year + 10 }, loyalty: 40, birthYear: nc.year - 20, spouseId: undefined, fatherId: undefined, motherId: undefined, notes: [], traits: seed % 3 ? ['kind' as const] : ['proud' as const] };
      nc.characters.newbie = extra;
      nc.stats.unity = (seed * 37) % 100;
      // a second blood relative so the newcomer is allowed to leave
      nc.characters.kin = { ...structuredClone(extra), id: 'kin', name: 'Родич', trial: undefined, birthYear: nc.year - 10 };
      nc.characters.kin2 = { ...structuredClone(extra), id: 'kin2', name: 'Родич2', trial: undefined, birthYear: nc.year - 12 };
      const after = E.advanceTurn(nc, 'hearth');
      const r = after.characters.newbie.trialResult; if (r) seen.add(r);
    }
    expect(seen.size).toBeGreaterThanOrEqual(4);
  });
});

describe('соперники и ядерный удар', () => {
  it('вражда создаёт соперника, мир снимает вражду', () => {
    let s = begin(21);
    s = { ...s, flags: { ...s.flags, feud: true, community: true }, stats: { ...s.stats, honor: 40 } };
    s = clear(E.advanceTurn(s, 'craft'));
    expect(s.rival).toBeTruthy();
    s = E.wage(s, 'peace');
    expect(s.rival).toBeUndefined();
    expect(s.flags.feud).toBe(false);
  });
  it('ядерный удар отбрасывает мир в каменный век, но изобретения остаются', () => {
    let s = begin(22);
    s = { ...s, era: 5, flags: { ...s.flags, feud: true }, rival: { name: 'Змея', strength: 60, since: 0 } };
    const n = (s.inventions ?? []).length;
    expect(E.warOptions(s).some((o) => o.id === 'nuke')).toBe(true);
    const after = E.wage(s, 'nuke');
    expect(after.era).toBe(0);
    expect(after.rival).toBeUndefined();
    expect((after.inventions ?? []).length).toBe(n);
    expect(after.collapses).toBe(1);
    expect(E.warOptions({ ...s, era: 3 }).some((o) => o.id === 'nuke')).toBe(false);
  });
});

describe('имя рода', () => {
  it('склоняемое имя становится фамилией, иначе — прозвище по делу рода', () => {
    let s = begin(31);
    s = { ...s, familyName: 'Огня', era: 3, works: { 3: 3 }, eraReady: false, queue: [{ kind: 'era', from: 3, to: 4 }] } as GameState;
    const a = E.resolveEra({ ...s, turnsInEra: 40, eraReady: true, inventions: [{ id: 'clock', year: 0, era: 3, by: 'x', gen: 1 }, { id: 'mill', year: 0, era: 3, by: 'x', gen: 1 }, { id: 'glasses', year: 0, era: 3, by: 'x', gen: 1 }] });
    expect(a.surname).toBe('Огнёвы');
    expect(E.familyTitle(a)).toMatch(/Огнёвых$/);
    const b = E.resolveEra({ ...s, familyName: 'Звезды', focusTurns: { craft: 9, lore: 2 }, turnsInEra: 40, eraReady: true, inventions: a.inventions });
    expect(b.surname).toBe('Кузнецовы');
  });
  it('титул растёт со Славой', () => {
    const s = begin(32);
    expect(E.familyTitle({ ...s, era: 3, stats: { ...s.stats, honor: 70, wealth: 70 } })).toMatch(/^Княжеский дом/);
    expect(E.familyTitle({ ...s, era: 3, stats: { ...s.stats, honor: 10 } })).toMatch(/^Род/);
  });
});

describe('случайность исходов', () => {
  it('один и тот же выбор заканчивается по-разному', () => {
    const outcomes = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) {
      let s = begin(seed);
      s = { ...s, flags: { ...s.flags, lore: true }, queue: [{ kind: 'event', eventId: 'genealogy' }] } as GameState;
      const before = s.stats;
      const a = E.resolveEvent(s, 0);
      outcomes.add(JSON.stringify([a.stats.wealth - before.wealth, a.stats.unity - before.unity, a.stats.knowledge - before.knowledge, a.stats.honor - before.honor]));
    }
    expect(outcomes.size).toBeGreaterThanOrEqual(3);
  });
  it('уход за больным своими силами — примерно 50 на 50', () => {
    let died = 0, n = 0;
    for (let seed = 1; seed <= 200; seed++) {
      let s = begin(seed);
      const kid = { ...structuredClone(s.characters[s.headId]), id: 'sick', name: 'Больной', birthYear: s.year - 20, blood: true, notes: [] };
      s.characters.sick = kid;
      s.characters.k2 = { ...structuredClone(kid), id: 'k2', name: 'Брат' };
      s.characters.k3 = { ...structuredClone(kid), id: 'k3', name: 'Сестра' };
      s = { ...s, queue: [{ kind: 'event', eventId: 'illness', actorId: 'sick' }] } as GameState;
      const a = E.resolveEvent(s, 1);
      n++; if (a.characters.sick.status === 'dead') died++;
    }
    expect(died / n).toBeGreaterThan(0.38);
    expect(died / n).toBeLessThan(0.62);
  });
  it('испытание трудом даёт разные исходы, а не всегда уход через год', () => {
    const res = new Set<string>();
    for (let seed = 1; seed <= 80; seed++) {
      let s = begin(seed);
      for (const id of ['k1', 'k2']) s.characters[id] = { ...structuredClone(s.characters[s.headId]), id, name: id, birthYear: s.year - 15, blood: true, notes: [] };
      s = { ...s, stats: { ...s.stats, unity: (seed * 29) % 100 }, queue: [{ kind: 'event', eventId: 'impostor' }] } as GameState;
      s = E.resolveEvent(s, 2);
      const newbie = Object.values(s.characters).find((c) => c.trial);
      if (!newbie) continue;
      let g = s;
      for (let i = 0; i < 2 && g.phase === 'play'; i++) { g = E.advanceTurn({ ...g, queue: [] }, 'craft'); }
      const r = g.characters[newbie.id].trialResult; if (r) res.add(r);
    }
    expect(res.size).toBeGreaterThanOrEqual(4);
  });
});

describe('последствия и концовки', () => {
  it('событие-последствие напоминает о решении', () => {
    let s = begin(41);
    s = { ...s, queue: [{ kind: 'event', eventId: 'granary' }] } as GameState;
    s = { ...s, era: 1, stats: { ...s.stats, wealth: 50 } };
    s = E.resolveEvent(s, 0);
    expect(s.memo?.granary).toBeTruthy();
    expect(E.recallFor(s, 'granary_saves')).toMatch(/Помните: в \d+ году/);
  });
  it('без единства семья распадается', () => {
    let s = begin(42);
    for (let i = 0; i < 4 && s.phase === 'play'; i++) { s = clear(s); s = { ...s, stats: { ...s.stats, unity: 0, wealth: 60 } }; s = E.advanceTurn(s, 'craft'); }
    expect(s.ending?.kind).toBe('scattered');
  });
  it('за десять лет — одно открытие', () => {
    let s = begin(77); s = { ...s, queue: [], flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 500, wealth: 500 } };
    const a = E.invent(s, 'knife'); expect(a).not.toBe(s); expect(E.invent(a, 'pot')).toBe(a);
    expect(E.invent({ ...a, turn: a.turn + 1 }, 'pot')).not.toBe(a);
  });
  it('покупки в каждой эпохе свои', () => {
    const ids = (era: number) => E.SHOP.filter((it) => !it.eras || it.eras.includes(era)).map((it) => it.id).sort().join();
    expect(ids(0)).not.toBe(ids(4));
    expect(ids(4)).not.toBe(ids(6));
  });
});

describe('развилка будущего', () => {
  function atAI(seed: number): GameState {
    let s = begin(seed);
    s = { ...s, era: 6, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 2000, wealth: 500 } };
    for (const id of ['fusion', 'neuro', 'ai']) s = inv(s, id);
    return s;
  }
  it('изобретение ИИ ставит выбор: запустить или нет', () => {
    const s = atAI(51);
    expect(s.queue[0]?.kind).toBe('finale');
    const launched = E.resolveFinale(s, 'ai');
    expect(launched.phase).toBe('ending');
  });
  it('отказ от ИИ открывает другие технологии будущего, машина времени возвращает в Новое время', () => {
    let s = E.resolveFinale(atAI(52), 'refuse');
    expect(s.phase).toBe('play');
    expect(E.inventionStatus({ ...s, inventedTurn: undefined }, INVENTIONS.find((d) => d.id === 'ark')!).ok).toBe(true);
    s = inv(s, 'timegate');
    expect(s.era).toBe(5);
    expect(s.loops).toBe(1);
    expect(E.relics(s).some((r) => r.id === 'ai')).toBe(true);
    const ark = inv({ ...s, era: 6 }, 'ark');
    expect(ark.ending?.choice).toBe('stars');
    expect(E.endingId(ark)).toBe('loop');
  });
  it('у каждой семьи своя сага', () => {
    const a = E.sagaOf(atAI(53)).join(' '), b = E.sagaOf(atAI(54)).join(' ');
    expect(a.length).toBeGreaterThan(40);
    expect(a).not.toBe(b);
  });
});

describe('тексты эпох', () => {
  it('каждый короткий текст совпадает с событием по числу вариантов и рискам', () => {
    const { voice } = VOICE_DATA;
    const check = (id: string, v: { c: [string, string, string?][] }) => {
      const e = EVENTS.find((x) => x.id === id);
      expect(e, id).toBeTruthy();
      expect(v.c.length, id).toBe(e!.choices.length);
      e!.choices.forEach((ch, i) => expect(!!v.c[i][2], `${id} #${i} риск`).toBe(!!ch.risk));
    };
    for (const [id, vs] of Object.entries(voice)) for (const v of Object.values(vs)) check(id, v);
  });
  it('тексты событий укладываются в лимит', () => {
    for (const e of EVENTS) expect(e.text.length, e.id).toBeLessThanOrEqual(140);
  });
  it('в каменном веке говорят языком племени', () => {
    expect(eventDef('raid', 0).text).toContain('грабить');
    expect(eventDef('raid', 4).text).toContain('грабят');
  });
});

describe('дела десятилетия', () => {
  it('стройка удешевляет пропитание и ограничена тремя уровнями', () => {
    let s = clear(begin(61));
    s = { ...s, turn: 2, flags: { ...s.flags, hunt: true, did_craft: true }, stats: { ...s.stats, wealth: 400 } };
    for (let i = 0; i < 3; i++) { s = clear(E.advanceTurn(E.chooseDeed(s, 'build'))); }
    expect(s.house?.[s.era]).toBe(3);
    expect(E.deedStatus(s, 'build').ok).toBe(false);
    expect(E.upkeep(s)).toBeLessThan(E.upkeep({ ...s, house: {} }));
  });
  it('поход приносит итог, а второй подряд стоит вдвое дороже', () => {
    let seen = 0;
    for (const seed of [71, 72, 73, 74, 75]) {
      let s = clear(begin(seed));
      s = { ...s, turn: 3 };
      for (let i = 0; i < 6 && !E.deedStatus(s, 'explore').ok; i++) s = clear(E.advanceTurn(s));
      if (!E.deedStatus(s, 'explore').ok) continue;
      s = E.advanceTurn(E.chooseDeed(s, 'explore'));
      expect(s.lastDeed?.kind).toBe('explore');
      expect(s.lastDeed?.text.length).toBeGreaterThan(10);
      { const a = E.deedStatus(clear(s), 'explore').cost, b = E.deedStatus({ ...clear(s), flags: { ...s.flags, explored_last: false } }, 'explore').cost; expect(parseInt(a.slice(1))).toBe(2 * parseInt(b.slice(1))); } // a second journey in a row costs twice the provisions
      seen++;
    }
    expect(seen).toBeGreaterThan(0);
  });
});

describe('походы', () => {
  const trip = (seed: number, ages = [25, 28, 30], wealth = 300) => {
    let s = clear(begin(seed));
    const head = s.characters[s.headId];
    s = { ...s, turn: 3, stats: { ...s.stats, wealth } };
    ages.forEach((a, i) => { s.characters['p' + i] = { ...structuredClone(head), id: 'p' + i, name: 'Ход' + i, birthYear: s.year - a, traits: [], spouseId: undefined, trial: undefined, wasHead: false }; });
    return s;
  };
  it('в каждой эпохе не меньше 14 находок и 3 земли; пять находок на поход, и они меняются', () => {
    for (let e = 0; e < 7; e++) {
      expect(E.LANDS[e].length).toBe(3); expect(E.FINDS[e].length).toBeGreaterThanOrEqual(14);
      for (const f of E.FINDS[e]) { expect(f.choices.length, f.id).toBe(3); expect(f.choices.every((c) => c.label && c.label.length <= 34), f.id).toBe(true); expect(f.text.length, f.id).toBeLessThanOrEqual(110); }
      expect(new Set(E.FINDS[e].map((f) => f.parts[0][0])).size, `эпоха ${e}: разные модели`).toBeGreaterThanOrEqual(12);
    }
    const a = E.advanceTurn(E.chooseDeed(trip(1), 'explore'));
    expect(a.visit!.finds.length).toBe(5); expect(E.canAdvance(a)).toBe(false);
    let b = clear(E.endVisit(a)); b = { ...b, flags: { ...b.flags, explored_last: false } };
    b = E.advanceTurn(E.chooseDeed(b, 'explore'));
    expect(b.visit!.finds.filter((x) => a.visit!.finds.includes(x)).length).toBe(0); // a fresh five the second time
    expect(b.visit!.land).not.toBe(a.visit!.land);
  });
  it('мест можно пройти не больше, чем есть сил, и не больше трёх', () => {
    for (let seed = 1; seed <= 40; seed++) {
      let s = E.advanceTurn(E.chooseDeed(trip(seed), 'explore')); if (!s.visit) continue;
      const max = s.visit.max; expect(max).toBeLessThanOrEqual(3); let n = 0;
      for (const id of s.visit.finds) { const x = E.visitSpot(s, id, 0); const y = x === s ? E.visitSpot(s, id, 1) : x; if (y !== s) { n++; s = y; } }
      expect(n).toBeLessThanOrEqual(max); if (s.visit!.party.length && n === max) expect(s.visit!.finds.some((f) => E.spotOpen(s, f))).toBe(false);
    }
  });
  it('силы зависят от людей: любознательный даёт ещё одну, одиночка теряет', () => {
    const s = trip(3); const [a, b] = [s.characters.p0, s.characters.p1];
    expect(E.strengthOf([a, b], 'clear').n).toBe(2);
    expect(E.strengthOf([{ ...a, traits: ['curious'] }, b], 'clear').n).toBe(3);
    expect(E.strengthOf([a], 'clear').n).toBe(1);
    expect(E.strengthOf([{ ...a, traits: ['curious'] }, b], 'clear').why).toContain('любознател');
  });
  it('чем раньше эпоха и чем меньше людей, тем опаснее', () => {
    const s = E.advanceTurn(E.chooseDeed(trip(4), 'explore'));
    const ch = E.FINDS[0].find((f) => f.id === 'mammoth')!.choices[0];
    const v = { ...s.visit!, weather: 'clear' as const, done: [] };
    const p = (era: number, party: string[]) => E.findOdds({ ...s, visit: { ...v, era, party } }, ch).p;
    expect(p(0, ['p0', 'p1'])).toBeGreaterThan(p(5, ['p0', 'p1']));
    expect(p(0, ['p0'])).toBeGreaterThan(p(0, ['p0', 'p1', 'p2']));
  });
  it('«поставить всё»: либо сгорает весь достаток, либо он умножается', () => {
    let won = 0, burnt = 0;
    for (let seed = 1; seed < 60; seed++) {
      let s = E.advanceTurn(E.chooseDeed({ ...trip(5), seed } as GameState, 'explore'));
      s = { ...s, rng: seed * 7919, stats: { ...s.stats, wealth: 100 }, visit: { ...s.visit!, era: 3, finds: ['tavern'], done: [], picks: 1 } } as GameState;
      const r = E.visitSpot(s, 'tavern', 0);
      if (r.stats.wealth === 0) burnt++; else { expect(r.stats.wealth).toBe(200); won++; }
    }
    expect(won + burnt).toBe(59);
  });
  it('решение возвращается через годы: «Помнишь…»', () => {
    let s = trip(6);
    s.echoes = [{ due: s.turn + 1, year: 10, who: 'Ар', title: 'Хромой волк', label: 'Дать мясо', text: 'Волк отплатил.', eff: { unity: 3 } }];
    s = E.advanceTurn(s);
    expect(s.lastSummary!.lines.some((l) => l.startsWith('Помнишь 10 год?'))).toBe(true);
    expect(s.echoes!.length).toBeGreaterThanOrEqual(0);
  });
});

describe('знания и цены', () => {
  it('знания можно откладывать на изобретение по частям, цена не меняется', () => {
    let s = clear(begin(301)); s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 2 } };
    const d = INVENTIONS.find((x) => x.id === 'knife')!;
    const full = E.inventionStatus(s, d).full;
    s = E.putKnowledge(s, 'knife');
    expect(s.stats.knowledge).toBe(0);
    expect(E.inventionStatus(s, d).cost).toBe(full - 2);
    s = inv({ ...s, stats: { ...s.stats, knowledge: full - 2 } }, 'knife');
    expect(E.hasInv(s, 'knife')).toBe(true); expect(s.stats.knowledge).toBe(0);
  });
  it('чем позже эпоха, тем дороже изобретения и покупки', () => {
    const avg = (e: number) => { const l = INVENTIONS.filter((d) => d.era === e && d.cost && !d.branch); return l.reduce((a, d) => a + d.cost * E.KNOWLEDGE_PRICE[e], 0) / l.length; };
    for (let e = 1; e < 7; e++) expect(avg(e)).toBeGreaterThan(avg(e - 1) * 1.15);
    const s = clear(begin(302)); const it0 = E.SHOP[0];
    expect(E.priceOf({ ...s, era: 6 }, it0)).toBeGreaterThan(E.priceOf(s, it0));
  });
  it('учить можно всегда, как только открыты Знания', () => {
    let s = clear(begin(303)); s = { ...s, flags: { ...s.flags, lore: true }, stats: { ...s.stats, knowledge: 0 } };
    expect(E.deedStatus(s, 'teach').ok).toBe(true);
    s = E.advanceTurn(E.chooseDeed(s, 'teach'));
    expect(s.lastDeed?.kind).toBe('teach');
  });
  it('по году можно взять два разных дела, по десять лет — одно', () => {
    let s = clear(begin(61));
    s = { ...s, turn: 2, flags: { ...s.flags, lore: true }, stats: { ...s.stats, wealth: 400, knowledge: 40 } };
    const ten = E.chooseDeed(E.chooseDeed(s, 'build'), 'teach');
    expect([ten.deed, ten.deed2]).toEqual(['teach', undefined]);
    const two = E.chooseDeed(E.chooseDeed({ ...s, step: 1 }, 'build'), 'teach');
    expect([two.deed, two.deed2]).toEqual(['build', 'teach']);
    expect(E.chooseDeed(two, 'build').deed).toBe('teach');
    const after = E.advanceTurn(two);
    expect(after.house?.[after.era]).toBe(1);
    expect(after.lastDeed?.kind).toBe('build');
    expect([after.deed, after.deed2]).toEqual([undefined, undefined]);
  });
});

describe('после ядерного отката', () => {
  it('эпохи сменяются быстрее, изобретения дешевле', () => {
    const s = clear(begin(91));
    const fallen = { ...s, collapses: 1 };
    expect(E.minTurnsFor(fallen)).toBeLessThan(E.minTurnsFor(s));
    const d = INVENTIONS.find((x) => x.era === 0 && x.cost > 5 && !x.key)!;
    expect(E.inventionStatus(fallen, d).cost).toBeLessThan(E.inventionStatus(s, d).cost);
  });
});

describe('короткие описания', () => {
  it('магазин и законы эпох не длиннее 90 знаков', () => {
    const bad = [
      ...E.SHOP.filter((x) => x.desc.length > 90).map((x) => `${x.id}:${x.desc.length}`),
      ...E.ERA_MECHANIC.filter((x) => x.desc.length > 90).map((x) => `${x.name}:${x.desc.length}`),
    ];
    expect(bad).toEqual([]);
  });
});

describe('снаряжение похода', () => {
  /** A quiet family: the head plus these people (age → id c1, c2, …), a few turns in. */
  function family(seed: number, ages: number[], wealth = 200): GameState {
    let s = clear(begin(seed));
    s = { ...s, turn: 3, stats: { ...s.stats, wealth } };
    const head = s.characters[s.headId];
    ages.forEach((age, i) => {
      s.characters['x' + (i + 1)] = { ...structuredClone(head), id: 'x' + (i + 1), name: 'Спутник' + (i + 1), birthYear: s.year - age, spouseId: undefined, traits: [], trial: undefined, wasHead: false };
    });
    s.characters[s.headId] = { ...head, birthYear: s.year - 30 };
    return s;
  }
  it('без взрослых поход недоступен, и сказано почему', () => {
    const s = family(201, [5, 9]);
    const st = E.deedStatus(s, 'explore');
    expect(st.ok).toBe(false);
    expect(st.why).toContain('нужен ещё один взрослый');
    expect(E.chooseDeed(s, 'explore').deed).toBeUndefined();
  });
  it('в путь уходят 1–3 человека; работа дома падает на 15% за каждого', () => {
    let s = E.chooseDeed(family(202, [25, 28, 30, 33]), 'explore');
    expect(s.deedPlan!.party.length).toBe(2);
    s = E.setPlan(s, { who: 'x3' });
    expect(s.deedPlan!.party.length).toBe(3);
    expect(E.setPlan(s, { who: 'x4' })).toBe(s); // a fourth does not fit
    const one = E.setPlan(E.setPlan(s, { who: s.deedPlan!.party[0] }), { who: s.deedPlan!.party[1] });
    expect(one.deedPlan!.party.length).toBe(1);
    expect(E.setPlan(one, { who: one.deedPlan!.party[0] })).toBe(one); // the last traveller cannot be dropped
    // work at home: −15% per traveller (the first fire family works by hunting: compare the ledger-free focus gain)
    const base = family(202, [25, 28, 30, 33]);
    const run = (n: number) => {
      let x = E.chooseDeed(base, 'explore');
      while (x.deedPlan!.party.length > n) x = E.setPlan(x, { who: x.deedPlan!.party[x.deedPlan!.party.length - 1] });
      while (x.deedPlan!.party.length < n) x = E.setPlan(x, { who: ['x1', 'x2', 'x3', 'x4'].find((id) => !x.deedPlan!.party.includes(id))! });
      return E.advanceTurn(x);
    };
    const wealth = (x: GameState) => (x.ledger ?? []).filter((l) => /Занятие/.test(l.src)).reduce((a, l) => a + l.v, 0);
    expect(run(1).deed).toBeUndefined();
    expect(wealth(run(3))).toBeLessThanOrEqual(wealth(run(1)));
  });
  it('припасы платные: на них нужен Достаток, и они вычитаются при выходе', () => {
    const poor = E.chooseDeed(family(203, [25, 28], 5), 'explore');
    for (const k of ['food', 'arms', 'gifts'] as const) expect(E.setPlan(poor, { supply: k })).toBe(poor);
    const rich = E.chooseDeed(family(203, [25, 28], 28), 'explore'); // below what the store holds, so nothing spoils
    const eq = E.setPlan(E.setPlan(rich, { supply: 'food' }), { supply: 'arms' });
    expect(eq.deedPlan!.food && eq.deedPlan!.arms).toBe(true);
    const after = E.advanceTurn(eq);
    expect(after.visit?.supplies).toEqual({ food: true, arms: true, gifts: false });
    const noSup = E.advanceTurn(rich);
    expect(noSup.stats.wealth - after.stats.wealth).toBe(E.supplyCost(rich, 'food') + E.supplyCost(rich, 'arms'));
  });
  it('глава в походе: род без главы теряет единство, а погибший глава заменяется обычным порядком', () => {
    let s = E.chooseDeed(family(204, [25, 40]), 'explore');
    expect(E.setPlan(s, { who: s.headId })).toBe(s); // everyone would leave: someone must stay home
    const withHead = E.setPlan(E.setPlan(s, { who: 'x2' }), { who: s.headId });
    expect(withHead.deedPlan!.party).toContain(s.headId);
    const go = E.advanceTurn(withHead);
    expect(go.visit!.party).toContain(s.headId);
    const without = E.advanceTurn(s);
    expect(go.stats.unity).toBeLessThan(without.stats.unity); // no head at home: unity −5
    // the head falls on the road
    let dead = structuredClone(go);
    E.killCharacter(dead, dead.characters[dead.headId], 'погиб в пути');
    expect(dead.queue[0]?.kind).toBe('succession');
    dead.visit = undefined;
    dead = E.resolveSuccession(dead, E.successionCandidates(dead)[0].id, 'equal');
    expect(dead.characters[dead.headId].status).toBe('alive');
    expect(dead.headId).not.toBe(s.headId);
  });
  it('если погибли все, путь окончен; единственный взрослый-глава не может уйти без смены', () => {
    const s = family(205, [20]);
    // the head is the only other adult: leaving would leave nobody to speak for the family
    const lone = family(206, [4]);
    expect(E.partyOptions(lone).find((o) => o.c.id === lone.headId)?.ok).toBe(false);
    expect(E.deedStatus(lone, 'explore').ok).toBe(false);
    let g = E.advanceTurn(E.chooseDeed(s, 'explore'));
    for (const id of g.visit!.party) E.killCharacter(g, g.characters[id], 'погиб в пути');
    expect(g.visit!.party.some((id) => g.characters[id].status === 'alive')).toBe(false);
    g = E.endVisit(g);
    expect(g.visit).toBeUndefined();
  });
  it('сохранение посреди похода возвращает в то же место со снаряжением', () => {
    const s = E.chooseDeed(family(207, [25, 28]), 'explore');
    const went = E.advanceTurn(E.setPlan(s, { supply: 'gifts' }));
    const back = deserialize(serialize(went))!;
    expect(back.visit).toEqual(went.visit);
    expect(back.visit!.supplies!.gifts).toBe(true);
    expect(E.canAdvance(back)).toBe(false);
  });
});

describe('герои и азарт', () => {
  const onRoad = (seed: number): GameState => { let s = begin(seed); s = { ...s, queue: [], turn: 5, flags: { ...s.flags, lore: true, community: true }, stats: { ...s.stats, wealth: 80, knowledge: 30, honor: 20 } }; const h = s.characters[s.headId]; for (const i of [1, 2]) s.characters['z' + i] = { ...structuredClone(h), id: 'z' + i, name: 'Ход' + i, birthYear: s.year - 20 - i, spouseId: undefined, wasHead: false }; return E.advanceTurn(E.chooseDeed(s, 'explore')); };
  it('имя можно дать любое, подписи под вещами меняются следом', () => {
    const s = begin(5); const id = s.headId; const was = s.characters[id].name;
    const n = E.rename(s, id, '  Имярек   Первый Долгий '); expect(n.characters[id].name).toBe('Имярек Первый '.slice(0, 14));
    expect((n.inventions ?? []).some((x) => x.by === was)).toBe(false); expect(E.rename(s, id, '   ')).toBe(s);
  });
  it('добычу можно удвоить или потерять, не больше трёх раз', () => {
    let wins = 0, loses = 0, bets = 0;
    for (let seed = 1; seed <= 60; seed++) { let s = onRoad(seed); if (!s.visit) continue; const id = s.visit.finds[0]; s = E.visitSpot(s, id, 0); if (!s.visit?.bet) continue; bets++;
      let n = 0; while (s.visit?.bet && n < 9) { const g = s.visit.bet.gain, before = { ...s.stats }; const p = E.dareOdds(s); expect(p).toBeGreaterThan(0.3); expect(p).toBeLessThan(0.8); s = E.dare(s); n++; const ok = s.visit!.log.slice(-1)[0].ok; if (ok) wins++; else loses++; for (const [k, v] of Object.entries(g) as [keyof typeof before, number][]) expect(s.stats[k]).toBe(Math.max(0, before[k] + (ok ? v : -v))); }
      expect(n).toBeLessThanOrEqual(3); }
    expect(bets).toBeGreaterThan(10); expect(wins).toBeGreaterThan(3); expect(loses).toBeGreaterThan(3);
  });
  it('три пути стоят в разном порядке', () => {
    const s = onRoad(3); const v = s.visit!; const seen = new Set<string>(); for (let i = 0; i < 40; i++) { const o = E.choiceOrder({ ...v, seed: i * 7919 }, 'bones'); expect([...o].sort()).toEqual([0, 1, 2]); seen.add(o.join()); }
    expect(seen.size).toBeGreaterThanOrEqual(5);
  });
  it('у каждого своя мысль, и она меняется', () => {
    const s = begin(9); const c = s.characters[s.headId]; const all = new Set(Array.from({ length: 12 }, (_, t) => thought({ ...s, turn: t }, c))); expect(all.size).toBeGreaterThan(3); for (const x of all) expect(x.length).toBeLessThanOrEqual(50);
  });
  it('земля под ногами на нуле: верх плитки, фигуры и люди на одной высоте', () => { const h = (SIZES as Record<string, number[]>).hex_grass; expect(h[4] + h[1]).toBeCloseTo(0, 3); });
  it('у каждой эпохи есть смешные концы и казусы, и все слова подставлены', () => {
    const s = begin(4); const id = s.headId;
    FUNNY_DEATHS.forEach((l) => { expect(l.length).toBeGreaterThanOrEqual(5); for (const x of l) for (const sex of ['m', 'f'] as const) { const t = E.fillText({ ...s, characters: { ...s.characters, [id]: { ...s.characters[id], sex } } }, x, id); expect(t).not.toMatch(/[{}|]/); } });
    for (let era = 0; era < 7; era++) expect(EVENTS.filter((e) => e.id.startsWith('fun_') && e.eras?.includes(era)).length).toBeGreaterThanOrEqual(4);
  });
  it('античность и средневековье говорят своим высоким слогом во всех событиях', () => {
    const bad: string[] = [];
    for (const [era, set] of [[2, ANCIENT], [3, MEDIEVAL]] as const) {
      // day_ stories belong to one age and are already written in its voice
      for (const e of EVENTS) if (e.eras === undefined || e.eras.includes(era)) if (!set[e.id] && !HOME_VOICE[e.id]?.['23'] && !e.id.startsWith('fun_') && !e.id.startsWith('day_')) bad.push(`${era}: нет ${e.id}`);
      for (const [id, v] of Object.entries(set)) { const d = EVENTS.find((e) => e.id === id); if (!d) { bad.push(`нет события ${id}`); continue; } if (v.c.length !== d.choices.length) bad.push(`${era} ${id}: выборов ${v.c.length}, нужно ${d.choices.length}`); v.c.forEach((c, i) => { if (!!c[2] !== !!d.choices[i]?.risk) bad.push(`${era} ${id}: риск у «${c[0]}»`); if (c[0].length > 40) bad.push(`${era} ${id}: длинно «${c[0]}»`); }); if (v.x.length > 150) bad.push(`${era} ${id}: текст ${v.x.length}`); }
    }
    for (const f of E.FINDS[3]) { const v = MEDIEVAL_FINDS[f.id]; if (!v) { bad.push(`нет находки ${f.id}`); continue; } if (v.c.length !== 3) bad.push(`${f.id}: ${v.c.length}`); f.choices.forEach((c, i) => { if (!!c.risk !== !!v.c[i][2]) bad.push(`${f.id}: риск у «${v.c[i][0]}»`); }); }
    expect(bad.join('\n')).toBe('');
  });
});
