// Prints size, triangles, textures and node/animation layout of GLB files. Usage: node inspect.mjs <file.glb> [...]
import fs from 'node:fs';
import path from 'node:path';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { MeshoptDecoder } from 'meshoptimizer';

await MeshoptDecoder.ready;
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS).registerDependencies({ 'meshopt.decoder': MeshoptDecoder });
const r = (a) => a.map((v) => +v.toFixed(2));

for (const file of process.argv.slice(2)) {
  const doc = await io.read(file);
  const root = doc.getRoot();
  const scene = root.getDefaultScene() ?? root.listScenes()[0];
  const b = getBounds(scene);
  let tris = 0;
  for (const mesh of root.listMeshes())
    for (const p of mesh.listPrimitives()) tris += (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3;
  console.log(`\n${path.basename(file)} ${(fs.statSync(file).size / 1024 | 0)} KB  tris ${tris | 0}  nodes ${root.listNodes().length}  mats ${root.listMaterials().length}  anims ${root.listAnimations().length}`);
  console.log('  size', r([0, 1, 2].map((i) => b.max[i] - b.min[i])), 'min', r(b.min), 'max', r(b.max));
  console.log('  textures', root.listTextures().map((t) => `${t.getName()}:${t.getMimeType().slice(6)} ${t.getSize()?.join('x')} ${(t.getImage()?.length / 1024) | 0}KB`).join(' ; '));
  console.log('  materials', root.listMaterials().map((m) => `${m.getName()}[${m.getAlphaMode()}${m.getBaseColorTexture() ? ' T' : ''}${m.getNormalTexture() ? ' N' : ''}${m.getMetallicRoughnessTexture() ? ' MR' : ''}]`).join(', ').slice(0, 700));
  if (root.getAsset().extras || scene.getExtras()?.author) console.log('  extras', JSON.stringify(root.getAsset().extras ?? scene.getExtras()));
  console.log('  asset', JSON.stringify(root.getAsset()).slice(0, 400));
}
