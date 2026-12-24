// KayKit Character Animations 1.1 (CC0): takes only the clips the game plays and writes them, without meshes, to one small file.
// usage: node scripts/build-anims.mjs <folder of Rig_Medium/*.glb>
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { prune, resample, quantize, meshopt, mergeDocuments, unpartition, dedup } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const dir = process.argv[2] ?? '/home/claude/kitanim/KayKit_Character_Animations_1.1/Animations/gltf/Rig_Medium';
const WANT = ['Idle_A', 'Idle_B', 'Interact', 'PickUp', 'Use_Item', 'Hit_A', 'Death_A', 'Walking_A', 'Walking_C', 'Running_A', 'Cheering', 'Waving', 'Sit_Floor_Idle', 'Sit_Chair_Idle', 'Lie_Idle', 'Push_Ups',
  'Hammering', 'Chopping', 'Digging', 'Pickaxing', 'Sawing', 'Fishing_Idle', 'Working_A', 'Working_B', 'Jump_Full_Short', 'Melee_1H_Attack_Chop', 'Ranged_Magic_Spellcasting_Long', 'Sneaking', 'Throw',
  // everyday life for the day's routine: down and up, fishing, the long rounds of work
  'Sit_Floor_Down', 'Sit_Floor_StandUp', 'Sit_Chair_Down', 'Sit_Chair_StandUp', 'Lie_Down', 'Lie_StandUp', 'Fishing_Cast', 'Fishing_Reeling', 'Fishing_Catch', 'Hammer', 'Saw', 'Dig', 'Chop', 'Work_C', 'Working_C', 'Holding_A'];
let out;
const got = [];
for (const f of fs.readdirSync(dir)) {
  const doc = await io.read(`${dir}/${f}`);
  for (const a of doc.getRoot().listAnimations()) if (!WANT.includes(a.getName()) || got.includes(a.getName())) a.dispose(); else got.push(a.getName());
  if (!doc.getRoot().listAnimations().length) continue;
  for (const n of doc.getRoot().listNodes()) { n.setMesh(null); n.setSkin(null); }
  for (const m of doc.getRoot().listMeshes()) m.dispose();
  if (!out) { out = doc; continue; }
  const map = mergeDocuments(out, doc);
  // point the merged channels at the first skeleton, by bone name
  const main = new Map(); out.getRoot().listScenes()[0].traverse((n) => main.set(n.getName(), n));
  for (const a of doc.getRoot().listAnimations()) for (const c of map.get(a).listChannels()) { const t = main.get(c.getTargetNode().getName()); if (t) c.setTargetNode(t); else c.dispose(); }
  for (const s of out.getRoot().listScenes().slice(1)) { s.traverse((n) => n.dispose()); s.dispose(); }
}
// scale never changes in these clips, and only the hips move: rotations are enough elsewhere
for (const a of out.getRoot().listAnimations()) for (const c of a.listChannels()) {
  const p = c.getTargetPath(), n = c.getTargetNode()?.getName();
  if (p === 'scale' || (p === 'translation' && !['hips', 'root'].includes(n))) c.dispose();
}
// 30 poses a second, stored as 16-bit numbers, keep every movement fluid
{
  const buf = out.getRoot().listBuffers()[0];
  for (const a of out.getRoot().listAnimations()) {
    const used = new Set(a.listChannels().map((c) => c.getSampler()));
    for (const s of a.listSamplers()) {
      if (!used.has(s)) { s.dispose(); continue; }
      const inp = s.getInput(), o = s.getOutput(), T = inp.getArray(), n = o.getElementSize();
      const end = T[T.length - 1], N = Math.max(2, Math.round(end * 30) + 1);
      const times = new Float32Array(N), rot = n === 4, vals = rot ? new Int16Array(N * 4) : new Float32Array(N * n);
      let k = 0; const A = [], B = [];
      for (let i = 0; i < N; i++) {
        const t = (i / (N - 1)) * end; times[i] = t;
        while (k < T.length - 2 && T[k + 1] < t) k++;
        const f = Math.min(1, Math.max(0, (t - T[k]) / Math.max(1e-6, T[k + 1] - T[k])));
        o.getElement(k, A); o.getElement(Math.min(k + 1, T.length - 1), B);
        const sign = rot && A[0] * B[0] + A[1] * B[1] + A[2] * B[2] + A[3] * B[3] < 0 ? -1 : 1;
        const v = A.map((x, j) => x + (B[j] * sign - x) * f), L = rot ? Math.hypot(...v) : 1;
        for (let j = 0; j < n; j++) vals[i * n + j] = rot ? Math.round((v[j] / L) * 32767) : v[j];
      }
      s.setInterpolation('LINEAR');
      s.setInput(out.createAccessor().setType('SCALAR').setArray(times).setBuffer(buf));
      s.setOutput(out.createAccessor().setType(o.getType()).setArray(vals).setNormalized(rot).setBuffer(buf));
    }
  }
}
await out.transform(prune({ keepLeaves: true }), dedup(), resample({ tolerance: 0.0006 }), prune({ keepLeaves: true }), unpartition(), quantize(), meshopt({ encoder: MeshoptEncoder }));
const live = new Set(out.getRoot().listAnimations().flatMap((a) => a.listSamplers().flatMap((s) => [s.getInput(), s.getOutput()])));
for (const a of out.getRoot().listAccessors()) if (!live.has(a)) a.dispose();
await io.write('src/assets/models/anims.glb', out);
console.log('missing:', WANT.filter((w) => !got.includes(w)), fs.statSync('src/assets/models/anims.glb').size);
// the old clips inside the hero models are no longer needed
import { MeshoptDecoder } from 'meshoptimizer'; await MeshoptDecoder.ready;
const io2 = io.registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
for (const f of fs.readdirSync('src/assets/models')) {
  if (!f.endsWith('.glb') || f === 'anims.glb') continue;
  const d = await io2.read(`src/assets/models/${f}`);
  if (!d.getRoot().listAnimations().length) continue;
  for (const a of d.getRoot().listAnimations()) a.dispose();
  await d.transform(prune({ keepLeaves: true }), meshopt({ encoder: MeshoptEncoder }));
  await io2.write(`src/assets/models/${f}`, d);
}
