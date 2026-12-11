// Compares the swapped model with the base one: node names, animation, footprint of every swapped piece,
// and whether it still touches the ground. Exits with an error if something is missing.
//   npm run verify
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const here = path.dirname(fileURLToPath(import.meta.url));
const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const files = ['../jonokotha_para_base.glb', '../jonokotha_para_swapped.glb'].map((f) => path.resolve(here, f));
const [base, out] = await Promise.all(files.map((f) => io.read(f)));

let failed = 0;
const check = (ok, text) => { console.log(`${ok ? 'ok  ' : 'FAIL'} ${text}`); if (!ok) failed++; };
const byName = (doc) => new Map(doc.getRoot().listNodes().map((n) => [n.getName(), n]));
const a = byName(base), b = byName(out);

for (const prefix of ['SWAP__', 'MOVE__', 'HOTSPOT_', 'BUILD__', 'GROUND__']) {
  const wanted = [...a.keys()].filter((n) => n.startsWith(prefix));
  const missing = wanted.filter((n) => !b.has(n));
  check(!missing.length, `${prefix} ${wanted.length - missing.length}/${wanted.length} names kept ${missing.slice(0, 5).join(' ')}`);
}
check([...b.keys()].filter((n) => n.startsWith('HOTSPOT_')).length === 11, '11 hotspots');
check([...b].filter(([n]) => n.startsWith('HOTSPOT_')).every(([n, node]) =>
  JSON.stringify(node.getExtras()) === JSON.stringify(a.get(n).getExtras())), 'hotspot categories unchanged');

// transforms of the named nodes are the layout: they must not move
const moved = [...a.keys()].filter((n) => /^(SWAP__|MOVE__|HOTSPOT_|BUILD__)/.test(n) && b.has(n))
  .filter((n) => JSON.stringify([a.get(n).getTranslation(), a.get(n).getRotation()]) !== JSON.stringify([b.get(n).getTranslation(), b.get(n).getRotation()]));
check(!moved.length, `named nodes keep their position and rotation ${moved.slice(0, 5).join(' ')}`);

const clips = out.getRoot().listAnimations();
check(clips.length === 1 && clips[0].getName() === 'scene_loop', `one clip: ${clips.map((c) => c.getName())}`);
const channels = (doc) => doc.getRoot().listAnimations()[0].listChannels().map((c) => `${c.getTargetNode()?.getName()}.${c.getTargetPath()}`);
const kept = new Set(channels(out));
const lost = channels(base).filter((c) => !kept.has(c));
check(!kept.has('undefined.rotation') && !kept.has('undefined.translation'), 'no channel without a target');
check(lost.every((c) => c.startsWith('wheel_turn')), `channels ${channels(base).length} -> ${kept.size}; only spare wheel pivots dropped (${lost.length})`);
const duration = Math.max(...clips[0].listSamplers().map((s) => s.getInput().getMax([])[0]));
check(Math.abs(duration - 40) < 0.01, `clip length ${duration.toFixed(2)} s`);

// size of each swapped piece in its own frame, against the base piece
function local(node) {
  const t = node.getTranslation(), r = node.getRotation(), parent = node.getParentNode();
  const scene = node.listParents().find((p) => p.propertyType === 'Scene');
  node.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]);
  const chain = [];
  for (let p = parent; p; p = p.getParentNode()) chain.push([p, p.getTranslation(), p.getRotation(), p.getScale()]);
  for (const [p] of chain) p.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]).setScale([1, 1, 1]);
  const box = getBounds(node);
  node.setTranslation(t).setRotation(r);
  for (const [p, pt, pr, ps] of chain) p.setTranslation(pt).setRotation(pr).setScale(ps);
  void scene;
  return box;
}
const swapped = (n) => b.get(n).listChildren().some((c) => c.getName().startsWith('real__'));
const types = new Map();
for (const name of [...a.keys()].filter((n) => n.startsWith('SWAP__'))) {
  const type = name.split('__')[1];
  if (!types.has(type)) types.set(type, []);
  types.get(type).push(name);
}
console.log('\ntype                      count  swapped  base  w x h x d       ->  new  w x h x d       bottom base/new');
const f = (v) => v.map((x) => x.toFixed(1)).join(' x ').padEnd(18);
for (const [type, names] of types) {
  const A = local(a.get(names[0])), B = local(b.get(names[0]));
  const size = (box) => [0, 1, 2].map((k) => box.max[k] - box.min[k]);
  const done = names.filter(swapped).length;
  console.log(`${type.padEnd(26)}${String(names.length).padStart(5)}  ${String(done).padStart(7)}  ${f(size(A))} ->  ${f(size(B))} ${A.min[1].toFixed(2)} / ${B.min[1].toFixed(2)}`);
  for (const n of names) {
    const dy = local(b.get(n)).min[1] - local(a.get(n)).min[1];
    if (Math.abs(dy) > 0.16) check(false, `${n} bottom moved ${dy.toFixed(2)} m`);
  }
}

const trisOf = (mesh) => mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
const copies = (n) => n.getExtension('EXT_mesh_gpu_instancing')?.getAttribute('TRANSLATION').getCount() ?? 1;
const drawn = out.getRoot().listNodes().reduce((s, n) => s + (n.getMesh() ? trisOf(n.getMesh()) * copies(n) : 0), 0);
const stored = out.getRoot().listMeshes().reduce((s, m) => s + trisOf(m), 0);
const bytes = fs.statSync(files[1]).size;
console.log('');
check(bytes < 6 * 1024 * 1024, `file ${(bytes / 1024 / 1024).toFixed(2)} MB (limit 6)`);
console.log(`     ${Math.round(drawn)} triangles drawn, ${Math.round(stored)} stored, ${out.getRoot().listTextures().length} textures`);
console.log(`     extensions: ${out.getRoot().listExtensionsRequired().map((e) => e.extensionName).join(', ') || 'none required'}`);
process.exit(failed ? 1 : 0);
