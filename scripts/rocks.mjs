// Big KayKit Forest rocks (CC0) used as cliffs and distant crags around places.
import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { quantize, meshopt, prune, dedup, getBounds } from '@gltf-transform/functions';
import { MeshoptEncoder } from 'meshoptimizer';
import fs from 'fs';
await MeshoptEncoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.encoder': MeshoptEncoder });
const root = '/tmp/forest/KayKit_Forest_Nature_Pack_1.0_FREE/Assets/gltf';
const sizesPath = 'src/assets/prop-sizes.json';
const sizes = JSON.parse(fs.readFileSync(sizesPath, 'utf8'));
for (const id of ['A', 'B', 'D', 'E', 'F', 'G', 'J', 'K', 'M', 'P', 'Q', 'R']) {
  const src = `${root}/Rock_3_${id}_Color1.gltf`;
  const name = `rock_3_${id.toLowerCase()}`;
  const doc = await io.read(src);
  const b = getBounds(doc.getRoot().listScenes()[0]);
  sizes[name] = [+(b.max[0] - b.min[0]).toFixed(3), +(b.max[1] - b.min[1]).toFixed(3), +(b.max[2] - b.min[2]).toFixed(3)];
  await doc.transform(dedup(), prune(), quantize(), meshopt({ encoder: MeshoptEncoder }));
  await io.write(`src/assets/props/${name}.glb`, doc);
}
fs.writeFileSync(sizesPath, JSON.stringify(sizes));
console.log('ok');
