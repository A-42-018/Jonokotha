// Puts a realistic model inside each SWAP__ node of the base neighbourhood.
//
//   npm install
//   npm run swap
//
// Reads  ../jonokotha_para_base.glb (exported from jonokotha_para.html) and models under DIU_ROOT
// (default D:/DIU, only ever read). Writes ../jonokotha_para_swapped.glb. Safe to run again.

import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';
import { NodeIO, getBounds } from '@gltf-transform/core';
import { ALL_EXTENSIONS, KHRMeshQuantization } from '@gltf-transform/extensions';
import {
  dedup, joinPrimitives, mergeDocuments, prune, quantize, simplifyPrimitive,
  transformPrimitive, unpartition, weldPrimitive,
} from '@gltf-transform/functions';
import { MeshoptSimplifier } from 'meshoptimizer';
import { addCountryside } from './countryside.mjs';
import { addDistantTraffic } from './traffic.mjs';

const here = path.dirname(fileURLToPath(import.meta.url));
const DIU = process.env.DIU_ROOT ?? 'D:/DIU';
const MAIN = `${DIU}/antigravity_dhaka`;
const KIT = `${MAIN}/reference/dhaka/assets`;
const PARK = `${MAIN}/trees/park`;
const PARK_TEX = `${MAIN}/reference/vegetation/textures`;
// the park copies of these two lost their colours on export, so the untouched downloads are used
const RAW = `${DIU}/extras/main/reference/props/raw`;
const BASE = path.resolve(here, '../jonokotha_para_base.glb');
const OUT = path.resolve(here, '../jonokotha_para_swapped.glb');
const SIGNS = path.resolve(here, 'signboards.jpg');

const io = new NodeIO().registerExtensions(ALL_EXTENSIONS);
await MeshoptSimplifier.ready;

// ---------------------------------------------------------------- small helpers
const clamp = (v, lo, hi) => Math.min(hi, Math.max(lo, v));
const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const hex = (h) => [1, 3, 5].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255)).concat(1);

/** column-major matrix: turn by `yaw` about Y, then scale in the new axes, then move */
function matrix(yaw, [sx, sy, sz], [tx, ty, tz]) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  return [sx * c, 0, -sz * s, 0, 0, sy, 0, 0, sx * s, 0, sz * c, 0, tx, ty, tz, 1];
}

function bounds(parts, yaw = 0) {
  const c = Math.cos(yaw), s = Math.sin(yaw);
  const min = [Infinity, Infinity, Infinity], max = [-Infinity, -Infinity, -Infinity];
  const v = [];
  for (const { prim } of parts) {
    const pos = prim.getAttribute('POSITION');
    for (let i = 0; i < pos.getCount(); i++) {
      pos.getElement(i, v);
      const p = [c * v[0] + s * v[2], v[1], -s * v[0] + c * v[2]];
      for (let k = 0; k < 3; k++) { min[k] = Math.min(min[k], p[k]); max[k] = Math.max(max[k], p[k]); }
    }
  }
  return { min, max, size: min.map((m, k) => max[k] - m), centre: min.map((m, k) => (m + max[k]) / 2) };
}

function copyPrimitive(doc, prim) {
  const out = doc.createPrimitive().setMode(prim.getMode()).setMaterial(prim.getMaterial());
  for (const semantic of prim.listSemantics()) {
    if (semantic === 'TANGENT' || /^TEXCOORD_[1-9]$/.test(semantic)) continue;
    const a = prim.getAttribute(semantic);
    out.setAttribute(semantic, a.clone().setArray(a.getArray().slice()));
  }
  const idx = prim.getIndices();
  if (idx) out.setIndices(idx.clone().setArray(idx.getArray().slice()));
  return out;
}

