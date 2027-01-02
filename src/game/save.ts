import type { Difficulty } from './types';
import type { GameState } from './types';
import { SAVE_VERSION, migrate } from './engine';
import { asQuality, type Quality } from '../scene/quality';

const KEY = 'legacy.save.v1';
const SETTINGS_KEY = 'legacy.settings.v1';

export interface Settings { /** children are named by the family itself */ autoNames?: boolean; /** a risk is settled at once, without the running lot */ noLot?: boolean; /** for trying the game out: so many years in one press */ test?: 0 | 25 | 50; music: number; sfx: number; quality: Quality; introSeen: boolean; /** years in a turn, as last chosen */ step?: 1 | 5 | 10; muted: boolean; difficulty: Difficulty }
export const DEFAULT_SETTINGS: Settings = { music: 0.5, sfx: 0.7, quality: 'high', introSeen: false, muted: false, difficulty: 'normal' };

function storage(): Storage | null {
  try { return typeof localStorage !== 'undefined' ? localStorage : null; } catch { return null; }
}

export function serialize(s: GameState): string { return JSON.stringify(s); }
export function deserialize(raw: string): GameState | null {
  try {
    const s = JSON.parse(raw) as GameState;
    if (!s || s.version !== SAVE_VERSION || !s.characters || !s.headId) return null;
    return migrate(s);
  } catch { return null; }
}

export function saveGame(s: GameState): boolean {
  const st = storage(); if (!st) return false;
  try { st.setItem(KEY, serialize(s)); return true; } catch { return false; }
}
export function loadGame(): GameState | null {
  const raw = storage()?.getItem(KEY); return raw ? deserialize(raw) : null;
}
export function hasSave(): boolean { return !!loadGame(); }
export function clearSave() { storage()?.removeItem(KEY); }

export function loadSettings(): Settings {
  try { const s = { ...DEFAULT_SETTINGS, ...JSON.parse(storage()?.getItem(SETTINGS_KEY) || '{}') }; return { ...s, quality: asQuality(s.quality) }; } catch { return DEFAULT_SETTINGS; }
}
export function saveSettings(s: Settings) { try { storage()?.setItem(SETTINGS_KEY, JSON.stringify(s)); } catch { /* ignore */ } }
