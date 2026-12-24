// A fitting room: every hero of an age in one picture. Open /tests/lineup.html?era=5&kids=0
import * as THREE from 'three';
import { clipsFor, instantiate, loadModel, lookFor } from '../src/scene/models';
import { dress } from '../src/scene/gear';
const q = new URLSearchParams(location.search), era = +(q.get('era') ?? 0), N = +(q.get('n') ?? 16), from = +(q.get('from') ?? 1), all = q.get('all');
const gl = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: true }); gl.setSize(1400, 700); gl.toneMapping = THREE.NeutralToneMapping; document.body.append(gl.domElement);
const s = new THREE.Scene(); s.background = new THREE.Color('#cdd3c2'); s.add(new THREE.HemisphereLight('#fff', '#8a7a60', 1.4)); const d = new THREE.DirectionalLight('#fff0d8', 1.8); d.position.set(-4, 8, 8); s.add(d);
const cam = new THREE.OrthographicCamera(-7, 7, 3.5, -3.5, 0.1, 100); cam.position.set(q.get('side') ? 8 : 2, 5, 12); cam.lookAt(0, 0, 0);
const TR = ['proud', 'hardy', 'brave', 'cunning', 'wise', 'strong', 'restless', 'skilled', 'curious', 'kind', 'pious'] as const;
await Promise.all(Array.from({ length: N }, async (_, i) => {
  const id = 'c' + (from + i), sex = i % 2 ? 'f' : 'm'; const L = lookFor({ id, sex: sex as 'm' | 'f', look: { skin: i % 5, hair: i % 6, style: (i * 3) % 4, beard: true, build: 1, cloth: i % 4, face: i % 9 }, generation: i % 3, traits: [TR[i % TR.length], TR[(i * 5 + 3) % TR.length]], nick: i === 3 ? 'Меченая' : undefined }, [20, 24, 40, 45, 70, 66, 9, 11][i % 8], era);
  if (all) { L.gear = { dye: i % 7 }; const k = all.split(',')[i % all.split(',').length]; if (/patch|wire|aviator|square|heart|goggles|ski/.test(k)) L.gear.eyes = k; else if (/pack|satchel|rucksack/.test(k)) L.gear.back = k; else if (/_|mug|bow$|staff|torch|lantern|mallet|shovel|saw|drill/.test(k)) L.gear.hand = k; else L.gear.hat = k; }
  const [b, h, clips] = await Promise.all([loadModel(L.model), loadModel(L.head), clipsFor(L.model)]); const o = instantiate(b, L.model, L, era, h); await dress(o, L.gear, era); const m = new THREE.AnimationMixer(o); m.clipAction(clips.find((c) => c.name === 'Idle_A')!).play(); m.update(0.5);
  o.position.set((i % 8) * 1.7 - 5.95, 0, i < 8 ? -2.2 : 2.6); o.rotation.y = q.get('back') ? 2.6 : 0; s.add(o); }));
gl.render(s, cam); document.title = 'ready';