/** Splits a primitive into its separate loose pieces. */
function loosePieces(doc, prim) {
  const pos = prim.getAttribute('POSITION');
  const idx = prim.getIndices();
  const n = idx ? idx.getCount() : pos.getCount();
  const parent = [], key = new Map(), v = [];
  const find = (a) => { while (parent[a] !== a) a = parent[a] = parent[parent[a]]; return a; };
  const weldId = (i) => {
    const k = pos.getElement(i, v).map((x) => Math.round(x * 1000)).join();
    if (!key.has(k)) { key.set(k, parent.length); parent.push(parent.length); }
    return key.get(k);
  };
  const tris = [];
  for (let t = 0; t < n; t += 3) {
    const ids = [0, 1, 2].map((j) => (idx ? idx.getScalar(t + j) : t + j));
    const [a, b, c] = ids.map(weldId);
    parent[find(a)] = find(b); parent[find(b)] = find(c);
    tris.push([a, ids]);
  }
  const groups = new Map();
  for (const [a, ids] of tris) {
    const r = find(a);
    if (!groups.has(r)) groups.set(r, []);
    groups.get(r).push(ids);
  }
  return [...groups.values()].map((list) => {
    const remap = new Map(), order = [], indices = [];
    for (const ids of list) for (const i of ids) {
      if (!remap.has(i)) { remap.set(i, order.length); order.push(i); }
      indices.push(remap.get(i));
    }
    const out = doc.createPrimitive().setMaterial(prim.getMaterial());
    for (const semantic of prim.listSemantics()) {
      const a = prim.getAttribute(semantic), width = a.getElementSize(), src = a.getArray();
      const arr = new src.constructor(order.length * width);
      order.forEach((i, j) => { for (let k = 0; k < width; k++) arr[j * width + k] = src[i * width + k]; });
      out.setAttribute(semantic, a.clone().setArray(arr));
    }
    out.setIndices(doc.createAccessor().setType('SCALAR').setArray(new Uint32Array(indices))
      .setBuffer(pos.getBuffer()));
    return out;
  });
}

/** Reads a source file and returns its triangles baked into the file's own world space. */
async function load(file, { skipNode, skipMaterial } = {}) {
  const doc = await io.read(file);
  const parts = [];
  for (const node of doc.getRoot().listNodes()) {
    const mesh = node.getMesh();
    if (!mesh) continue;
    const chain = [];
    for (let p = node; p && p.getName !== undefined && p.propertyType === 'Node'; p = p.getParentNode()) chain.push(p.getName());
    if (skipNode?.(chain)) continue;
    for (const prim of mesh.listPrimitives()) {
      const material = prim.getMaterial()?.getName() ?? '';
      if (skipMaterial?.(material)) continue;
      const copy = copyPrimitive(doc, prim);
      transformPrimitive(copy, node.getWorldMatrix());
      parts.push({ prim: copy, chain, material });
    }
  }
  return { doc, parts };
}

// ---------------------------------------------------------------- material tweaks
function flat(material, { colour, texture, roughness = 0.8, metallic = 0 }) {
  material.setBaseColorFactor(colour ?? [1, 1, 1, 1]).setRoughnessFactor(roughness).setMetallicFactor(metallic);
  if (texture !== undefined) material.setBaseColorTexture(texture);
}

/** Keeps only the colour map: normal and roughness maps are not worth their size on foliage and small props. */
function colourMapOnly(material, roughness = 0.9) {
  material.setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null)
    .setEmissiveTexture(null).setEmissiveFactor([0, 0, 0]).setRoughnessFactor(roughness).setMetallicFactor(0);
}

const fileTexture = (doc, file) => doc.createTexture(path.basename(file, path.extname(file)))
  .setImage(fs.readFileSync(file)).setMimeType(file.endsWith('.png') ? 'image/png' : 'image/jpeg');

function kitMaterials(doc) {
  for (const t of doc.getRoot().listTextures())
    if (t.getName() === 'signboards_dhaka') t.setImage(fs.readFileSync(SIGNS)).setMimeType('image/jpeg').setName('signboards_para');
  // the kit paints its vehicles with a tread-plate texture; plain paint looks right.
  // The colour is darkened to match what it was with the grey texture on top.
  for (const m of doc.getRoot().listMaterials()) {
    if (!/^D5_(BusRed|CngGreen)$/.test(m.getName())) continue;
    const [r, g, b, a] = m.getBaseColorFactor();
    m.setBaseColorTexture(null).setNormalTexture(null).setMetallicRoughnessTexture(null).setOcclusionTexture(null)
      .setBaseColorFactor([r * 0.7, g * 0.7, b * 0.7, a]).setMetallicFactor(0.1).setRoughnessFactor(0.45);
  }
}

function foliage(doc) {
  for (const m of doc.getRoot().listMaterials()) {
    if (/Bark/i.test(m.getName()))
      m.setMetallicRoughnessTexture(null).setOcclusionTexture(null).setRoughnessFactor(0.95).setMetallicFactor(0);
    if (!/Leaves|Flowers/i.test(m.getName())) continue;
    colourMapOnly(m);
    m.setAlphaMode('MASK').setAlphaCutoff(0.3).setDoubleSided(true);
    if (/Leaves/i.test(m.getName())) m.setBaseColorFactor([0.62, 0.9, 0.5, 1]);
    // thin leaf shapes disappear in the distance unless their coverage is boosted
    m.getBaseColorTexture()?.setExtras({ boostAlpha: 1.8 });
  }
}

