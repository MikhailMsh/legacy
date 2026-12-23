import type { FocusKind } from '../game/types';

export type XZ = [number, number];
export interface EraLayout {
  stations: Record<FocusKind, { pos: XZ; spots: XZ[]; labelY: number }>;
  wander: XZ[];
  elderSpots: XZ[];
}

const ring = (c: XZ, r: number, n: number, a0 = 0.6): XZ[] => Array.from({ length: n }, (_, i) => [c[0] + Math.cos(a0 + (i / n) * Math.PI * 2) * r, c[1] + Math.sin(a0 + (i / n) * Math.PI * 2) * r] as XZ);

const COMMON_WANDER: XZ[] = [[1.8, 1.9], [-1.4, 1.8], [-2.2, -0.4], [1.6, -1.4], [0.4, 2.9], [-0.9, 3.7], [1.9, 3.8], [-1.2, -2.0], [2.7, 0.7], [-2.6, 2.6]];

export const LAYOUTS: EraLayout[] = [
  // 0 Cave
  {
    stations: {
      hearth: { pos: [0, 0.4], spots: ring([0, 0.4], 1.35, 5), labelY: 1.8 },
      craft: { pos: [3.2, -3.1], spots: [[2.4, -2.2], [3.5, -1.9], [2.0, -3.0]], labelY: 2.4 },
      lore: { pos: [-1.6, -3.9], spots: [[-1.6, -2.9], [-0.6, -3.0], [-2.5, -2.8]], labelY: 3.0 },
      community: { pos: [3.9, 2.9], spots: [[3.0, 2.2], [3.1, 3.5], [2.4, 2.9]], labelY: 3.4 },
    },
    wander: COMMON_WANDER, elderSpots: [[-1.1, 1.3], [1.2, 1.2]],
  },
  // 1 Village
  {
    stations: {
      hearth: { pos: [0, 0.3], spots: ring([0, 0.3], 1.35, 5), labelY: 1.6 },
      craft: { pos: [3.3, -3.2], spots: [[2.5, -2.3], [3.6, -2.0], [2.1, -3.0]], labelY: 2.2 },
      lore: { pos: [-2.0, -4.2], spots: [[-2.0, -3.1], [-1.1, -3.2], [-2.8, -3.0]], labelY: 2.6 },
      community: { pos: [4.2, 2.6], spots: [[3.2, 2.1], [3.2, 3.3], [2.6, 2.7]], labelY: 3.4 },
    },
    wander: COMMON_WANDER, elderSpots: [[-1.1, 1.2], [1.2, 1.1]],
  },
  // 2 Ancient
  {
    stations: {
      hearth: { pos: [0, 0.2], spots: ring([0, 0.2], 1.4, 5), labelY: 2.0 },
      craft: { pos: [3.3, -3.4], spots: [[2.5, -2.4], [3.6, -2.2], [2.0, -3.1]], labelY: 2.4 },
      lore: { pos: [-2.4, -4.2], spots: [[-2.4, -3.1], [-1.4, -3.2], [-3.2, -3.0]], labelY: 3.0 },
      community: { pos: [4.0, 2.8], spots: [[3.0, 2.2], [3.1, 3.5], [2.4, 2.9]], labelY: 2.8 },
    },
    wander: COMMON_WANDER.map((p) => (p[0] === 1.8 ? [2.5, 2.2] as XZ : p)), elderSpots: [[-1.6, 1.6], [1.3, 1.4]],
  },
  // 3 Medieval
  {
    stations: {
      hearth: { pos: [0, -4.2], spots: [[-0.9, -3.2], [0.9, -3.2], [0, -2.8]], labelY: 3.4 },
      craft: { pos: [-2.5, 3.4], spots: [[-1.6, 3.0], [-2.0, 2.4], [-1.4, 3.8]], labelY: 1.9 },
      lore: { pos: [-3.6, -4.1], spots: [[-3.0, -3.0], [-1.7, -3.1], [-3.6, -2.6]], labelY: 3.6 },
      community: { pos: [3.4, -4.7], spots: [[3.3, -3.7], [2.5, -3.6], [3.4, -3.0]], labelY: 3.2 },
    },
    wander: [[1.8, 2.6], [-0.8, 2.4], [-2.4, -1.2], [2.2, -1.6], [0.6, 3.6], [-0.2, -2.2], [1.9, 3.9], [-2.6, 1.0], [2.4, -0.4]],
    elderSpots: [[-1.4, 0.6], [1.6, 0.4]],
  },
  // 4 Industrial
  {
    stations: {
      hearth: { pos: [0.2, -4.3], spots: [[-0.6, -3.1], [1.0, -3.1], [0.2, -2.7]], labelY: 3.0 },
      craft: { pos: [3.4, -3.4], spots: [[2.6, -2.4], [3.6, -2.2], [2.2, -3.2]], labelY: 2.2 },
      lore: { pos: [-3.6, -4.1], spots: [[-3.5, -2.3], [-1.8, -2.4], [-4.0, -3.4]], labelY: 3.6 },
      community: { pos: [3.8, 2.6], spots: [[3.0, 2.0], [3.0, 3.3], [2.4, 2.6]], labelY: 2.4 },
    },
    wander: COMMON_WANDER, elderSpots: [[-1.2, 0.8], [1.5, 0.9]],
  },
  // 5 Modern
  {
    stations: {
      hearth: { pos: [0.2, 0.6], spots: [[-0.9, 0.0], [1.3, 0.0], [-0.9, 1.3], [1.3, 1.3]], labelY: 2.4 },
      craft: { pos: [-2.6, 3.6], spots: [[-1.7, 3.0], [-2.2, 2.6], [-1.5, 4.0]], labelY: 1.8 },
      lore: { pos: [-3.4, -4.1], spots: [[-3.0, -3.0], [-2.2, -3.2], [-3.6, -2.6]], labelY: 3.0 },
      community: { pos: [2.6, -4.5], spots: [[2.0, -2.0], [3.2, -2.0], [1.4, -2.6]], labelY: 2.6 },
    },
    wander: [[2.4, 2.4], [-0.8, 2.8], [-2.4, -0.6], [1.0, -2.0], [0.6, 3.6], [1.9, 3.9], [-2.6, 1.0], [3.4, 0.6], [-1.2, -2.6]],
    elderSpots: [[-0.9, 1.3], [1.3, 1.3]],
  },
  // 6 Future
  {
    stations: {
      hearth: { pos: [0, 0.4], spots: ring([0, 0.4], 1.5, 5), labelY: 2.8 },
      craft: { pos: [3.3, -3.6], spots: [[2.5, -2.5], [3.6, -2.3], [2.0, -3.2]], labelY: 2.8 },
      lore: { pos: [-2.4, -3.2], spots: [[-1.3, -2.6], [-2.4, -2.0], [-0.8, -3.2]], labelY: 2.8 },
      community: { pos: [4.0, 2.6], spots: [[2.2, 1.4], [3.0, 3.3], [2.4, 2.6]], labelY: 3.2 },
    },
    wander: COMMON_WANDER, elderSpots: [[-1.4, 1.4], [1.4, 1.4]],
  },
];

