// Makes the copy of the model that the app ships: same picture, much cheaper for a phone.
//
//   npm run swap        builds ../jonokotha_para_swapped.glb (the full model)
//   npm run optimize    turns it into public/illustrations/vision/neighbourhood.glb.gz
//
// 1. Pieces that never move relative to each other are joined, and materials that differ only in colour
//    become one (the colour moves onto the vertices). About a thousand draw calls become a few hundred.
// 2. Normal and roughness maps are dropped, colour textures become small WebP files.
// 3. The file is gzipped; the page unpacks it with the browser's own DecompressionStream, so no
//    decoder has to be downloaded and the content security policy needs no change.

import fs from 'node:fs';
import path from 'node:path';
import zlib from 'node:zlib';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { MathUtils, NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS, EXTMeshGPUInstancing, EXTTextureWebP } from '@gltf-transform/extensions';
import { dedup, prune, quantize, transformPrimitive, unpartition, weld } from '@gltf-transform/functions';

const here = path.dirname(fileURLToPath(import.meta.url));
const IN = path.resolve(here, '../jonokotha_para_swapped.glb');
const OUT = path.resolve(here, '../../../public/illustrations/vision/neighbourhood.glb.gz');

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(IN);
const root = doc.getRoot();
const buffer = root.listBuffers()[0];
const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
const animated = new Set(root.listAnimations()[0].listChannels().map((c) => c.getTargetNode()));
const instanced = (n) => n.getExtension('EXT_mesh_gpu_instancing') !== null;

// ---------------------------------------------------------------- which pieces move together
const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => {
  const row = i % 4, column = Math.floor(i / 4);
  return [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + row] * b[column * 4 + k], 0);
});
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

// A shape used in several places (trees, benches, rickshaws) is kept once and drawn as copies.
// Joining it into its surroundings would store it again for every place.
const triangles = (mesh) => mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
const uses = new Map();
for (const n of root.listNodes()) if (n.getMesh()) uses.set(n.getMesh(), (uses.get(n.getMesh()) ?? 0) + 1);
const shared = (mesh) => uses.get(mesh) > 1 && triangles(mesh) >= 150;

const scene = root.listScenes()[0];
const top = scene.listChildren()[0];
const groups = new Map(); // node that carries the joined shape -> pieces
const copies = new Map(); // shared shape that stands still -> where it stands
const keep = []; // nodes that go on carrying a shared shape (they move, or are copies already)
function collect(node, anchor, matrix) {
  const mesh = node.getMesh();
  if (mesh && instanced(node)) keep.push(node);
  else if (mesh && shared(mesh)) {
    if (anchor === top) {
      if (!copies.has(mesh)) copies.set(mesh, []);
      copies.get(mesh).push(matrix);
      node.setMesh(null);
    } else keep.push(node);
  } else if (mesh) {
    if (!groups.has(anchor)) groups.set(anchor, []);
    for (const prim of mesh.listPrimitives()) groups.get(anchor).push({ prim, matrix });
    node.setMesh(null);
  }
  for (const child of node.listChildren()) {
    // a node that moves starts its own group; so does the countryside, which the page treats differently
    const own = animated.has(child) || child.getName() === 'OUTER__countryside';
    collect(child, own ? child : anchor, own ? IDENTITY : multiply(matrix, child.getMatrix()));
  }
}
collect(top, top, IDENTITY);

// ---------------------------------------------------------------- which materials can be one
const ids = new Map();
const id = (thing) => { if (!ids.has(thing)) ids.set(thing, ids.size); return ids.get(thing); };
const own = (m) => m.getAlphaMode() === 'BLEND' || m.getEmissiveFactor().some((v) => v > 0);
function kind(m) {
  if (own(m)) return `own${id(m)}`;
  const texture = m.getBaseColorTexture();
  const moved = m.getBaseColorTextureInfo()?.getExtension('KHR_texture_transform');
  return [
    texture ? id(texture) : 'plain',
    moved ? [moved.getOffset(), moved.getScale(), moved.getRotation()].join() : '',
    m.getAlphaMode(), m.getDoubleSided(), m.getRoughnessFactor() < 0.5, m.getMetallicFactor() >= 0.2,
  ].join('|');
}
const joined = new Map();
function joinedMaterial(m) {
  const key = kind(m);
  if (joined.has(key)) return joined.get(key);
  const out = m.clone().setName(`web_${joined.size}`).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
  if (!own(m)) {
    out.setBaseColorFactor([1, 1, 1, 1])
      .setRoughnessFactor(m.getRoughnessFactor() < 0.5 ? 0.45 : 0.85)
      .setMetallicFactor(m.getMetallicFactor() >= 0.2 ? 0.25 : 0);
  }
  joined.set(key, out);
  return out;
}