/**
 * The tree kit's leaf cards are small and mostly empty, so the crowns look bare. Each card is
 * enlarged and gets an upright partner through its middle, which also gives the crown depth seen from the side.
 */
function thickenCrown(doc, parts, grow = 1.6) {
  for (const { prim, material } of parts) {
    if (!/Leaves|Flowers/i.test(material)) continue;
    const pos = prim.getAttribute('POSITION'), normal = prim.getAttribute('NORMAL'), uv = prim.getAttribute('TEXCOORD_0');
    const cards = pos.getCount() / 4;
    if (!Number.isInteger(cards)) throw new Error(`${material}: leaf cards are not quads`);
    const P = new Float32Array(cards * 24), N = new Float32Array(cards * 24), T = new Float32Array(cards * 16), I = [];
    for (let c = 0; c < cards; c++) {
      const q = [0, 1, 2, 3].map((i) => pos.getElement(c * 4 + i, []));
      const mid = [0, 1, 2].map((k) => (q[0][k] + q[1][k] + q[2][k] + q[3][k]) / 4);
      const flatCard = q.map((v) => v.map((x, k) => mid[k] + (x - mid[k]) * grow));
      const across = [0, 1, 2].map((k) => (flatCard[1][k] - flatCard[0][k]) / 2);
      const half = Math.hypot(...[0, 1, 2].map((k) => (flatCard[3][k] - flatCard[0][k]) / 2)) * 0.75;
      const upright = [[-1, -1], [1, -1], [1, 1], [-1, 1]]
        .map(([a, b]) => [mid[0] + a * across[0], mid[1] + b * half, mid[2] + a * across[2]]);
      [flatCard, upright].forEach((card, side) => {
        const first = c * 8 + side * 4;
        card.forEach((v, i) => {
          P.set(v, (first + i) * 3);
          N.set(normal.getElement(c * 4 + i, []), (first + i) * 3);
          T.set(uv.getElement(c * 4 + i, []), (first + i) * 2);
        });
        I.push(first, first + 1, first + 2, first, first + 2, first + 3);
      });
    }
    pos.setArray(P);
    normal.setArray(N);
    uv.setArray(T);
    prim.getIndices().setArray(new Uint32Array(I));
  }
}

// ---------------------------------------------------------------- what replaces what
const kit = (name, extra = {}) => ({ files: [`${KIT}/${name}.glb`], yaw: Math.PI, materials: kitMaterials, ...extra });
const kitVariants = (name, variants, extra = {}) =>
  kit(name, { ...extra, files: variants.map((v) => `${KIT}/${name}_v${v}.glb`) });
/** stretch each axis towards the base model's box, but never by more than a fifth */
const toBox = (src, base) => base.size.map((s, k) => clamp(s / src.size[k], 0.82, 1.2));
const uniform = (f) => () => [f, f, f];
// road vehicles stand on the road surface (y = 0.05), like the base ones
const ROAD = 0.05;

