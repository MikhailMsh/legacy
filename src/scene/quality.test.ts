import { afterEach, describe, expect, it, vi } from 'vitest';
import { asQuality, QUALITY, QUALITY_NAMES, sharpness } from './quality';
import { DEFAULT_SETTINGS, loadSettings } from '../game/save';

afterEach(() => vi.unstubAllGlobals());
const stored = (raw: string) => vi.stubGlobal('localStorage', { getItem: () => raw, setItem: () => {}, removeItem: () => {} });

describe('уровни качества', () => {
  it('таблица: три уровня, каждый не тяжелее предыдущего', () => {
    expect(QUALITY.high).toMatchObject({ dpr: 2, shadows: true, shadowSize: 2048, mirrors: true, wind: true });
    expect(QUALITY.mid).toMatchObject({ dpr: 1.25, shadows: true, shadowSize: 1024, mirrors: false });
    expect(QUALITY.low).toMatchObject({ dpr: 1, shadows: false, mirrors: false, wind: false });
    expect(Object.values(QUALITY_NAMES)).toEqual(['Красивая', 'Средняя', 'Быстрая']);
  });
  it('резкость не выше экрана', () => {
    expect([sharpness('high', 3), sharpness('mid', 2), sharpness('low', 2), sharpness('high', 1), sharpness('mid', 0)]).toEqual([2, 1.25, 1, 1, 1]);
  });
  it('старые настройки high и low открываются как были', () => {
    for (const q of ['high', 'mid', 'low'] as const) { stored(JSON.stringify({ quality: q, music: 0.2 })); expect(loadSettings()).toMatchObject({ quality: q, music: 0.2 }); }
  });
  it('нет настройки или она испорчена — красивая', () => {
    stored('{"music":0.1}'); expect(loadSettings().quality).toBe(DEFAULT_SETTINGS.quality);
    stored('{"quality":"ultra"}'); expect(loadSettings().quality).toBe('high');
    expect(asQuality(undefined)).toBe('high');
  });
});
