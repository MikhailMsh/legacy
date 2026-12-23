// Builds every static prop of the game from the source packs into small GLBs WITHOUT textures.
//  - KayKit packs (CC0): each pack paints all its models from one atlas, so the atlas is stored once in src/assets/atlas
//    and the material is only named "atlas:<name>"; the game puts the shared texture back at load time.
//  - vinish.dev models (CC BY 4.0): textures are reduced to their average colour, meshes are welded, simplified and joined
//    into one mesh with vertex colours, so they sit well beside the flat-shaded KayKit look.
// usage: node scripts/build-props.mjs [only-name ...]
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, getBounds, weld, simplify, flatten, join, unpartition } from '@gltf-transform/functions';
import { MeshoptEncoder, MeshoptDecoder, MeshoptSimplifier } from 'meshoptimizer';
import sharp from 'sharp';
import { bakeColours, bakeShade, reduce, ground, triangles } from './bake.mjs';
import fs from 'fs';
await MeshoptEncoder.ready; await MeshoptDecoder.ready; await MeshoptSimplifier.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder, 'meshopt.decoder': MeshoptDecoder });
const H = '/home/claude';
const OUT = 'src/assets/props', ATLAS = 'src/assets/atlas', CACHE = `${H}/vinish`;
for (const d of [ATLAS, CACHE]) fs.mkdirSync(d, { recursive: true });
const { KAYKIT, VINISH } = JSON.parse(fs.readFileSync('scripts/props-list.json', 'utf8'));
const only = new Set(process.argv.slice(2));
const roots = ['vendor/KayKit-Medieval-Hexagon-Pack-1.0', 'vendor/KayKit-Dungeon-Remastered-1.0', 'vendor/halloween', 'vendor3/KayKit-City-Builder-Bits-1.0', 'vendor3/KayKit-Furniture-Bits-1.0', 'vendor3/KayKit-Space-Base-Bits-1.0', 'vendor3/adv2', 'vendor4'];
const index = new Map();
for (const r of roots) for (const f of fs.readdirSync(`${H}/${r}`, { recursive: true })) {
  if (!/\.(gltf|glb)$/.test(f)) continue;
  const raw = f.split('/').pop().replace(/\.gltf\.glb$|\.gltf$|\.glb$/, '');
  const key = r === 'vendor4' ? raw.replace('_Color1', '').toLowerCase() : raw;
  const pack = r.split('/').pop();
  for (const k of [key, `${pack}/${key}`]) if (!index.has(k)) index.set(k, `${H}/${r}/${f}`);
}
const sizesPath = 'src/assets/prop-sizes.json';
const sizes = only.size ? JSON.parse(fs.readFileSync(sizesPath, 'utf8')) : {};
const size = (doc) => { const b = getBounds(doc.getRoot().listScenes()[0]); return [...[0, 1, 2].map((i) => +(b.max[i] - b.min[i]).toFixed(3)), ...b.min.map((v) => +v.toFixed(3))]; }; // width, height, depth, then the lowest corner
const atlases = new Set();
let bytes = 0;
const write = async (name, doc) => { await io.write(`${OUT}/${name}.glb`, doc); bytes += fs.statSync(`${OUT}/${name}.glb`).size; };

async function kaykit(name) {
  const src = index.get(name);
  if (!src) { console.log('missing', name); return; }
  const doc = await io.read(src);
  sizes[name] = size(doc);
  for (const m of doc.getRoot().listMaterials()) {
    const t = m.getBaseColorTexture();
    if (!t) continue;
    const id = (t.getName() || t.getURI().split('/').pop().replace(/\.png$/, '')).toLowerCase();
    if (!atlases.has(id)) { atlases.add(id); fs.writeFileSync(`${ATLAS}/${id}.webp`, await sharp(Buffer.from(t.getImage())).webp({ quality: 92, nearLossless: true }).toBuffer()); }
    m.setName('atlas:' + id).setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setEmissiveTexture(null).setOcclusionTexture(null);
    m.setBaseColorFactor([1, 1, 1, 1]);
  }
  for (const t of doc.getRoot().listTextures()) t.dispose();
  await doc.transform(prune({ keepAttributes: true }), quantize(), meshopt({ encoder: MeshoptEncoder }));
  await write(name, doc);
}

async function vinish(name, id, target) {
  const file = `${CACHE}/${id.replace('/', '_')}.glb`;
  if (!fs.existsSync(file)) {
    const r = await fetch(`https://vinish-models.pages.dev/${id}.glb`);
    if (!r.ok) { console.log('missing', id, r.status); return; }
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  const doc = await io.read(file);
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  await bakeColours(doc);
  await doc.transform(prune(), flatten(), join({ keepNamed: false, keepMeshes: false }), weld());
  const before = triangles(doc);
  reduce(doc, MeshoptSimplifier, Math.round((target ?? 1800) * 1.15), 0.72);
  await doc.transform(prune());
  bakeShade(doc, 0.8, 40);
  ground(doc, getBounds);
  await doc.transform(flatten(), dedup(), prune(), unpartition());
  sizes[name] = size(doc);
  await doc.transform(quantize({ quantizeColor: 8, quantizePosition: 12, quantizeNormal: 8 }), meshopt({ encoder: MeshoptEncoder }));
  await write(name, doc);
  console.log(name, before | 0, '→', triangles(doc) | 0, fs.statSync(`${OUT}/${name}.glb`).size);
}

if (!only.size) for (const f of fs.readdirSync(OUT)) if (f.endsWith('.glb')) fs.unlinkSync(`${OUT}/${f}`);
for (const n of KAYKIT) if (!only.size || only.has(n)) await kaykit(n);
for (const [n, [id, t]] of Object.entries(VINISH)) if (!only.size || only.has(n)) await vinish(n, id, t);
fs.writeFileSync(sizesPath, JSON.stringify(sizes));
console.log(Object.keys(sizes).length, 'props', (bytes / 1024) | 0, 'KB');