// Every kit model faces -Z, so it is turned half way round to face +Z like the base pieces.
const PIECES = {
  bldg_modern_5f_apt: kitVariants('bldg_modern_5f_apt', [0, 1, 3], { scale: toBox }),
  shophouse_3f_arch: kitVariants('shophouse_3f_arch', [0, 2], { scale: toBox }),
  shophouse_4f_comm: kitVariants('shophouse_4f_comm', [0], { scale: toBox }),
  bldg_mosque_local: kitVariants('bldg_mosque_local', [0], { scale: toBox }),
  bldg_tin_shed_market: kitVariants('bldg_tin_shed_market', [0, 3], { scale: toBox }),
  tea_stall: kit('tea_stall', { scale: toBox }),
  boundary_wall_4m: kit('boundary_wall_4m', { scale: toBox }),
  thela_cart: kit('thela_cart', { scale: uniform(0.9) }),
  // turned a quarter so the cross-arms carry the wires that run along X
  electric_pole: kit('electric_pole', { yaw: Math.PI / 2, scale: uniform(1), anchor: 'origin' }),
  nouka_boat: kit('nouka_boat', { scale: uniform(0.96) }),
  cng_rickshaw: kit('cng_rickshaw', {
    scale: uniform(0.94), ground: ROAD, wheels: 'rubber',
    materials(doc) {
      kitMaterials(doc);
      // see-through glass, so the driver inside still shows
      for (const m of doc.getRoot().listMaterials())
        if (m.getName() === 'D5_Glass') m.setName('D5_Glass_cng').setAlphaMode('BLEND')
          .setBaseColorFactor([0.25, 0.45, 0.5, 0.28]);
    },
  }),
  dhaka_bus: kit('dhaka_bus', { scale: uniform(0.99), ground: ROAD, wheels: 'rubber' }),
  rickshaw: {
    files: [`${RAW}/rickshaw.glb`], yaw: Math.PI / 2, // source faces -X
    scale: (src) => uniform(1.9 / src.size[1])(), ground: ROAD, wheels: 'named', simplify: 0.17,
    materials(doc) {
      for (const m of doc.getRoot().listMaterials()) m.setMetallicFactor(Math.min(m.getMetallicFactor(), 0.15)).setRoughnessFactor(0.7);
    },
  },
  bench: {
    files: [`${PARK}/bench.glb`], yaw: 0, scale: uniform(1),
    materials(doc) {
      for (const m of doc.getRoot().listMaterials()) flat(m, { texture: fileTexture(doc, `${PARK_TEX}/park_bench_0.jpg`) });
    },
  },
  post_bin: {
    files: [`${PARK}/post_bin.glb`], yaw: 0, scale: uniform(1), anchor: 'origin',
    materials(doc) {
      // the source bin is teal; the scene's signs call this one the green bin, so it stays green
      for (const m of doc.getRoot().listMaterials())
        flat(m, { colour: hex(m.getName().endsWith('_0') ? '#23824E' : '#6E7378'), roughness: 0.65 });
    },
  },
  yellow_bin: {
    files: [`${PARK}/yellow_bin.glb`], yaw: 0, scale: uniform(1), anchor: 'origin',
    materials(doc) {
      for (const m of doc.getRoot().listMaterials()) flat(m, { colour: hex('#F2C230'), roughness: 0.65 });
    },
  },
  hydrant: {
    // the file holds two hydrants side by side (clean and aged): only the clean one is used
    files: [`${PARK}/hydrant.glb`], yaw: 0, scale: uniform(1.05), load: { skipMaterial: (m) => m === 'fire_hydrant_aged' },
    materials(doc) {
      for (const m of doc.getRoot().listMaterials())
        if (m.getName() === 'fire_hydrant') flat(m, { texture: fileTexture(doc, `${PARK_TEX}/park_hydrant_0.jpg`), roughness: 0.6 });
    },
  },
  solar_post: {
    // the download comes with its own ground plane and sky ball
    files: [`${RAW}/modern_led_solar_street_light_free_low_poly.glb`],
    load: { skipNode: (chain) => chain.some((n) => /^(Plane_2|Sphere_9)$/.test(n)) },
    yaw: Math.PI, // lamp arm reaches over the road
    scale: (src) => uniform(5.9 / src.size[1])(), anchor: 'foot',
    materials(doc) {
      for (const m of doc.getRoot().listMaterials()) colourMapOnly(m, 0.6);
    },
    textureSize: 128,
  },
  rain_tree_samanea: { files: [`${MAIN}/trees/rain_tree_samanea.glb`], yaw: 0, scale: () => [0.84, 0.87, 0.84], anchor: 'origin', materials: foliage, reshape: thickenCrown, spin: true },
  krishnachura_poinciana: { files: [`${MAIN}/trees/krishnachura_poinciana.glb`], yaw: 0, scale: () => [0.85, 0.89, 0.85], anchor: 'origin', materials: foliage, reshape: thickenCrown, spin: true },
  jackfruit_tree_kathal: { files: [`${MAIN}/trees/jackfruit_tree_kathal.glb`], yaw: 0, scale: () => [0.78, 0.9, 0.78], anchor: 'origin', materials: foliage, reshape: thickenCrown, spin: true },
  // a little narrower than the base crown, so the leaves reach no further into the walls next to them
  tree_banana: { files: [`${MAIN}/trees/user_native/Banana_Tree_1.glb`], yaw: 0, scale: () => [1.08, 0.87, 1.08], anchor: 'origin', spin: true },
  tree_coconut: {
    files: [`${MAIN}/reference/vegetation/sketchfab/rt_coconut.glb`], yaw: 0, anchor: 'origin',
    scale: () => [1.75, 2.32, 2.0],
    materials(doc) {
      for (const m of doc.getRoot().listMaterials()) {
        colourMapOnly(m, 0.85);
        if (m.getAlphaMode() === 'MASK') m.setDoubleSided(true);
      }
    },
    textureSize: 384,
  },
};
// These keep the base model's own shapes:
//   water_lily_pond_cluster   the source file is one small flower and a few tree leaves on its own water
//                             disc; without the disc it looks like litter, the base lilies look far better
//   citizens, birds, the waste van and every BUILD__ piece: no replacement was planned

