// Keeps only the animations the game uses and drops weapon meshes. Source: KayKit Adventurers (CC0).
import { NodeIO } from '@gltf-transform/core';
import { prune, dedup, resample } from '@gltf-transform/functions';
const KEEP = new Set(['Idle', 'Walking_A', 'Walking_C', 'Interact', 'Use_Item', 'Cheer', 'Sit_Floor_Idle', 'PickUp', 'Spellcasting', 'Unarmed_Idle']);
const DROP = /(Axe|Shield|Sword|Crossbow|Knife|Throwable|Mug|Wand|Staff|Spellbook)/;
const src = process.argv[2], out = process.argv[3];
const io = new NodeIO();
for (const name of ['Barbarian', 'Rogue', 'Rogue_Hooded', 'Mage', 'Knight']) {
  const doc = await io.read(`${src}/${name}.glb`);
  const root = doc.getRoot();
  for (const a of root.listAnimations()) if (!KEEP.has(a.getName())) a.dispose();
  for (const n of root.listNodes()) if (DROP.test(n.getName())) n.dispose();
  await doc.transform(resample(), prune(), dedup());
  await io.write(`${out}/${name.toLowerCase()}.glb`, doc);
}
