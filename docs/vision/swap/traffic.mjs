// Makes the road traffic come out of the distance and drive off into it.
//
// Every road vehicle in the base model drives at a steady speed across 110 m and then starts again, so
// the same vehicle repeated every 110 m along a long road looks like endless traffic with no jump: when
// the real one restarts, a copy is exactly where it was. The copies follow the real vehicle's own
// animation track. Each is a light, one-piece version of it, all eight drawn in a single draw call.

import { EXTMeshGPUInstancing } from '@gltf-transform/extensions';
import { transformPrimitive } from '@gltf-transform/functions';
import sharp from 'sharp';

const LAP = 110;
const SLOTS = [-4, -3, -2, -1, 1, 2, 3, 4]; // up to 495 m out, deep in the haze
const MAX_TRIANGLES = 2500;

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);

/** column-major 4x4 product */
const multiply = (a, b) => Array.from({ length: 16 }, (_, i) => {
  const row = i % 4, column = Math.floor(i / 4);
  return [0, 1, 2, 3].reduce((sum, k) => sum + a[k * 4 + row] * b[column * 4 + k], 0);
});
const IDENTITY = [1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1];

/**
 * Merges every vertex that falls in the same small cube (and has the same colour), then drops the
 * triangles that collapse. Rough, but it works on spokes and rails, which an edge simplifier cannot reduce.
 */
function coarsen({ positions, normals, colours, indices }, cell) {
  const out = { positions: [], normals: [], colours: [], indices: [] };
  const seen = new Map(), counts = [], remap = [];
  for (let v = 0; v < positions.length / 3; v++) {
    const at = positions.slice(v * 3, v * 3 + 3), colour = colours.slice(v * 3, v * 3 + 3);
    const key = [...at.map((x) => Math.round(x / cell)), ...colour.map((x) => x.toFixed(3))].join();
    let n = seen.get(key);
    if (n === undefined) {
      n = counts.length;
      seen.set(key, n);
      counts.push(0);
      out.positions.push(0, 0, 0);
      out.normals.push(0, 0, 0);
      out.colours.push(...colour);
    }
    counts[n]++;
    for (let k = 0; k < 3; k++) {
      out.positions[n * 3 + k] += at[k];
      out.normals[n * 3 + k] += normals[v * 3 + k];
    }
    remap.push(n);
  }
  counts.forEach((count, n) => {
    const length = Math.hypot(...out.normals.slice(n * 3, n * 3 + 3));
    for (let k = 0; k < 3; k++) {
      out.positions[n * 3 + k] /= count;
      out.normals[n * 3 + k] = length > 1e-6 ? out.normals[n * 3 + k] / length : k === 1 ? 1 : 0;
    }
  });
  const faces = new Set();
  for (let t = 0; t < indices.length; t += 3) {
    const tri = [0, 1, 2].map((k) => remap[indices[t + k]]);
    if (new Set(tri).size < 3) continue;
    const key = [...tri].sort((a, b) => a - b).join();
    if (faces.has(key)) continue;
    faces.add(key);
    out.indices.push(...tri);
  }
  return out;
}