// ---------------------------------------------------------------- prepare one source file
async function prepare(type, file, piece, baseBox) {
  const { doc, parts } = await load(file, piece.load);
  piece.materials?.(doc);
  piece.reshape?.(doc, parts);

  const raw = bounds(parts, piece.yaw);
  const scale = piece.scale(raw, baseBox);
  let centreX, centreZ;
  if (piece.anchor === 'origin') { centreX = 0; centreZ = 0; }
  else if (piece.anchor === 'foot') {
    // middle of the lowest part of the model (the foot of a post)
    const c = Math.cos(piece.yaw), s = Math.sin(piece.yaw), xs = [], zs = [], v = [];
    for (const { prim } of parts) {
      const pos = prim.getAttribute('POSITION');
      for (let i = 0; i < pos.getCount(); i++) {
        pos.getElement(i, v);
        if (v[1] < raw.min[1] + raw.size[1] * 0.02) { xs.push(c * v[0] + s * v[2]); zs.push(-s * v[0] + c * v[2]); }
      }
    }
    centreX = (Math.min(...xs) + Math.max(...xs)) / 2;
    centreZ = (Math.min(...zs) + Math.max(...zs)) / 2;
  } else { centreX = raw.centre[0]; centreZ = raw.centre[2]; }
  const target = piece.anchor ? [0, 0] : [baseBox.centre[0], baseBox.centre[2]];
  const lift = (piece.ground ?? 0) - raw.min[1] * scale[1];
  const m = matrix(piece.yaw, scale, [target[0] - centreX * scale[0], lift, target[1] - centreZ * scale[2]]);
  for (const p of parts) transformPrimitive(p.prim, m);

  // separate the wheels from the body so the base model's wheel animation can drive them
  let body = parts;
  const wheels = [];
  if (piece.wheels === 'named') {
    const names = [/front$/, /back left$/, /back right$/];
    const owner = (p) => names.findIndex((re) => p.chain.some((n) => /^(tire|wheel spoke) /.test(n) && re.test(n)));
    body = parts.filter((p) => owner(p) < 0);
    names.forEach((_, i) => wheels.push(parts.filter((p) => owner(p) === i)));
  } else if (piece.wheels === 'rubber') {
    const loose = parts.flatMap((p) => loosePieces(doc, p.prim).map((prim) => ({ ...p, prim })));
    const tyres = loose.filter((p) => p.material === 'D5_Rubber').map((p) => bounds([p]).centre);
    const owner = (p) => {
      const b = bounds([p]);
      return b.size[1] < 1.1 && b.size[2] < 1.1 ? tyres.findIndex((t) => Math.hypot(...t.map((x, k) => x - b.centre[k])) < 0.06) : -1;
    };
    body = loose.filter((p) => owner(p) < 0);
    tyres.forEach((_, i) => wheels.push(loose.filter((p) => owner(p) === i)));
  }

  // landmarks used to seat the rickshaw driver (measured before the parts are merged)
  let rig;
  if (type === 'rickshaw') {
    const named = (node) => bounds(parts.filter((p) => p.chain.includes(node))).centre;
    // the saddle is the front-most high part of the "seat" material outside the handlebar group
    const high = [];
    for (const p of parts) {
      if (p.material !== 'seat' || p.chain.includes('break')) continue;
      for (const piece_ of loosePieces(doc, p.prim)) {
        const b = bounds([{ prim: piece_ }]);
        if (b.max[1] > 0.85 && b.centre[2] > -0.25) high.push({ prim: piece_ });
      }
    }
    if (!high.length) throw new Error('rickshaw saddle not found');
    rig = {
      saddle: bounds(high),
      grips: bounds(parts.filter((p) => p.material === 'seat' && p.chain.includes('break'))),
      pedals: [named('right paddle'), named('left paddle')], // [x < 0, x > 0]
    };
    rig.pedals.sort((a, b) => a[0] - b[0]);
  }

  const buildMesh = (name, list, offset) => {
    const byMaterial = new Map();
    for (const p of list) {
      if (offset) transformPrimitive(p.prim, matrix(0, [1, 1, 1], offset.map((x) => -x)));
      weldPrimitive(p.prim);
      const key = p.prim.getMaterial().getName() + '|' + p.prim.listSemantics().sort().join();
      if (!byMaterial.has(key)) byMaterial.set(key, []);
      byMaterial.get(key).push(p.prim);
    }
    const mesh = doc.createMesh(name);
    for (const group of byMaterial.values()) {
      const prim = group.length > 1 ? joinPrimitives(group) : group[0];
      if (piece.simplify && prim.getIndices().getCount() > 600)
        simplifyPrimitive(prim, { simplifier: MeshoptSimplifier, ratio: piece.simplify, error: 0.012 });
      mesh.addPrimitive(prim);
    }
    return mesh;
  };

  const label = path.basename(file, '.glb').replace(/\W+/g, '_');
  const meshes = { body: null, wheels: [] };
  meshes.body = buildMesh(`${type}__${label}`, body);
  wheels.forEach((list, i) => {
    const centre = bounds(list).centre;
    meshes.wheels.push({ centre, mesh: buildMesh(`${type}__${label}__wheel${i}`, list, centre) });
  });

  // keep only the new meshes and what they use
  const keep = new Set([meshes.body, ...meshes.wheels.map((w) => w.mesh)]);
  for (const n of doc.getRoot().listNodes()) n.dispose();
  for (const s of doc.getRoot().listScenes()) s.dispose();
  for (const mesh of doc.getRoot().listMeshes()) if (!keep.has(mesh)) mesh.dispose();
  if (piece.textureSize) for (const t of doc.getRoot().listTextures()) t.setExtras({ maxSize: piece.textureSize });
  return { doc, meshes, rig };
}

