// Building and teaching are played out in the house while the years go by: real things, real people, a small story from start to end.
import { useEffect, useMemo, useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import * as THREE from 'three';
import { useStore } from '../store';
import { GltfProp } from './kit';
import { BUILD } from './earned';
import { pushOut, solids } from './room-boxes';
import { LAYOUTS, type XZ } from './layout';
import { passingNow } from '../ui/Passing';

/** Who does what and where right now; people read it every frame. */
export const deedNow: { roles: Map<string, { at: XZ; look: XZ; clip: string }> } = { roles: new Map() };

const HAMMER = [['Chopping', 'Hammering', 'Working_A'], ['Digging', 'Working_A', 'Hammering'], ['Hammering', 'Sawing', 'Working_B'], ['Hammering', 'Sawing', 'Working_A'], ['Hammering', 'Sawing', 'Working_B'], ['Hammering', 'Working_B', 'Sawing'], ['Working_B', 'Working_A', 'Interact']];
/** Heaps that melt away as the thing grows: [model, height, dx, dz]. */
const HEAP: [string, number, number, number][][] = [
  [['resource_lumber', 0.4, 1.1, 0.2], ['rock_1_a', 0.3, -1.0, 0.5]], [['resource_lumber', 0.4, 1.1, 0.2], ['resource_stone', 0.4, -1.1, 0.4]], [['resource_stone', 0.45, 1.1, 0.2], ['bucket_water', 0.4, -1.1, 0.4]],
  [['resource_lumber', 0.45, 1.1, 0.2], ['saw', 0.3, -1.1, 0.4]], [['resource_lumber', 0.45, 1.1, 0.2], ['box_large', 0.55, -1.1, 0.4]], [['box_large', 0.6, 1.1, 0.2], ['handdrill', 0.3, -1.1, 0.4]], [['cargo_A_stacked', 0.7, 1.2, 0.2], ['v_robotdog', 0.6, -1.2, 0.5]],
];
/** Lessons: what stands between the teacher and the pupil, and what each of them does. */
const LESSON: { props: [string, number, number, number, number?][]; pupil: string; tutor: string }[] = [
  { props: [['target', 1.3, 0, -1.7, 0]], pupil: 'Throw', tutor: 'Cheering' },
  { props: [['v_pots', 0.6, 0, -1.0]], pupil: 'Working_A', tutor: 'Waving' },
  { props: [['pictureframe_standing_A', 1.3, 0, -1.5], ['map_rolled', 0.16, 0.9, -0.9]], pupil: 'Sit_Floor_Idle', tutor: 'Interact' },
  { props: [['target', 1.5, 0, -1.7]], pupil: 'Melee_1H_Attack_Chop', tutor: 'Cheering' },
  { props: [['pictureframe_standing_A', 1.4, 0, -1.5], ['book_set', 0.3, 0.95, -0.8]], pupil: 'Sit_Floor_Idle', tutor: 'Interact' },
  { props: [['v_tv', 0.8, 0, -1.4], ['book_set', 0.3, 0.95, -0.8]], pupil: 'Use_Item', tutor: 'Waving' },
  { props: [['v_drone', 0.5, 0, -1.4]], pupil: 'Ranged_Magic_Spellcasting_Long', tutor: 'Cheering' },
];
/** The roomiest place on the floor, away from furniture and the fire. */
const roomy = new Map<number, XZ>();
export function roomiest(era: number): XZ {
  if (roomy.has(era)) return roomy.get(era)!;
  const L = LAYOUTS[era]; let best: XZ = [1.6, 3.2], score = -1;
  for (let x = -3; x <= 3.4; x += 0.4) for (let z = -2; z <= 3.8; z += 0.4) {
    let r = 0.3; for (const m of [0.6, 0.9, 1.2, 1.5, 1.8, 2.1]) { if (solids(era).some((b) => pushOut(b, x, z, m))) break; r = m; }
    r = Math.min(r, 5 - Math.max(Math.abs(x), Math.abs(z)), Math.hypot(x - L.stations.hearth.pos[0], z - L.stations.hearth.pos[1]) - 0.6); const s = r + Math.min(x + z, 3) * 0.05;
    if (s > score) { score = s; best = [x, z]; }
  }
  roomy.set(era, best); return best;
}
const clampIn = (p: XZ): XZ => [Math.max(-4.2, Math.min(4.3, p[0])), Math.max(-4.2, Math.min(4.3, p[1]))];

export function DeedScene() {
  const p = useStore((s) => s.passing); const era = useStore((s) => s.game?.era ?? 0); const deed = p?.deed;
  const thing = useRef<THREE.Group>(null), heap = useRef<THREE.Group>(null), stage = useRef<THREE.Group>(null);
  const set = useMemo(() => {
    if (!deed) return null;
    if (deed.kind === 'build') {
      const item = BUILD[era]?.[deed.level - 1]; if (!item) return null;
      const x = item.p[0], z = item.p[2]; const toMid: XZ = [-Math.sign(x) * 1, -Math.sign(z) * 1]; const d = Math.hypot(...toMid) || 1; const c = clampIn([x + (toMid[0] / d) * 1.15, z + (toMid[1] / d) * 1.15]);
      return { kind: 'build' as const, item, c, around: [c, clampIn([c[0] + (toMid[1] / d) * 1.05, c[1] - (toMid[0] / d) * 1.05]), clampIn([c[0] - (toMid[1] / d) * 1.05, c[1] + (toMid[0] / d) * 1.05])] as XZ[], look: [x, z] as XZ };
    }
    return { kind: 'teach' as const, c: roomiest(era) };
  }, [deed, era]);
  useEffect(() => {
    deedNow.roles.clear(); if (!deed || !set) return;
    if (set.kind === 'build') deed.ids.forEach((id, i) => deedNow.roles.set(id, { at: set.around[i % 3], look: set.look, clip: HAMMER[era][i % 3] }));
    else { const [x, z] = set.c, l = LESSON[era]; const [pupil, tutor] = deed.ids; if (pupil) deedNow.roles.set(pupil, { at: [x - 0.35, z + 0.45], look: [x, z - 1.7], clip: l.pupil }); if (tutor) deedNow.roles.set(tutor, { at: [x + 0.95, z - 0.45], look: [x - 0.35, z + 0.45], clip: l.tutor }); }
    return () => { deedNow.roles.clear(); };
  }, [deed, set, era]);
  useFrame(({ clock }) => {
    const x = passingNow.x, t = clock.elapsedTime;
    if (thing.current) {
      // it grows in four pushes, each settling with a little bounce
      const q = Math.max(0, (x - 0.14) / 0.76) * 4, n = Math.min(4, Math.floor(q)), f = Math.min(1, (q - n) * 2.2); const bounce = f < 1 ? 1 - Math.pow(1 - f, 3) * Math.cos(f * 7) : 1; const k = Math.min(1, (n + (n < 4 ? bounce : 0)) / 4);
      thing.current.scale.set(0.82 + 0.18 * k, Math.max(0.001, k), 0.82 + 0.18 * k); thing.current.visible = k > 0.02;
    }
    if (heap.current) heap.current.children.forEach((c, i) => c.scale.setScalar(Math.max(0.001, Math.min(1, x * 12) * (1 - THREE.MathUtils.smoothstep(x, 0.35 + i * 0.2, 0.7 + i * 0.2)))));
    if (stage.current) { const k = Math.min(1, x * 9) * (1 - THREE.MathUtils.smoothstep(x, 0.93, 1)); stage.current.scale.setScalar(Math.max(0.001, k)); if (era === 6) stage.current.position.y = 0.06 + 0.9 + Math.sin(t * 2.2) * 0.12; }
  });
  if (!p || !set) return null;
  if (set.kind === 'build') return (
    <>
      <group ref={thing} position={[set.item.p[0], set.item.p[1] + 0.06, set.item.p[2]]}><GltfProp name={set.item.n} p={[0, 0, 0]} h={set.item.h} r={[0, set.item.r ?? 0, 0]} /></group>
      <group ref={heap}>{HEAP[era].map(([n, h], i) => { const a = set.around[i + 1]; const m: XZ = [set.c[0] + (a[0] - set.c[0]) * 1.5, set.c[1] + (a[1] - set.c[1]) * 1.5]; const q = clampIn(m); return <group key={n} position={[q[0], 0.06, q[1]]}><GltfProp name={n} p={[0, 0, 0]} h={h} r={[0, i * 1.3 + 0.4, 0]} /></group>; })}</group>
    </>
  );
  return <group ref={stage} position={[set.c[0], 0.06, set.c[1]]}>{LESSON[era].props.map(([n, h, dx, dz, r]) => <GltfProp key={n} name={n} p={[dx, 0, dz]} h={h} r={[0, r ?? 0, 0]} />)}</group>;
}
/** Everything the little scene needs, so it is there from the first moment. */
export const deedProps = (era: number, kind: string, level: number): string[] => (kind === 'build' ? [BUILD[era]?.[level - 1]?.n, ...HEAP[era].map((h) => h[0])].filter(Boolean) as string[] : kind === 'teach' ? LESSON[era].props.map((q) => q[0]) : []);
/** A line about the work, in the tongue of the age. */
export const DEED_SAY: Record<'build' | 'teach' | 'explore', string[]> = {
  build: ['Тащить бревно. Бревно тяжёлое. Рычать!', 'Месить глину. Глина везде.', 'И клали камень на камень, и пели.', 'С молитвою забит первый гвоздь! А второй — в палец!', 'Стук, пыль, соседи пишут жалобу.', 'Инструкция есть. Лишняя деталь тоже.', 'Сборка: 87%. Лишних болтов: 3.'],
  teach: ['Кидать копьё. Мимо. Ещё кидать!', 'Лепить горшок. Горшок кривой. Хороший!', 'И внимал отрок, и зевал, но внимал.', 'О, сколь тяжек меч учения! И особенно деревянный!', 'Двойка. Тройка. Пятёрка!', 'Сначала туториал, потом само получилось.', 'Загрузка навыка: успешно. Дрон цел.'],
  explore: ['Идти. Долго идти.', 'Пыль, солнце, чужие собаки.', 'И шли они, и не было конца дороге.', 'В путь, в путь, сквозь бури и трактиры!', 'Поезд опаздывает. Чай остыл.', '«Через 500 метров держитесь левее».', 'Курс проложен. Скучно. Красиво.'],
};