export async function addDistantTraffic(doc, group) {
  const root = doc.getRoot();
  const animation = root.listAnimations()[0];
  const buffer = root.listBuffers()[0];
  const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
  const paint = doc.createMaterial('traffic_paint').setRoughnessFactor(0.6).setMetallicFactor(0.05);

  /** the single colour a material reads as from far away */
  async function colourOf(material) {
    const [r, g, b, a] = material.getBaseColorFactor();
    const image = material.getBaseColorTexture()?.getImage();
    if (!image) return a < 1 ? [r * 0.35, g * 0.35, b * 0.35] : [r, g, b];
    const { channels } = await sharp(Buffer.from(image)).stats();
    return [r, g, b].map((v, k) => v * linear(channels[Math.min(k, channels.length - 1)].mean / 255));
  }

  /** all of a vehicle, wheels and driver included, as one shape coloured by vertex */
  async function onePiece(vehicle, name) {
    const parts = [];
    const walk = (node, matrix) => {
      for (const child of node.listChildren()) {
        const m = multiply(matrix, child.getMatrix());
        for (const prim of child.getMesh()?.listPrimitives() ?? []) parts.push({ prim, m });
        walk(child, m);
      }
    };
    walk(vehicle, IDENTITY);

    const positions = [], normals = [], colours = [], indices = [];
    for (const { prim, m } of parts) {
      const copy = doc.createPrimitive();
      for (const semantic of ['POSITION', 'NORMAL']) {
        const source = prim.getAttribute(semantic);
        copy.setAttribute(semantic, source.clone().setArray(source.getArray().slice()));
      }
      const index = prim.getIndices();
      copy.setIndices(index.clone().setArray(index.getArray().slice()));
      transformPrimitive(copy, m);
      const colour = await colourOf(prim.getMaterial());
      const position = copy.getAttribute('POSITION'), normal = copy.getAttribute('NORMAL');
      const first = positions.length / 3;
      for (let i = 0; i < position.getCount(); i++) {
        positions.push(...position.getElement(i, []));
        normals.push(...normal.getElement(i, []));
        colours.push(...colour);
      }
      for (let i = 0; i < copy.getIndices().getCount(); i++) indices.push(first + copy.getIndices().getScalar(i));
      for (const a of [position, normal, copy.getIndices()]) a.dispose();
      copy.dispose();
    }

    const full = { positions, normals, colours, indices };
    let shape = full;
    for (let cell = 0.04; shape.indices.length / 3 > MAX_TRIANGLES; cell *= 1.2) shape = coarsen(full, cell);

    const prim = doc.createPrimitive().setMaterial(paint)
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(shape.positions)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(shape.normals)))
      .setAttribute('COLOR_0', accessor('VEC3', new Float32Array(shape.colours)))
      .setIndices(accessor('SCALAR', new Uint16Array(shape.indices)));
    if (shape.positions.length / 3 > 65535) throw new Error(`${name}: too many vertices`);
    return doc.createMesh(name).addPrimitive(prim);
  }

  const instancing = doc.createExtension(EXTMeshGPUInstancing).setRequired(true);
  const vehicles = root.listNodes().filter((n) => /^MOVE__(rickshaw|cng_rickshaw|dhaka_bus)__/.test(n.getName()));
  const shapes = new Map();
  const triangles = {};
  for (const vehicle of vehicles) {
    const type = vehicle.getName().split('__')[1];
    if (!shapes.has(type)) {
      shapes.set(type, await onePiece(vehicle, `traffic_${type}`));
      triangles[type] = shapes.get(type).listPrimitives()[0].getIndices().getCount() / 3;
    }
    const track = animation.listChannels().find((c) => c.getTargetNode() === vehicle && c.getTargetPath() === 'translation');
    if (!track) throw new Error(`${vehicle.getName()}: no movement to follow`);
    const batch = instancing.createInstancedMesh()
      .setAttribute('TRANSLATION', accessor('VEC3', new Float32Array(SLOTS.flatMap((k) => [k * LAP, 0, 0]))))
      .setAttribute('ROTATION', accessor('VEC4', new Float32Array(SLOTS.flatMap(() => vehicle.getRotation()))));
    const node = doc.createNode(`OUTER__traffic__${vehicle.getName().slice(6)}`)
      .setMesh(shapes.get(type)).setTranslation(vehicle.getTranslation())
      .setExtension('EXT_mesh_gpu_instancing', batch);
    group.addChild(node);
    animation.addChannel(doc.createAnimationChannel()
      .setTargetNode(node).setTargetPath('translation').setSampler(track.getSampler()));
  }
  return { vehicles: vehicles.length, copiesEach: SLOTS.length, triangles };
}