// ---------------------------------------------------------------- join
const read = (a, i) => a.getElement(i, []);
/** one shape out of many pieces, with as few materials as possible */
function join(name, pieces) {
  const byMaterial = new Map();
  for (const { prim, matrix } of pieces) {
    const source = prim.getMaterial();
    const material = joinedMaterial(source);
    if (!byMaterial.has(material)) byMaterial.set(material, { p: [], n: [], c: [], t: [], i: [] });
    const into = byMaterial.get(material);

    // a plain float copy of the piece, moved into the group's space
    const position = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL');
    const count = position.getCount();
    const floats = (a) => accessor('VEC3', new Float32Array(Array.from({ length: count }, (_, i) => read(a, i)).flat()));
    const index = prim.getIndices();
    const copy = doc.createPrimitive()
      .setAttribute('POSITION', floats(position))
      .setAttribute('NORMAL', floats(normal))
      .setIndices(accessor('SCALAR', index ? new Uint32Array(index.getArray()) : Uint32Array.from({ length: count }, (_, i) => i)));
    transformPrimitive(copy, matrix);

    const first = into.p.length / 3;
    const colour = prim.getAttribute('COLOR_0'), uv = prim.getAttribute('TEXCOORD_0');
    const factor = own(source) ? [1, 1, 1] : source.getBaseColorFactor();
    for (let v = 0; v < count; v++) {
      into.p.push(...read(copy.getAttribute('POSITION'), v));
      into.n.push(...read(copy.getAttribute('NORMAL'), v));
      const tint = colour ? read(colour, v) : [1, 1, 1];
      into.c.push(tint[0] * factor[0], tint[1] * factor[1], tint[2] * factor[2]);
      if (material.getBaseColorTexture()) into.t.push(...(uv ? read(uv, v) : [0, 0]));
    }
    const moved = copy.getIndices();
    for (let k = 0; k < moved.getCount(); k++) into.i.push(first + moved.getScalar(k));
    for (const a of [copy.getAttribute('POSITION'), copy.getAttribute('NORMAL'), moved]) a.dispose();
    copy.dispose();
  }

  const mesh = doc.createMesh(name);
  for (const [material, g] of byMaterial) {
    const prim = doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(g.p)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(g.n)))
      .setAttribute('COLOR_0', accessor('VEC3', new Float32Array(g.c)))
      .setIndices(accessor('SCALAR', g.p.length / 3 > 65535 ? new Uint32Array(g.i) : new Uint16Array(g.i)));
    if (g.t.length) prim.setAttribute('TEXCOORD_0', accessor('VEC2', new Float32Array(g.t)));
    mesh.addPrimitive(prim);
  }
  return mesh;
}

for (const [anchor, pieces] of groups)
  anchor.addChild(doc.createNode(`web__${anchor.getName()}`).setMesh(join(`web_${anchor.getName()}`, pieces)));

const slim = new Map();
const slimmed = (mesh) => {
  if (!slim.has(mesh)) slim.set(mesh, join(`copy_${slim.size}`, mesh.listPrimitives().map((prim) => ({ prim, matrix: IDENTITY }))));
  return slim.get(mesh);
};
for (const node of keep) node.setMesh(slimmed(node.getMesh()));
const instancing = doc.createExtension(EXTMeshGPUInstancing).setRequired(true);
let batches = 0;
for (const [mesh, matrices] of copies) {
  const t = [], r = [], sc = [];
  for (const m of matrices) {
    const position = [0, 0, 0], rotation = [0, 0, 0, 1], scale = [1, 1, 1];
    MathUtils.decompose(m, position, rotation, scale);
    t.push(...position);
    r.push(...rotation);
    sc.push(...scale);
  }
  const batch = instancing.createInstancedMesh()
    .setAttribute('TRANSLATION', accessor('VEC3', new Float32Array(t)))
    .setAttribute('ROTATION', accessor('VEC4', new Float32Array(r)))
    .setAttribute('SCALE', accessor('VEC3', new Float32Array(sc)));
  top.addChild(doc.createNode(`copies__${batches++}`).setMesh(slimmed(mesh)).setExtension('EXT_mesh_gpu_instancing', batch));
}

