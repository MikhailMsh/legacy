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
const size = (doc) => { const b = getBounds(doc.getRoot().listScenes()[0]); return [0, 1, 2].map((i) => +(b.max[i] - b.min[i]).toFixed(3)); };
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

const lin = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
async function vinish(name, id, target) {
  const file = `${CACHE}/${id.replace('/', '_')}.glb`;
  if (!fs.existsSync(file)) {
    const r = await fetch(`https://vinish-models.pages.dev/${id}.glb`);
    if (!r.ok) { console.log('missing', id, r.status); return; }
    fs.writeFileSync(file, Buffer.from(await r.arrayBuffer()));
  }
  const doc = await io.read(file);
  for (const a of doc.getRoot().listAnimations()) a.dispose();
  const avg = new Map();
  for (const t of doc.getRoot().listTextures()) {
    try { const { data, info } = await sharp(Buffer.from(t.getImage())).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
      let r = 0, g = 0, b = 0, n = 0; for (let i = 0; i < data.length; i += info.channels) { if (data[i + 3] < 60) continue; r += lin(data[i] / 255); g += lin(data[i + 1] / 255); b += lin(data[i + 2] / 255); n++; }
      avg.set(t, n ? [r / n, g / n, b / n] : [1, 1, 1]); } catch { avg.set(t, [1, 1, 1]); }
  }
  const flat = doc.createMaterial('vcolor').setRoughnessFactor(0.85).setMetallicFactor(0);
  const buf = doc.getRoot().listBuffers()[0];
  for (const mesh of doc.getRoot().listMeshes()) for (const p of mesh.listPrimitives()) {
    const m = p.getMaterial();
    const f = m ? m.getBaseColorFactor() : [0.8, 0.8, 0.8, 1];
    const a = (m && m.getBaseColorTexture() && avg.get(m.getBaseColorTexture())) || [1, 1, 1];
    const e = m ? m.getEmissiveFactor() : [0, 0, 0];
    // glass stays readable as a dark tint; alpha cards (wisps) are dropped
    if (m && m.getAlphaMode() !== 'OPAQUE' && m.getBaseColorTexture()) { p.dispose(); continue; }
    const lift = 1.12;
    const c = [0, 1, 2].map((i) => Math.min(1, f[i] * a[i] * lift + e[i] * 0.4));
    const own = p.getAttribute('COLOR_0');
    const n = p.getAttribute('POSITION').getCount();
    const col = new Uint8Array(n * 4);
    const el = [1, 1, 1, 1];
    for (let i = 0; i < n; i++) { if (own) own.getElement(i, el); for (let k = 0; k < 3; k++) col[i * 4 + k] = Math.round(255 * Math.min(1, c[k] * (own ? el[k] : 1))); col[i * 4 + 3] = 255; }
    for (const s of p.listSemantics()) if (s !== 'POSITION' && s !== 'NORMAL') p.setAttribute(s, null);
    p.setAttribute('COLOR_0', doc.createAccessor().setType('VEC4').setArray(col).setNormalized(true).setBuffer(buf));
    p.setMaterial(flat);
  }
  for (const t of doc.getRoot().listTextures()) t.dispose();
  await doc.transform(prune(), flatten(), join({ keepNamed: false, keepMeshes: false }), weld());
  const tris = () => doc.getRoot().listMeshes().reduce((s, m) => s + m.listPrimitives().reduce((q, p) => q + (p.getIndices()?.getCount() ?? p.getAttribute('POSITION').getCount()) / 3, 0), 0);
  const before = tris();
  const goal = target ?? 1800;
  for (let e = 0.004; tris() > goal * 1.15 && e < 0.09; e *= 1.9) await doc.transform(simplify({ simplifier: MeshoptSimplifier, ratio: goal / tris(), error: e }));
  await doc.transform(dedup(), prune(), unpartition());
  sizes[name] = size(doc);
  await doc.transform(quantize({ quantizeColor: 8 }), meshopt({ encoder: MeshoptEncoder }));
  await write(name, doc);
  console.log(name, before | 0, '→', tris() | 0, fs.statSync(`${OUT}/${name}.glb`).size);
}

if (!only.size) for (const f of fs.readdirSync(OUT)) if (f.endsWith('.glb')) fs.unlinkSync(`${OUT}/${f}`);
for (const n of KAYKIT) if (!only.size || only.has(n)) await kaykit(n);
for (const [n, [id, t]] of Object.entries(VINISH)) if (!only.size || only.has(n)) await vinish(n, id, t);
fs.writeFileSync(sizesPath, JSON.stringify(sizes));
console.log(Object.keys(sizes).length, 'props', (bytes / 1024) | 0, 'KB');
