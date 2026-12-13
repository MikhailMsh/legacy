// Converts selected KayKit (CC0) props to compressed GLB in public/props.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const V = '/home/claude/vendor';
const SETS = [
  [`${V}/halloween/addons/kaykit_halloween_bits/Assets/gltf`, ['skull', 'bone_A', 'bone_B', 'bone_C'], '.gltf'],
  [`${V}/KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf`, ['barrel_large', 'barrel_small', 'keg', 'crates_stacked', 'box_large', 'box_small', 'table_long_decorated_A', 'table_medium', 'table_small', 'chair', 'stool', 'bed_decorated', 'bed_floor', 'shelf_large', 'shelf_small_candles', 'candle_triple', 'torch_mounted', 'plate_food_A', 'bottle_A_brown', 'barrel_small_stack'], '.gltf.glb'],
  [`${V}/KayKit-Dungeon-Remastered-1.0/addons/kaykit_dungeon_remastered/Assets/gltf`, ['chest'], '.glb'],
  [`${V}/KayKit-Medieval-Hexagon-Pack-1.0/addons/kaykit_medieval_hexagon_pack/Assets/gltf`, null, '.gltf'],
];
const NATURE = ['tree_single_A', 'tree_single_B', 'trees_A_medium', 'trees_B_medium', 'rock_single_A', 'rock_single_B', 'rock_single_C', 'rock_single_E', 'building_well_yellow'];
const sizes = {};
for (const [dir, names, ext] of SETS) {
  let list = names;
  if (!list) { // find nature files anywhere under the hexagon pack
    list = NATURE;
  }
  for (const n of list) {
    let path = `${dir}/${n}${ext}`;
    if (!fs.existsSync(path)) { const found = fs.readdirSync(V + '/KayKit-Medieval-Hexagon-Pack-1.0', { recursive: true }).find((f) => f.endsWith(`/${n}${ext}`) || f === `${n}${ext}`); if (found) path = `${V}/KayKit-Medieval-Hexagon-Pack-1.0/${found}`; }
    if (!fs.existsSync(path)) { console.log('missing', n); continue; }
    const doc = await io.read(path);
    const b = getBounds(doc.getRoot().listScenes()[0]);
    sizes[n] = [+(b.max[0] - b.min[0]).toFixed(3), +(b.max[1] - b.min[1]).toFixed(3), +(b.max[2] - b.min[2]).toFixed(3)];
    await doc.transform(prune(), dedup(), quantize(), meshopt({ encoder: MeshoptEncoder }));
    await io.write(`public/props/${n}.glb`, doc);
  }
}
fs.writeFileSync('src/assets/prop-sizes.json', JSON.stringify(sizes));
console.log(Object.keys(sizes).length, 'props');