// empty leftovers go; moving nodes, instances and the hotspot markers stay
(function tidy(node) {
  for (const child of node.listChildren()) tidy(child);
  if (!node.listChildren().length && !node.getMesh() && !instanced(node) && !animated.has(node) && !node.getName().startsWith('HOTSPOT_'))
    node.dispose();
})(top);

// materials of instanced shapes lose their extra maps too
for (const m of root.listMaterials()) m.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null);
await doc.transform(prune({ keepLeaves: true }), dedup());

// ---------------------------------------------------------------- textures
for (const texture of root.listTextures()) {
  const image = sharp(texture.getImage());
  const { width, height } = await image.metadata();
  const cutOut = root.listMaterials().some((m) => m.getBaseColorTexture() === texture && m.getAlphaMode() !== 'OPAQUE');
  // text on signs has to stay readable, leaf shapes need their edges, flat surfaces can be small
  const sign = texture.getName() === 'signboards_para' || (width === 1024 && height === 256);
  const max = sign ? 1024 : cutOut ? 512 : 256;
  const data = await image.resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true })
    .webp({ quality: sign ? 85 : 76, alphaQuality: 85, effort: 6 }).toBuffer();
  texture.setImage(data).setMimeType('image/webp').setURI('');
}
doc.createExtension(EXTTextureWebP).setRequired(true);

// ---------------------------------------------------------------- numbers
// (weld would otherwise also remove the empty hotspot markers)
await doc.transform(weld({ cleanup: false }), quantize({ pattern: /^(NORMAL|COLOR_\d+|TEXCOORD_\d+)$/, quantizeNormal: 8, quantizeColor: 8, quantizeTexcoord: 14, cleanup: false }));
// positions rounded to 2 mm compress far better, and nobody can see the difference
for (const mesh of root.listMeshes())
  for (const prim of mesh.listPrimitives()) {
    const a = prim.getAttribute('POSITION');
    if (a.getArray() instanceof Float32Array) a.setArray(a.getArray().map((v) => Math.round(v * 512) / 512));
  }
await doc.transform(prune({ keepLeaves: true }), unpartition());
root.getAsset().copyright =
  'Contains CC BY 4.0 models: "Coconut Palm" by evolveduk; "Rickshaw" by Indian theft auto (reshmakhatoon78654); ' +
  '"Modern LED Solar Street Light FREE Low Poly" by LordSamueliSolo / Lady Lion Studios. All modified.';

const glb = Buffer.from(await io.writeBinary(doc));
fs.mkdirSync(path.dirname(OUT), { recursive: true });
fs.writeFileSync(OUT, zlib.gzipSync(glb, { level: 9 }));

if (root.listNodes().filter((n) => n.getName().startsWith('HOTSPOT_')).length !== 11) throw new Error('hotspot markers lost');
const calls = root.listNodes().reduce((s, n) => s + (n.getMesh()?.listPrimitives().length ?? 0), 0);
const mb = (n) => `${(n / 1024 / 1024).toFixed(2)} MB`;
console.log(`in   ${mb(fs.statSync(IN).size)}`);
console.log(`out  ${mb(glb.length)}, ${mb(fs.statSync(OUT).size)} to download (gzip)`);
console.log(`draws per frame (before shadows): ${calls}; materials ${root.listMaterials().length}; textures ${root.listTextures().length}`);
console.log(`hotspots ${root.listNodes().filter((n) => n.getName().startsWith('HOTSPOT_')).length}; channels ${root.listAnimations()[0].listChannels().length}`);
