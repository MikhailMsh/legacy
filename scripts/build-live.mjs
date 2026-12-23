// Animated models for the journeys (vinish.dev premium sets, CC BY 4.0), packed by era into public/pack/era<N>.js.
// They come as scripts, so any host will serve them, and only when the era needs them, so the game itself starts as fast as before.
import { NodeIO } from '@gltf-transform/core'; import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, getBounds, weld, simplify, flatten, join, unpartition, resample } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer'; import fs from 'fs';
import { bakeColours, bakeShade, triangles, ground, reduce, skinParts } from './bake.mjs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
// name: [file, eras, triangles, idle clip, action clip]
const LIST = {
  l_boar: ['wild-boar', [0, 1], 5200, 'Idle', 'Attack'], l_moose: ['bull-moose', [0, 5], 5200, 'Idle', 'Look Around'], l_rhino: ['white-rhino', [0], 5200, 'Idle', 'Attack'], l_croc: ['nile-crocodile', [1, 2], 5200, 'Bask', 'Attack'], l_zebra: ['plains-zebra', [2], 13000, 'Eat', 'Run'], l_giraffe: ['giraffe', [2], 11000, 'Eat', 'Look Around'],
  l_ship: ['tall-sailing-ship', [2], 13000, 'Sails', 'Sails'], l_trebuchet: ['giant-trebuchet', [3], 7000, 'Weight Swings', 'Fire'], l_catapult: ['war-catapult', [2], 6500, 'Winch Turns', 'Fire a Stone'], l_cannon: ['bronze-cannon', [3], 6500, 'Barrel Up and Down', 'Barrel Up and Down'], l_ram: ['covered-battering-ram', [3], 7500, 'Ram Swings Softly', 'Ram Hits'], l_mimic: ['mimic-chest', [3], 7500, 'Sleep Like a Chest', 'Bite'], l_statue: ['arrow-knight-statue', [3], 7000, 'Eyes Glow', 'Turn and Shoot'],
  l_loco: ['small-tank-engine', [4], 11000, 'Let Off Steam', 'Drive Slowly'], l_airship: ['steam-airship', [4], 9000, 'Hover', 'Hover'], l_carriage: ['steam-carriage', [4], 9000, 'Engine Warms Up', 'Drive Forward'], l_clock: ['clock-tower', [4], 11000, 'Clock Runs', 'Strike the Bell'], l_diver: ['brass-diving-suit', [4], 8000, 'Stand and Breathe', 'Wave'], l_wings: ['winged-flying-machine', [3], 8000, 'Flap Wings', 'Flap Wings'], l_carousel: ['carousel', [4], 14000, 'Turn Slowly', 'Turn and Gallop'], l_biplane: ['aerobatic-biplane', [4], 9000, 'Spin', 'Spin'],
  l_wheel: ['ferris-wheel', [5], 13000, 'Turn Slowly', 'Turn Fast'], l_heli: ['light-turbine-helicopter', [5], 9000, 'Spin', 'Spin'], l_car: ['mid-engine-supercar', [5], 10000, '', ''], l_yacht: ['luxury-motor-yacht', [5], 11000, 'Steering', 'Steering'], l_haunted: ['haunted-house-ride', [5], 13000, 'Doors Bang', 'Ghosts Come Out'],
  l_helper: ['helper-robot', [6], 7000, 'Look Around', 'Wave'], l_scout: ['scout-mech', [6], 8000, 'Idle', 'Fire'], l_spider: ['spider-robot', [6], 8000, 'Idle', 'Strike'], l_mech: ['heavy-battle-mech', [6], 11000, 'Idle', 'Aim'], l_holo: ['hologram-table', [6], 7000, 'Planet Turns', 'Show City'], l_teleport: ['teleporter', [6], 8000, 'Rings Turn', 'Beam Away'], l_reactor: ['glowing-reactor', [6], 8000, 'Running', 'Control Rods Up and Down'], l_pod: ['sleep-pod', [6], 7000, 'Deep Sleep', 'Open Lid'], l_explorer: ['explorer-ship', [6], 11000, 'Turn Dish', 'Take Off'], l_shuttle: ['space-shuttle', [6], 11000, 'Move Arm', 'Open Cargo Doors'],
};
const only = process.argv.slice(2); const tmp = '/home/claude/vinish/out'; fs.mkdirSync(tmp, { recursive: true }); fs.mkdirSync('public/pack', { recursive: true });
const sizesPath = 'src/assets/live.json'; const meta = fs.existsSync(sizesPath) ? JSON.parse(fs.readFileSync(sizesPath)) : {};
for (const [name, [file, eras, goal, idle, act]] of Object.entries(LIST)) {
  if (only.length && !only.includes(name)) continue;
  const doc = await io.read(`/home/claude/vinish/p/${file}.glb`); const r = doc.getRoot();
  for (const a of r.listAnimations()) { const n = a.getName(); if (n !== idle && n !== act) { a.dispose(); continue; } const used = new Set(a.listChannels().map((c) => c.getSampler())); for (const s of a.listSamplers()) if (!used.has(s)) s.dispose(); a.setName(n === idle ? 'idle' : 'act'); }
  await bakeColours(doc, r.listSkins().length ? { detail: 1, res: 512 } : {});
  await doc.transform(prune({ keepLeaves: false }), dedup(), flatten(), join({ keepNamed: false, keepMeshes: false }), weld());
  const before = triangles(doc);
  reduce(doc, MeshoptSimplifier, goal, r.listSkins().length ? 0.2 : 0.75, r.listSkins().length ? 0.05 : 0.02);
  await doc.transform(prune({ keepLeaves: false }));
  bakeShade(doc, 0.8, 36);
  const b = ground(doc, getBounds); skinParts(doc);
  await doc.transform(resample({ tolerance: 0.001 }), prune({ keepLeaves: false }), unpartition(), quantize({ quantizeColor: 8, quantizePosition: 13, quantizeNormal: 8 }), meshopt({ encoder: MeshoptEncoder }));
  await io.write(`${tmp}/${name}.glb`, doc);
  meta[name] = { eras, size: [0, 1, 2].map((i) => +(b.max[i] - b.min[i]).toFixed(3)), act: !!act };
  console.log(name, before | 0, '→', triangles(doc) | 0, 'частей', r.listMeshes().length, (fs.statSync(`${tmp}/${name}.glb`).size / 1024 | 0) + 'КБ', meta[name].size.join('×'));
}
fs.writeFileSync(sizesPath, JSON.stringify(meta));
for (let e = 0; e < 7; e++) { const o = {}; for (const [n, m] of Object.entries(meta)) if (m.eras.includes(e)) o[n] = fs.readFileSync(`${tmp}/${n}.glb`).toString('base64'); fs.writeFileSync(`public/pack/era${e}.js`, `(window.__legacyPack??={})[${e}]=${JSON.stringify(o)}`); console.log('эпоха', e, Object.keys(o).length, (fs.statSync(`public/pack/era${e}.js`).size / 1024 | 0) + 'КБ'); }
