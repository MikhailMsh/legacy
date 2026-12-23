// Adds buildings and roads (KayKit Medieval Hexagon + City Builder, CC0) for the horizon around the house.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const sizes = JSON.parse(fs.readFileSync('src/assets/prop-sizes.json', 'utf8'));
const SETS = [
  ['/home/claude/vendor/KayKit-Medieval-Hexagon-Pack-1.0', ['building_home_A_red', 'building_home_B_yellow', 'building_home_A_blue', 'building_windmill_red', 'building_church_blue', 'building_tavern_green', 'building_market_yellow', 'building_blacksmith_red', 'building_castle_blue', 'building_tower_A_blue', 'building_grain', 'building_watermill_red', 'building_lumbermill_green']],
  ['/home/claude/vendor3/KayKit-City-Builder-Bits-1.0', ['road_straight', 'road_junction', 'building_A_withoutBase', 'building_C_withoutBase', 'building_E_withoutBase', 'building_G_withoutBase', 'building_H_withoutBase', 'watertower']],
];
for (const [root, names] of SETS) {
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
fs.writeFileSync('src/assets/prop-sizes.json', JSON.stringify(sizes));