// ---------------------------------------------------------------- the swap
const base = await io.read(BASE);
const root = base.getRoot();
const baseScene = root.listScenes()[0];
const animation = root.listAnimations()[0];
const channelsBefore = animation.listChannels().length;
const swaps = root.listNodes().filter((n) => n.getName().startsWith('SWAP__'));
const typeOf = (n) => n.getName().split('__')[1];
const indexOf = (n) => Number(n.getName().split('__')[2]);

/** size of a SWAP node's content in its own frame (before anything is replaced) */
function localBox(node) {
  const clone = (n, doc) => {
    const copy = doc.createNode().setTranslation(n.getTranslation()).setRotation(n.getRotation())
      .setScale(n.getScale()).setMesh(n.getMesh());
    for (const c of n.listChildren()) copy.addChild(clone(c, doc));
    return copy;
  };
  const probe = clone(node, base).setTranslation([0, 0, 0]).setRotation([0, 0, 0, 1]);
  const b = getBounds(probe);
  const drop = (n) => { n.listChildren().forEach(drop); n.dispose(); };
  drop(probe);
  return { min: b.min, max: b.max, size: b.min.map((m, k) => b.max[k] - m), centre: b.min.map((m, k) => (m + b.max[k]) / 2) };
}

const library = new Map();
for (const [type, piece] of Object.entries(PIECES)) {
  const first = swaps.find((n) => typeOf(n) === type);
  if (!first) throw new Error(`no SWAP__${type} in the base model`);
  const baseBox = localBox(first);
  const variants = [];
  for (const file of piece.files) {
    const asset = await prepare(type, file, piece, baseBox);
    const map = mergeDocuments(base, asset.doc);
    variants.push({
      body: map.get(asset.meshes.body),
      wheels: asset.meshes.wheels.map((w) => ({ centre: w.centre, mesh: map.get(w.mesh) })),
      rig: asset.rig,
    });
  }
  library.set(type, variants);
  console.log('prepared', type, `(${variants.length} variant${variants.length > 1 ? 's' : ''})`);
}
for (const s of root.listScenes()) if (s !== baseScene) s.dispose();
root.setDefaultScene(baseScene);

function removeSubtree(node) {
  for (const c of node.listChildren()) removeSubtree(c);
  for (const ch of animation.listChannels()) {
    if (ch.getTargetNode() !== node) continue;
    const sampler = ch.getSampler();
    ch.dispose();
    sampler.dispose();
  }
  node.dispose();
}

