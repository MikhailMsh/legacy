// Gifts of the ancestors: five virtues, and a strength of its own for every pair of them.
import type { TraitId } from '../types';
import type { Mod } from './fate';
export type Virtue = 'might' | 'mind' | 'heart' | 'valor' | 'craft';
export const VIRTUE: Record<Virtue, string> = { might: 'Сила', mind: 'Ум', heart: 'Сердце', valor: 'Отвага', craft: 'Хватка' };
export const VIRTUE_OF: Partial<Record<TraitId, Virtue>> = { strong: 'might', hardy: 'might', wise: 'mind', curious: 'mind', kind: 'heart', pious: 'heart', brave: 'valor', proud: 'valor', skilled: 'craft', cunning: 'craft' };
const ORDER: Virtue[] = ['might', 'mind', 'heart', 'valor', 'craft'];
const PAIRS: Record<string, { name: string; mod: Mod }> = {
  'might might': { name: 'Каменный род', mod: { death: 0.85 } }, 'might mind': { name: 'Умелые руки', mod: { craft: 1.1 } }, 'might heart': { name: 'Крепкий дом', mod: { hearth: 1.2 } }, 'might valor': { name: 'Щит рода', mod: { crisis: 0.8 } }, 'might craft': { name: 'Запасливые', mod: { upkeep: 0.9 } },
  'mind mind': { name: 'Долгая память', mod: { lore: 1.2 } }, 'mind heart': { name: 'Добрый совет', mod: { fade: 0.8 } }, 'mind valor': { name: 'Первопроходцы', mod: { loot: 1.2 } }, 'mind craft': { name: 'Хитрый расчёт', mod: { price: 0.85 } },
  'heart heart': { name: 'Полная колыбель', mod: { birth: 1.25 } }, 'heart valor': { name: 'Доброе имя', mod: { community: 1.2 } }, 'heart craft': { name: 'Честный торг', mod: { craft: 1.05, community: 1.1 } },
  'valor valor': { name: 'Бесстрашные', mod: { risk: 0.85 } }, 'valor craft': { name: 'Удача смелых', mod: { loot: 1.1, risk: 0.9 } }, 'craft craft': { name: 'Золотая жила', mod: { craft: 1.15 } },
};
export const pairOf = (a: Virtue, b: Virtue) => PAIRS[[a, b].sort((x, y) => ORDER.indexOf(x as Virtue) - ORDER.indexOf(y as Virtue)).join(' ')];
