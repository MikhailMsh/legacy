import { describe, expect, it } from 'vitest';
import ERA_PROPS from '../assets/era-props.json';
import { EARNED, BUILD } from './earned';

const map = ERA_PROPS as Record<string, number[]>;
const files = new Set(Object.keys(import.meta.glob('../assets/props/*.glb')).map((k) => k.split('/').pop()!.replace('.glb', '')));

describe('файлы моделей по эпохам', () => {
  it('в списке только настоящие модели и эпохи 1–6: каменный век всегда в главном', () => {
    for (const [n, eras] of Object.entries(map)) { expect(files.has(n), n).toBe(true); for (const e of eras) expect(e >= 1 && e <= 6, n).toBe(true); }
  });
  it('вещь, появляющаяся в доме, лежит в главном или в файле своей эпохи', () => {
    for (let e = 0; e < 7; e++) for (const x of [...(EARNED[e] ?? []), ...(BUILD[e] ?? [])]) if (x.n in map) expect(map[x.n], `${x.n}, эпоха ${e}`).toContain(e);
  });
});
