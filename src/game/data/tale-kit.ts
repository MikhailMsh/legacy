// The words of which stories are made: short helpers shared by the files of tales.
import type { Effect, GameEventDef, GameState, HeirloomId, StatKey, TraitId } from '../types';

const S = (k: StatKey, v: number): Effect => ({ t: 'stat', k, v });
export const W = (v: number) => S('wealth', v), K = (v: number) => S('knowledge', v), H = (v: number) => S('honor', v), U = (v: number) => S('unity', v);
export const L = (v: number): Effect => ({ t: 'loyalty', who: 'actor', v });
export const TR = (id: TraitId): Effect => ({ t: 'trait', who: 'actor', id });
export const HL = (id: HeirloomId): Effect => ({ t: 'heirloom', id });
export const DIE = (cause: string, who: 'actor' | 'random' = 'actor'): Effect => ({ t: 'death', who, cause });
export type Ch = GameEventDef['choices'][number];
/** A choice: label, result, effects, and a risk [chance, its name, what happens then, effects instead]. */
export const c = (label: string, result: string, effects: Effect[], risk?: [number, string, string, Effect[]]): Ch => ({ label, result, effects, ...(risk ? { risk: { p: risk[0], label: risk[1], result: risk[2], effects: risk[3] } } : {}) });
const home = (s: GameState) => Object.values(s.characters).filter((x) => x.status === 'alive').length > 1;
/** A story of one age. */
export const d = (era: number, id: string, title: string, text: string, actor: GameEventDef['actor'], ...choices: Ch[]): GameEventDef => ({ id: 'day_' + id, eras: [era], weight: 1, cond: home, title, text, actor, choices });

/** Where a choice of a saga leads: 'a' or 'b' names the next chapter; nothing ends the saga here. */
export const to = (next: 'a' | 'b', ch: Ch): Ch & { to?: 'a' | 'b' } => ({ ...ch, to: next });
interface Chapter { key: '1' | '2a' | '2b' | '3a' | '3b'; title: string; text: string; choices: (Ch & { to?: 'a' | 'b' })[] }
export const ch = (key: Chapter['key'], title: string, text: string, ...choices: Chapter['choices']): Chapter => ({ key, title, text, choices });
/** A story in three parts: what was decided in one comes back years later in the next. Flags `sg_<saga>_<chapter>` remember the way. */
export const saga = (era: number, id: string, ...chapters: Chapter[]): GameEventDef[] => chapters.map((x) => {
  const n = +x.key[0], mine = `sg_${id}_${x.key}`;
  const mark = (q: Chapter['choices'][number]): Ch => { const { to: next, ...rest } = q; const on: Effect[] = next ? [{ t: 'flag', id: `sg_${id}_${n + 1}${next}`, on: true }] : []; return { ...rest, effects: [...rest.effects, ...on], ...(rest.risk ? { risk: { ...rest.risk, effects: [...rest.risk.effects, ...on] } } : {}) }; };
  return { id: 'day_' + mine, eras: [era], weight: n === 1 ? 1.2 : 0, once: true, cond: (s: GameState) => home(s) && (n === 1 || !!s.flags[mine]), title: x.title, text: x.text, choices: x.choices.map(mark) };
});
