// Hats, glasses, an eye patch and bags for the heroes: vinish.dev models (CC BY 4.0), made light and painted by vertex, in one file.
// usage: node scripts/build-gear.mjs <folder with the downloaded .glb files>
import { NodeIO, Document } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, getBounds, weld, flatten, join, unpartition, mergeDocuments } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import { bakeColours, bakeShade, reduce, triangles } from './bake.mjs';
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';
import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const dir = process.argv[2] ?? '/home/claude/vinish/g';
// name in the game: [file, triangles]
const LIST = { cap: ['baseball-cap', 420], beanie: ['beanie', 420], beret: ['beret', 340], bowler: ['bowler-hat', 420], bucket: ['bucket-hat', 420], cowboy: ['cowboy-hat', 520], fedora: ['fedora', 460], flatcap: ['flat-cap', 380], straw: ['straw-sun-hat', 460], tophat: ['top-hat', 440],
  greek: ['greek-helmet', 760], viking: ['viking-helmet', 640], hardhat: ['hard-hat', 460], headphones: ['over-ear-headphones', 520],
  aviator: ['aviator-sunglasses', 420], wire: ['round-wire-glasses', 460], square: ['square-sunglasses', 380], heart: ['heart-sunglasses', 420], goggles: ['flying-goggles', 520], ski: ['ski-goggles', 420], patch: ['old-sea-dog', 260],
  backpack: ['school-backpack', 520], satchel: ['leather-satchel', 460], rucksack: ['hiking-rucksack', 560] };
/** The lining is never seen and shines through once the shell is thin: a face that looks at another wall of the same hat goes. */
function unline(doc) {
  const buf = doc.getRoot().listBuffers()[0];
  const all = []; const v = new THREE.Vector3();
  doc.getRoot().listScenes()[0].traverse((n) => { const m = n.getMesh(); if (!m) return; const M = new THREE.Matrix4().fromArray(n.getWorldMatrix()); for (const p of m.listPrimitives()) { const a = p.getAttribute('POSITION'), i = p.getIndices().getArray(); for (const k of i) all.push(v.fromArray(a.getElement(k, [])).applyMatrix4(M).clone()); } });
  const g = new THREE.BufferGeometry().setFromPoints(all); g.computeBoundingBox(); const far = g.boundingBox.getSize(new THREE.Vector3()).length(); const bvh = new MeshBVH(g); const ray = new THREE.Ray(); let at = 0;
  const A = new THREE.Vector3(), B = new THREE.Vector3(), keepOf = [];
  for (let t = 0; t < all.length; t += 3) { A.subVectors(all[t + 1], all[t]); B.subVectors(all[t + 2], all[t]); const n = A.cross(B).normalize(); ray.origin.copy(all[t]).add(all[t + 1]).add(all[t + 2]).divideScalar(3).addScaledVector(n, far * 0.0004); ray.direction.copy(n); const h = bvh.raycastFirst(ray, THREE.DoubleSide); keepOf.push(!(h && h.distance < far)); }
  doc.getRoot().listScenes()[0].traverse((n) => { const m = n.getMesh(); if (!m) return; for (const p of m.listPrimitives()) { const i = p.getIndices().getArray(), o = []; for (let t = 0; t < i.length; t += 3) if (keepOf[at++]) o.push(i[t], i[t + 1], i[t + 2]); if (o.length) p.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(o)).setBuffer(buf)); else p.dispose(); } });
}
const out = new Document(); out.createBuffer(); const sizes = {};
for (const [name, [file, goal]] of Object.entries(LIST)) {
  const doc = await io.read(`${dir}/${file}.glb`); const r = doc.getRoot();
  for (const a of r.listAnimations()) a.dispose();
  if (name === 'patch') { // the old sailor lends his eye patch: it is a part of its own, strap and all
    for (const n of r.listNodes()) n.setSkin(null); for (const s of r.listSkins()) s.dispose();
    const sc = r.listScenes()[0]; const mesh = r.listMeshes()[0]; for (const n of r.listNodes()) if (n.getMesh()) { sc.addChild(n); n.setMatrix([1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]); }
    mesh.listPrimitives().forEach((p) => { const a = p.getAttribute('POSITION'), lo = a.getMin([]), hi = a.getMax([]); if (!(lo[1] > 1.55 && hi[1] < 1.67 && p.getIndices().getCount() / 3 === 816)) p.dispose(); for (const s of ['JOINTS_0', 'WEIGHTS_0']) p.setAttribute(s, null); });
  }
  await bakeColours(doc);
  await doc.transform(prune(), flatten(), join({ keepNamed: false, keepMeshes: false }), weld());
  const before = triangles(doc); if (Math.max(0, ['cap', 'beanie', 'beret', 'bowler', 'bucket', 'cowboy', 'fedora', 'flatcap', 'straw', 'tophat', 'tricorn', 'viking', 'greek', 'hardhat'].indexOf(name) + 1)) unline(doc); reduce(doc, MeshoptSimplifier, Math.round(goal * 1.1), 0.72); await doc.transform(prune()); bakeShade(doc, 0.6, 32);
  await doc.transform(flatten(), dedup(), prune());
  const b = getBounds(r.listScenes()[0]); sizes[name] = [...b.min, ...b.max].map((v) => +v.toFixed(3));
  const top = doc.createNode(name); const sc = r.listScenes()[0]; for (const c of sc.listChildren()) { sc.removeChild(c); top.addChild(c); } sc.addChild(top);
  console.log(name.padEnd(11), before | 0, '→', triangles(doc) | 0, sizes[name].join(' '));
  mergeDocuments(out, doc);
}
const sc = out.getRoot().listScenes(); const main = sc[0]; for (const s of sc.slice(1)) { for (const c of s.listChildren()) main.addChild(c); s.dispose(); }
const mats = out.getRoot().listMaterials(); for (const m of out.getRoot().listMeshes()) for (const p of m.listPrimitives()) p.setMaterial(mats[0]);
await out.transform(unpartition(), prune(), quantize({ quantizeColor: 8, quantizePosition: 12, quantizeNormal: 8 }), meshopt({ encoder: MeshoptEncoder }));
fs.mkdirSync('src/assets/gear', { recursive: true }); await io.write('src/assets/gear/gear.glb', out);
console.log((fs.statSync('src/assets/gear/gear.glb').size / 1024) | 0, 'KB');
