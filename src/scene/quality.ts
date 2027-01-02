// The three levels of the picture in one table: every place reads it instead of comparing names.
export type Quality = 'high' | 'mid' | 'low';
export interface Level { /** sharpness is never above this, nor above the screen's own */ dpr: number; shadows: boolean; shadowSize: number; /** how far from the house things still throw a shadow */ shadowReach: number; mirrors: boolean; wind: boolean; grain: boolean }
export const QUALITY: Record<Quality, Level> = {
  high: { dpr: 2, shadows: true, shadowSize: 4096, shadowReach: 19, mirrors: true, wind: true, grain: true },
  mid: { dpr: 1.25, shadows: true, shadowSize: 1536, shadowReach: 12, mirrors: false, wind: true, grain: true },
  low: { dpr: 1, shadows: false, shadowSize: 512, shadowReach: 10, mirrors: false, wind: false, grain: true },
};
export const QUALITY_NAMES: Record<Quality, string> = { high: 'Красивая', mid: 'Средняя', low: 'Быстрая' };
/** Settings saved by an earlier version, or broken ones, still open. */
export const asQuality = (q: unknown): Quality => (q === 'mid' || q === 'low' ? q : 'high');
/** The sharpness a level asks for on this screen. */
export const sharpness = (q: Quality, screen: number) => Math.min(QUALITY[q].dpr, Math.max(1, screen || 1));
