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
const sizes = {};
const V3 = '/home/claude/vendor3';
const PACKS = [
  [`${V3}/KayKit-Furniture-Bits-1.0`, ['armchair', 'couch_pillows', 'bed_double_A', 'bed_single_A', 'book_set', 'cabinet_medium_decorated', 'chair_A_wood', 'chair_B', 'lamp_standing', 'lamp_table', 'pictureframe_large_A', 'pictureframe_medium', 'rug_rectangle_stripes_A', 'rug_oval_A', 'shelf_B_large_decorated', 'shelf_A_big', 'table_medium_long', 'table_low', 'cactus_medium_A', 'cabinet_small_decorated']],
  [`${V3}/KayKit-City-Builder-Bits-1.0`, ['streetlight', 'bench', 'car_sedan', 'car_taxi', 'building_B_withoutBase', 'building_D_withoutBase', 'building_F_withoutBase', 'trash_A', 'firehydrant', 'bush', 'trafficlight_A', 'dumpster']],
  [`${V3}/KayKit-Space-Base-Bits-1.0`, ['solarpanel', 'windturbine_tall', 'lights', 'cargo_A_stacked', 'containers_A', 'lander_A', 'basemodule_A', 'rocks_A', 'structure_low', 'drill_structure']],
];
for (const [root, names] of PACKS) {
  const files = fs.readdirSync(root, { recursive: true });
  for (const n of names) {
    const f = files.find((x) => x.endsWith(`/${n}.gltf`) && x.includes('gltf'));
    if (!f) { console.log('missing', n); continue; }
    const doc = await io.read(`${root}/${f}`);
    const b = getBounds(doc.getRoot().listScenes()[0]);
    sizes[n] = [+(b.max[0] - b.min[0]).toFixed(3), +(b.max[1] - b.min[1]).toFixed(3), +(b.max[2] - b.min[2]).toFixed(3)];
    await doc.transform(prune(), dedup(), quantize(), meshopt({ encoder: MeshoptEncoder }));
    await io.write(`src/assets/props/${n}.glb`, doc);
  }
}
const V4 = '/home/claude/vendor4';
const PACKS4 = [
  [`${V4}/e06d8721-KayKit_Forest_Nature_Pack_1.0_FREE/KayKit_Forest_Nature_Pack_1.0_FREE/Assets/gltf`, ['Tree_1_A_Color1', 'Tree_1_B_Color1', 'Tree_2_A_Color1', 'Tree_2_C_Color1', 'Tree_3_A_Color1', 'Tree_4_A_Color1', 'Tree_4_B_Color1', 'Tree_Bare_1_A_Color1', 'Bush_1_A_Color1', 'Bush_2_B_Color1', 'Bush_4_A_Color1', 'Rock_1_A_Color1', 'Rock_1_E_Color1', 'Rock_2_B_Color1', 'Rock_3_C_Color1', 'Rock_3_H_Color1', 'Grass_1_A_Color1', 'Grass_2_B_Color1']],
  [`${V4}/8c5da3b4-KayKit_RPGToolsBits_1.0_FREE/KayKit_RPGToolsBits_1.0_FREE/Assets/gltf`, ['anvil', 'axe', 'hammer', 'knife', 'tongs', 'grindstone', 'pickaxe', 'shovel', 'bucket_metal', 'rope_bundle_A', 'journal_open', 'journal_closed', 'map', 'map_rolled', 'magnifying_glass', 'compass_base', 'blueprint_stacked', 'drafting_compass', 'lantern', 'torch', 'saw', 'wrench_A', 'mallet', 'handdrill']],
];
for (const [dir, names] of PACKS4) {
  for (const n of names) {
    const path = `${dir}/${n}.gltf`;
    if (!fs.existsSync(path)) { console.log('missing', n); continue; }
    const doc = await io.read(path);
    const b = getBounds(doc.getRoot().listScenes()[0]);
    const key = n.replace('_Color1', '').toLowerCase();
    sizes[key] = [+(b.max[0] - b.min[0]).toFixed(3), +(b.max[1] - b.min[1]).toFixed(3), +(b.max[2] - b.min[2]).toFixed(3)];
    await doc.transform(prune(), dedup(), quantize(), meshopt({ encoder: MeshoptEncoder }));
    await io.write(`src/assets/props/${key}.glb`, doc);
  }
}
const NATURE = ['tree_single_A', 'tree_single_B', 'trees_A_medium', 'trees_B_medium', 'rock_single_A', 'rock_single_B', 'rock_single_C', 'rock_single_E', 'building_well_yellow'];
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
    await io.write(`src/assets/props/${n}.glb`, doc);
  }
}
fs.writeFileSync('src/assets/prop-sizes.json', JSON.stringify(sizes));
console.log(Object.keys(sizes).length, 'props');