/** rotation that points a box's +Y axis along `d` (d lies mostly in the Y-Z plane) */
function aim(d) {
  const len = Math.hypot(...d);
  const [x, y, z] = d.map((v) => v / len);
  const q = [z, 0, -x, 1 + y];
  const n = Math.hypot(...q);
  return q.map((v) => v / n);
}

let trousers;
function seatDriver(swap, keep, asset) {
  const head = keep.find((n) => n.getName().startsWith('driver_head'));
  const shirt = keep.find((n) => n.getName().startsWith('driver_shirt'));
  const { saddle, grips, pedals } = asset.rig;
  // base boxes: shirt 0.30 x 0.44 x 0.22, head about 0.36 tall
  const hip = [0, saddle.max[1] + 0.06, saddle.centre[2]];
  const shoulder = [0, hip[1] + 0.4, hip[2] + 0.17];
  shirt.setTranslation([0, (hip[1] + shoulder[1]) / 2, (hip[2] + shoulder[2]) / 2])
    .setRotation(aim([0, shoulder[1] - hip[1], shoulder[2] - hip[2]]));
  head.setTranslation([0, shoulder[1] + 0.2, shoulder[2] + 0.05]);
  const shirtMesh = shirt.getMesh();
  if (!trousers) {
    const source = shirtMesh.listPrimitives()[0];
    const material = base.createMaterial('driver_trousers').setBaseColorFactor(hex('#333A45')).setRoughnessFactor(0.85).setMetallicFactor(0);
    const prim = source.clone().setMaterial(material);
    trousers = base.createMesh('driver_trousers').addPrimitive(prim);
  }
  const limb = (name, mesh, from, to, thickness) => {
    const d = to.map((v, k) => v - from[k]);
    swap.addChild(base.createNode(`${name}__${swap.getName().slice(6)}`).setMesh(mesh)
      .setTranslation(from.map((v, k) => (v + to[k]) / 2)).setRotation(aim(d))
      .setScale([thickness / 0.3, Math.hypot(...d) / 0.44, thickness / 0.22]));
  };
  [[-1, 'R'], [1, 'L']].forEach(([side, tag], i) => {
    const pedal = pedals[i];
    const foot = [side * 0.12, pedal[1] + 0.04, pedal[2]];
    const knee = [side * 0.13, (hip[1] + foot[1]) / 2 + 0.08, Math.max(hip[2], foot[2]) + 0.16];
    limb(`driver_thigh_${tag}`, trousers, [side * 0.09, hip[1], hip[2]], knee, 0.12);
    limb(`driver_shin_${tag}`, trousers, knee, foot, 0.09);
    limb(`driver_arm_${tag}`, shirtMesh, [side * 0.17, shoulder[1] - 0.04, shoulder[2]], [side * 0.18, grips.max[1], grips.centre[2]], 0.075);
  });
}

const removedWheels = {};
for (const swap of swaps) {
  const type = typeOf(swap);
  const variants = library.get(type);
  if (!variants) continue;
  const n = indexOf(swap);
  const asset = variants[(n - 1) % variants.length];
  const children = swap.listChildren();
  const wheelNodes = children.filter((c) => c.getName().startsWith('wheel_turn'));
  const drivers = children.filter((c) => /^driver_(head|shirt)/.test(c.getName()));
  for (const c of children) if (!wheelNodes.includes(c) && !drivers.includes(c)) removeSubtree(c);

  const body = base.createNode(`real__${type}__${String(n).padStart(2, '0')}`).setMesh(asset.body);
  if (PIECES[type].spin) { const a = n * 2.4; body.setRotation([0, Math.sin(a / 2), 0, Math.cos(a / 2)]); }
  swap.addChild(body);

  if (asset.wheels.length > wheelNodes.length) throw new Error(`${swap.getName()}: more wheels than the base has`);
  wheelNodes.forEach((node, i) => {
    const wheel = asset.wheels[i];
    if (!wheel) { removedWheels[type] = (removedWheels[type] ?? 0) + 1; removeSubtree(node); return; }
    for (const c of node.listChildren()) removeSubtree(c);
    node.setTranslation(wheel.centre);
    node.addChild(base.createNode(`real__${node.getName()}`).setMesh(wheel.mesh));
  });
  if (type === 'rickshaw') seatDriver(swap, drivers, asset);
}

