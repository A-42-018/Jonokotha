// The land around the neighbourhood: roads that carry on, paddy fields, a river with a bridge,
// villages and tree lines. It is deliberately much plainer than the centre.
//
// Everything sits under one node, OUTER__countryside, so a page can hide it. Trees, houses and boats are
// drawn as instances (one shape, many places), so they add very little to the file and to draw calls.
// The haze that fades it into the sky is the viewer's job (see viewer.html).

import { EXTMeshGPUInstancing } from '@gltf-transform/extensions';

const TILE = 50; // the neighbourhood is a square from -50 to 50
const KEEP_OUT = 53;
const FAR = 520; // how far the ground reaches; the haze hides its edge

const linear = (c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4);
const rgb = (h) => [1, 3, 5].map((i) => linear(parseInt(h.slice(i, i + 2), 16) / 255));

// same colours as the base model's grass and asphalt, so the join does not show
const GRASS = [0.24, 0.49, 0.13];
const ASPHALT = [0.07, 0.08, 0.08];

const riverX = (z) => -78 + 9 * Math.sin(z / 42);
const RIVER_HALF = 7;

// fixed seed: the same countryside on every run
function random(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

/** collects triangles with a colour each, to end up as one shape */
class Shape {
  p = []; n = []; c = []; i = [];

  face(points, colour) {
    const [a, b, c] = points;
    const u = b.map((v, k) => v - a[k]), w = c.map((v, k) => v - a[k]);
    const n = [u[1] * w[2] - u[2] * w[1], u[2] * w[0] - u[0] * w[2], u[0] * w[1] - u[1] * w[0]];
    const len = Math.hypot(...n) || 1;
    const first = this.p.length / 3;
    for (const point of points) {
      this.p.push(...point);
      this.n.push(...n.map((v) => v / len));
      this.c.push(...colour);
    }
    for (let k = 1; k < points.length - 1; k++) this.i.push(first, first + k, first + k + 1);
  }

  /** flat rectangle on the ground, facing up */
  rect(x0, z0, x1, z1, y, colour) {
    this.face([[x0, y, z0], [x0, y, z1], [x1, y, z1], [x1, y, z0]], colour);
  }

  /** box without a bottom */
  box(x0, y0, z0, x1, y1, z1, colour) {
    this.rect(x0, z0, x1, z1, y1, colour);
    this.face([[x0, y0, z1], [x1, y0, z1], [x1, y1, z1], [x0, y1, z1]], colour);
    this.face([[x1, y0, z0], [x0, y0, z0], [x0, y1, z0], [x1, y1, z0]], colour);
    this.face([[x1, y0, z1], [x1, y0, z0], [x1, y1, z0], [x1, y1, z1]], colour);
    this.face([[x0, y0, z0], [x0, y0, z1], [x0, y1, z1], [x0, y1, z0]], colour);
  }

  /** rounded lump (a twenty-sided ball) with soft shading */
  ball([cx, cy, cz], [rx, ry, rz], colour) {
    const t = (1 + Math.sqrt(5)) / 2;
    const raw = [[-1, t, 0], [1, t, 0], [-1, -t, 0], [1, -t, 0], [0, -1, t], [0, 1, t], [0, -1, -t], [0, 1, -t],
      [t, 0, -1], [t, 0, 1], [-t, 0, -1], [-t, 0, 1]];
    const first = this.p.length / 3;
    for (const v of raw) {
      const [x, y, z] = v.map((q) => q / Math.hypot(...v));
      this.p.push(cx + x * rx, cy + y * ry, cz + z * rz);
      this.n.push(x, y, z);
      this.c.push(...colour);
    }
    const faces = [0, 11, 5, 0, 5, 1, 0, 1, 7, 0, 7, 10, 0, 10, 11, 1, 5, 9, 5, 11, 4, 11, 10, 2, 10, 7, 6, 7, 1, 8,
      3, 9, 4, 3, 4, 2, 3, 2, 6, 3, 6, 8, 3, 8, 9, 4, 9, 5, 2, 4, 11, 6, 2, 10, 8, 6, 7, 9, 8, 1];
    this.i.push(...faces.map((f) => first + f));
  }

  mesh(doc, name, material) {
    const buffer = doc.getRoot().listBuffers()[0];
    const accessor = (type, array) => doc.createAccessor().setType(type).setArray(array).setBuffer(buffer);
    return doc.createMesh(name).addPrimitive(doc.createPrimitive().setMaterial(material)
      .setAttribute('POSITION', accessor('VEC3', new Float32Array(this.p)))
      .setAttribute('NORMAL', accessor('VEC3', new Float32Array(this.n)))
      .setAttribute('COLOR_0', accessor('VEC3', new Float32Array(this.c)))
      .setIndices(accessor('SCALAR', this.p.length / 3 > 65535 ? new Uint32Array(this.i) : new Uint16Array(this.i))));
  }
}

// ---------------------------------------------------------------- simple shapes
function house(walls, roof) {
  const s = new Shape();
  const W = 3.4, D = 2.2, H = 2.5, TOP = 4.0, EDGE = 0.4;
  s.box(-W, 0, -D, W, H, D, rgb(walls));
  for (const side of [1, -1]) {
    const z = side * (D + EDGE);
    const slope = [[-W - EDGE, H - 0.1, z], [W + EDGE, H - 0.1, z], [W + EDGE, TOP, 0], [-W - EDGE, TOP, 0]];
    s.face(side > 0 ? slope : slope.reverse(), rgb(roof));
    const x = side * W;
    const gable = [[x, H, D], [x, H, -D], [x, TOP - 0.15, 0]];
    s.face(side > 0 ? gable : gable.reverse(), rgb(walls));
  }
  const front = D + 0.02;
  const panel = (x0, y0, x1, y1, colour) => s.face([[x0, y0, front], [x1, y0, front], [x1, y1, front], [x0, y1, front]], rgb(colour));
  panel(-0.55, 0, 0.55, 1.9, '#5A4632');
  panel(-2.5, 0.9, -1.5, 1.8, '#3E5A66');
  panel(1.5, 0.9, 2.5, 1.8, '#3E5A66');
  return s;
}

function farTree(leaves, lighter) {
  const s = new Shape();
  s.box(-0.3, 0, -0.3, 0.3, 2.6, 0.3, rgb('#7A6147'));
  s.ball([0, 4.2, 0], [3.0, 2.2, 3.0], rgb(leaves));
  s.ball([0.9, 5.4, 0.4], [1.9, 1.6, 1.9], rgb(lighter));
  return s;
}

// ---------------------------------------------------------------- the countryside
/**
 * @param doc    the glTF document being built
 * @param parent node the countryside hangs under
 * @param kit    meshes already in the document: rain, jackfruit, krishnachura, banana, coconut, boat
 */
export function addCountryside(doc, parent, kit) {
  const rnd = random(1971);
  const between = (a, b) => a + rnd() * (b - a);
  const pick = (list) => list[Math.floor(rnd() * list.length)];

  const material = doc.createMaterial('outer_land').setRoughnessFactor(0.95).setMetallicFactor(0);
  const water = doc.createMaterial('outer_water').setRoughnessFactor(0.35).setMetallicFactor(0);
  const land = new Shape(), river = new Shape();

  // grass all round, leaving the neighbourhood itself open
  land.rect(-FAR, -FAR, FAR, -TILE, -0.006, GRASS);
  land.rect(-FAR, TILE, FAR, FAR, -0.006, GRASS);
  land.rect(-FAR, -TILE, -TILE, TILE, -0.006, GRASS);
  land.rect(TILE, -TILE, FAR, TILE, -0.006, GRASS);

  // both roads carry on, with earth shoulders and a broken centre line
  const earth = rgb('#B9A77E'), paint = rgb('#E8E6D8');
  for (const side of [-1, 1]) {
    const span = [TILE * side, FAR * side].sort((a, b) => a - b);
    land.rect(span[0], -6.2, span[1], 6.2, 0.03, earth);
    land.rect(span[0], -4.15, span[1], 4.15, 0.049, ASPHALT);
    land.rect(-5.4, span[0], 5.4, span[1], 0.031, earth);
    land.rect(-3.5, span[0], 3.5, span[1], 0.05, ASPHALT);
    for (let d = TILE + 3; d < FAR - 3; d += 7) {
      const dash = [d * side, (d + 3) * side].sort((a, b) => a - b);
      land.rect(dash[0], -0.1, dash[1], 0.1, 0.062, paint);
      land.rect(-0.1, dash[0], 0.1, dash[1], 0.063, paint);
    }
  }

  // the river and its sandy banks
  for (let z = -FAR; z < FAR; z += 5) {
    const a = riverX(z), b = riverX(z + 5);
    const strip = (shape, half, y, colour) =>
      shape.face([[a - half, y, z], [b - half, y, z + 5], [b + half, y, z + 5], [a + half, y, z]], colour);
    strip(land, RIVER_HALF + 2.2, 0.012, rgb('#C8B98A'));
    strip(river, RIVER_HALF, 0.028, rgb('#5FAFB4'));
  }

  // railings where the road crosses it
  const rail = rgb('#D9D3C2'), mid = riverX(0);
  for (const z of [-5.2, 5.2]) {
    land.box(mid - 10, 0.75, z - 0.15, mid + 10, 1.0, z + 0.15, rail);
    for (let x = mid - 10; x <= mid + 9.7; x += 2.46) land.box(x, 0, z - 0.18, x + 0.36, 0.78, z + 0.18, rail);
  }

  // places for trees, houses and boats, by shape
  const places = new Map();
  const put = (key, x, z, scale = 1, yaw = rnd() * Math.PI * 2, y = 0) => {
    if (!places.has(key)) places.set(key, []);
    places.get(key).push({ t: [x, y, z], yaw, scale });
  };
  const onRoad = (x, z, r) => Math.abs(z) < 6.5 + r || Math.abs(x) < 6 + r;
  const onRiver = (x, z, r) => Math.abs(x - riverX(z)) < RIVER_HALF + 1 + r;
  const inTile = (x, z, r) => Math.abs(x) < KEEP_OUT + r && Math.abs(z) < KEEP_OUT + r;
  const free = (x, z, r) => !onRoad(x, z, r) && !onRiver(x, z, r) && !inTile(x, z, r);

  // villages: a few tin-roofed houses with fruit trees round them
  const villages = [
    [-104, -42], [-106, 50], [-34, -84], [46, -92], [88, -44], [84, 52], [34, 94], [-50, 96],
    [-142, -108], [132, -118], [152, 38], [-24, 166], [-170, 24], [96, 142], [-96, -176], [30, -170],
  ];
  const VILLAGE = 15;
  for (const [vx, vz] of villages) {
    const near = Math.hypot(vx, vz) < 125;
    const houses = 3 + Math.floor(rnd() * 2);
    for (let h = 0; h < houses; h++) {
      const angle = (h / houses) * Math.PI * 2 + between(-0.3, 0.3);
      const x = vx + Math.cos(angle) * 7.5, z = vz + Math.sin(angle) * 7.5;
      // each house turns its door to the yard in the middle
      put(`house${Math.floor(rnd() * 3)}`, x, z, between(0.85, 1.1), Math.atan2(vx - x, vz - z));
    }
    for (let k = 0; k < 7; k++) {
      const angle = (k / 7) * Math.PI * 2 + between(0, 0.6), far = between(12, 15);
      const x = vx + Math.cos(angle) * far, z = vz + Math.sin(angle) * far;
      if (!free(x, z, 1.5)) continue;
      if (!near) put(`far${k % 2}`, x, z, between(0.7, 1.1));
      else if (k === 0) put('coconut', x, z, between(0.75, 0.95));
      else if (k % 2) put('banana', x, z, between(0.9, 1.3));
      else put('jackfruit', x, z, between(0.8, 1.1));
    }
  }

  // shade trees along the road where it leaves the neighbourhood
  for (const x of [-60, -68, 57, 68])
    for (const z of [-9.2, 9.2]) put(Math.abs(x) < 61 ? 'rain' : pick(['rain', 'krishnachura']), x, z, between(0.95, 1.1));
  for (const z of [-60, -72, 60, 72])
    for (const x of [-8, 8]) put(pick(['jackfruit', 'jackfruit', 'krishnachura']), x, z, between(0.85, 1.05));

  // trees along the river
  for (let z = -230, k = 0; z < 230; z += 13, k++) {
    const side = k % 2 ? 1 : -1;
    const x = riverX(z) + side * between(11, 14), at = z + between(-3, 3);
    if (onRoad(x, at, 4) || inTile(x, at, 2)) continue;
    if (Math.abs(at) < 80) put(k % 3 === 0 ? 'coconut' : 'banana', x, at, between(0.8, 1.05));
    else put(`far${k % 2}`, x, at, between(0.6, 0.9));
  }

  // paddy fields: rows of uneven plots, each with a narrow earth bank round it
  const crops = ['#8CBB4E', '#8CBB4E', '#A6C655', '#A6C655', '#6FA544', '#6FA544', '#C7BC5C', '#D6C470', '#9DB98A', '#A58E62'];
  const bank = rgb('#AD9C6C');
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      let z = 9;
      while (z < 215) {
        const depth = between(10, 19);
        let x = z < KEEP_OUT + 2 ? KEEP_OUT + 2 : 8;
        while (x < 215) {
          const width = between(12, 27);
          const [x0, x1] = [x * sx, (x + width) * sx].sort((a, b) => a - b);
          const [z0, z1] = [z * sz, (z + depth) * sz].sort((a, b) => a - b);
          const cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;
          const nearRiver = [z0, cz, z1].some((q) => x0 < riverX(q) + 16 && x1 > riverX(q) - 16);
          const nearVillage = villages.some(([vx, vz]) =>
            Math.hypot(vx - Math.min(x1, Math.max(x0, vx)), vz - Math.min(z1, Math.max(z0, vz))) < VILLAGE);
          // some plots are left as grass, so the pattern does not look like tiles
          if (!nearRiver && !nearVillage && rnd() > 0.12) {
            land.rect(x0 + 0.35, z0 + 0.35, x1 - 0.35, z1 - 0.35, 0.008, bank);
            land.rect(x0 + 1.0, z0 + 1.0, x1 - 1.0, z1 - 1.0, 0.018, rgb(pick(crops)));
          }
          x += width;
        }
        z += depth;
      }
    }
  }

  // far tree clumps, then a belt that closes the horizon
  for (let clump = 0; clump < 55; clump++) {
    const angle = rnd() * Math.PI * 2, far = between(110, 230);
    const cx = Math.cos(angle) * far, cz = Math.sin(angle) * far;
    for (let k = 0; k < 7; k++) {
      const x = cx + between(-9, 9), z = cz + between(-9, 9);
      if (free(x, z, 3)) put(`far${k % 2}`, x, z, between(0.7, 1.25));
    }
  }
  for (let k = 0; k < 330; k++) {
    const angle = (k / 330) * Math.PI * 2, far = between(238, 300);
    const x = Math.cos(angle) * far, z = Math.sin(angle) * far;
    if (!onRoad(x, z, 3) && !onRiver(x, z, 3)) put(`far${k % 2}`, x, z, between(1.2, 2.1));
  }

  // two boats out on the river
  put('boat', riverX(-24) - 1.5, -24, 1.1, Math.atan(9 / 42 * Math.cos(-24 / 42)), -0.03);
  put('boat', riverX(34) + 2, 34, 1.1, Math.atan(9 / 42 * Math.cos(34 / 42)), -0.03);

  // ---------------------------------------------------------------- into the file
  const shapes = {
    house0: house('#E8DDC2', '#A9553A').mesh(doc, 'outer_house_cream', material),
    house1: house('#C3D6D4', '#8F989B').mesh(doc, 'outer_house_blue', material),
    house2: house('#D29A78', '#4F7F66').mesh(doc, 'outer_house_clay', material),
    far0: farTree('#3F7A35', '#549242').mesh(doc, 'outer_tree_dark', material),
    far1: farTree('#568F3C', '#6FA549').mesh(doc, 'outer_tree_light', material),
    ...kit,
  };

  const group = doc.createNode('OUTER__countryside');
  parent.addChild(group);
  group.addChild(doc.createNode('OUTER__land').setMesh(land.mesh(doc, 'outer_land', material)));
  group.addChild(doc.createNode('OUTER__river').setMesh(river.mesh(doc, 'outer_river', water)));

  const instancing = doc.createExtension(EXTMeshGPUInstancing).setRequired(true);
  const buffer = doc.getRoot().listBuffers()[0];
  const accessor = (type, values) => doc.createAccessor().setType(type).setArray(new Float32Array(values)).setBuffer(buffer);
  for (const [key, list] of [...places].sort(([a], [b]) => a.localeCompare(b))) {
    if (!shapes[key]) throw new Error(`countryside: no shape for "${key}"`);
    const batch = instancing.createInstancedMesh()
      .setAttribute('TRANSLATION', accessor('VEC3', list.flatMap((p) => p.t)))
      .setAttribute('ROTATION', accessor('VEC4', list.flatMap((p) => [0, Math.sin(p.yaw / 2), 0, Math.cos(p.yaw / 2)])))
      .setAttribute('SCALE', accessor('VEC3', list.flatMap((p) => [p.scale, p.scale, p.scale])));
    group.addChild(doc.createNode(`OUTER__${key}`).setMesh(shapes[key]).setExtension('EXT_mesh_gpu_instancing', batch));
  }

  return Object.fromEntries([...places].map(([key, list]) => [key, list.length]));
}
