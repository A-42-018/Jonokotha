// Lists every SWAP__ node's local size, and every animation channel that targets a node inside one.
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
const doc = await io.read(process.argv[2] ?? '../jonokotha_para_base.glb');
const root = doc.getRoot();
const nodes = root.listNodes();
const parent = new Map();
for (const n of nodes) for (const c of n.listChildren()) parent.set(c, n);
const swapOf = (n) => { for (let p = n; p; p = parent.get(p)) if (p.getName().startsWith('SWAP__')) return p; return null; };

const inside = {};
let outside = 0;
for (const a of root.listAnimations()) {
  console.log('clip', a.getName(), 'channels', a.listChannels().length);
  for (const ch of a.listChannels()) {
    const n = ch.getTargetNode();
    const s = swapOf(n);
    if (!s) { outside++; continue; }
    const key = s.getName().replace(/__\d+$/, '');
    const what = `${n === s ? '(SWAP itself)' : n.getName().replace(/__\d+(_fix\d+)?$/, '')}.${ch.getTargetPath()}`;
    ((inside[key] ??= {})[what] ??= []).push(s.getName().slice(-2));
  }
}
console.log('channels outside SWAP__:', outside);
for (const [k, v] of Object.entries(inside)) {
  console.log(k);
  for (const [w, list] of Object.entries(v)) console.log('   ', w, 'x', list.length);
}

// local bounds per type (measured with the SWAP node's own transform removed)
const seen = new Set();
const scene = root.listScenes()[0];
for (const n of nodes) {
  if (!n.getName().startsWith('SWAP__')) continue;
  const type = n.getName().split('__')[1];
  if (seen.has(type)) continue;
  seen.add(type);
  const t = n.getTranslation(), r = n.getRotation(), p = parent.get(n);
  p.removeChild(n); scene.addChild(n);
  n.setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]);
  const b = getBounds(n);
  scene.removeChild(n); p.addChild(n); n.setTranslation(t).setRotation(r);
  const f = (a) => a.map((v) => v.toFixed(2)).join(', ');
  console.log(type.padEnd(26), 'size', f([0, 1, 2].map((i) => b.max[i] - b.min[i])), '| min', f(b.min), '| max', f(b.max));
}
console.log('SWAP', nodes.filter((n) => n.getName().startsWith('SWAP__')).length,
  'MOVE', nodes.filter((n) => n.getName().startsWith('MOVE__')).length,
  'HOTSPOT', nodes.filter((n) => n.getName().startsWith('HOTSPOT_')).length);