// ---------------------------------------------------------------- the land around it
const mesh = (type) => library.get(type)[0].body;
const countryside = addCountryside(base, baseScene.listChildren()[0], {
  rain: mesh('rain_tree_samanea'),
  jackfruit: mesh('jackfruit_tree_kathal'),
  krishnachura: mesh('krishnachura_poinciana'),
  banana: mesh('tree_banana'),
  coconut: mesh('tree_coconut'),
  boat: mesh('nouka_boat'),
});
console.log('countryside', countryside);
console.log('traffic', await addDistantTraffic(base, root.listNodes().find((n) => n.getName() === 'OUTER__countryside')));

// ---------------------------------------------------------------- size
await base.transform(prune({ keepLeaves: true }), dedup());

for (const texture of root.listTextures()) {
  const users = root.listMaterials();
  const isColour = users.some((m) => m.getBaseColorTexture() === texture);
  const needsAlpha = users.some((m) => m.getBaseColorTexture() === texture && m.getAlphaMode() !== 'OPAQUE');
  const isNormal = users.some((m) => m.getNormalTexture() === texture);
  let image = sharp(texture.getImage());
  const { width, height } = await image.metadata();
  const boost = texture.getExtras().boostAlpha;
  if (boost) image = sharp(await image.ensureAlpha().linear([1, 1, 1, boost], [0, 0, 0, 0]).png().toBuffer());
  // signboards stay sharp (their text), flat surfaces 384, normal and roughness maps 256 / 128
  let max = texture.getName() === 'signboards_para' ? 1024 : isColour ? 384 : isNormal ? 256 : 128;
  if (needsAlpha) max = 512;
  max = Math.min(max, texture.getExtras().maxSize ?? max);
  // canvas signs of the base model keep their size
  if (!texture.getName() && !texture.getExtras().maxSize && width === 1024 && height === 256) max = 1024;
  const resized = image.resize({ width: max, height: max, fit: 'inside', withoutEnlargement: true });
  const out = needsAlpha
    ? { data: await resized.png({ palette: true, quality: 85, effort: 8 }).toBuffer(), type: 'image/png' }
    : { data: await resized.jpeg({ quality: isNormal ? 82 : 76, mozjpeg: true }).toBuffer(), type: 'image/jpeg' };
  if (boost || out.data.length < texture.getImage().length) texture.setImage(out.data).setMimeType(out.type).setURI('');
  texture.setExtras({});
}

await base.transform(
  dedup(),
  quantize({ pattern: /^(NORMAL|COLOR_\d+)$/, quantizeNormal: 8, quantizeColor: 8 }),
  prune({ keepLeaves: true }),
  unpartition(),
);

// the compact normals and vertex colours need this declared
base.createExtension(KHRMeshQuantization).setRequired(true);
// a few source materials carry values just outside the allowed 0..1
for (const m of root.listMaterials())
  m.setRoughnessFactor(clamp(m.getRoughnessFactor(), 0, 1)).setMetallicFactor(clamp(m.getMetallicFactor(), 0, 1));

root.getAsset().copyright =
  'Contains CC BY 4.0 models: "Coconut Palm" by evolveduk; "Rickshaw" by Indian theft auto (reshmakhatoon78654); ' +
  '"Modern LED Solar Street Light FREE Low Poly" by LordSamueliSolo / Lady Lion Studios. All modified. See CREDITS.md.';
await io.write(OUT, base);

// ---------------------------------------------------------------- report
let unique = 0, drawn = 0;
const trisOf = (mesh) => mesh.listPrimitives().reduce((s, p) => s + (p.getIndices() ?? p.getAttribute('POSITION')).getCount() / 3, 0);
for (const mesh of root.listMeshes()) unique += trisOf(mesh);
const copies = (node) => node.getExtension('EXT_mesh_gpu_instancing')?.getAttribute('TRANSLATION').getCount() ?? 1;
for (const node of root.listNodes()) if (node.getMesh()) drawn += trisOf(node.getMesh()) * copies(node);
console.log(`\nwrote ${path.relative(process.cwd(), OUT)}: ${(fs.statSync(OUT).size / 1024 / 1024).toFixed(2)} MB`);
console.log(`triangles: ${Math.round(drawn)} drawn, ${Math.round(unique)} stored`);
console.log(`animation: ${animation.getName()}, channels ${channelsBefore} -> ${animation.listChannels().length}; wheel pivots without a wheel removed:`, removedWheels);
console.log(`textures: ${root.listTextures().length}, ${(root.listTextures().reduce((s, t) => s + t.getImage().length, 0) / 1024 / 1024).toFixed(2)} MB`);
