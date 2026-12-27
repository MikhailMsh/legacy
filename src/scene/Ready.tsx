// Tells when a scene has really appeared: models and pictures stopped arriving and a few frames have been drawn.
import { useRef } from 'react';
import { useFrame } from '@react-three/fiber';
import { create } from 'zustand';
import { picturesOnWay } from './textures';

/** `seen` counts scenes that have come up; whoever holds the curtain waits for the next one. */
export const useSceneReady = create<{ seen: number }>(() => ({ seen: 0 }));
export function Ready() {
  const born = useRef(performance.now()), last = useRef(''), since = useRef(performance.now()), frames = useRef(0), done = useRef(false);
  useFrame(({ gl }) => {
    if (done.current) return; const now = performance.now(), { geometries, textures } = gl.info.memory, k = `${geometries}:${textures}:${gl.info.programs?.length}`;
    if (k !== last.current) { last.current = k; since.current = now; frames.current = 0; } else frames.current++;
    const late = now - born.current;
    if ((geometries > 5 && frames.current >= 3 && now - since.current > 250 && !picturesOnWay()) || late > (picturesOnWay() ? 30000 : 6000)) { done.current = true; useSceneReady.setState((s) => ({ seen: s.seen + 1 })); }
  });
  return null;
}
