/**
 * A tiny QR Code generator (WP 2). Byte mode, error-correction level L, versions 1 to 10 (up to 271 bytes): enough for a verify link.
 * No dependency and no data leaves the device; it is imported only by the receipt component. Written from the public ISO/IEC 18004 description.
 * `qrMatrix` returns rows of booleans (true = dark module) without the quiet zone; `qrSvgPath` turns it into one SVG path.
 */

// Level L: [data codewords per block list..., ec codewords per block, block sizes]. Index = version - 1.
const L_TABLE: { ec: number; blocks: number[] }[] = [
  { ec: 7, blocks: [19] }, { ec: 10, blocks: [34] }, { ec: 15, blocks: [55] }, { ec: 20, blocks: [80] }, { ec: 26, blocks: [108] },
  { ec: 18, blocks: [68, 68] }, { ec: 20, blocks: [78, 78] }, { ec: 24, blocks: [97, 97] }, { ec: 30, blocks: [116, 116] }, { ec: 18, blocks: [68, 68, 69, 69] },
];
const ALIGN: number[][] = [[], [6, 18], [6, 22], [6, 26], [6, 30], [6, 34], [6, 22, 38], [6, 24, 42], [6, 26, 46], [6, 28, 50]];

export const QR_MAX_BYTES = 271;

// Galois field GF(256), primitive polynomial 0x11d.
const EXP = new Uint8Array(512), LOG = new Uint8Array(256);
for (let i = 0, x = 1; i < 255; i++) { EXP[i] = x; LOG[x] = i; x <<= 1; if (x & 0x100) x ^= 0x11d; }
for (let i = 255; i < 512; i++) EXP[i] = EXP[i - 255];
const gmul = (a: number, b: number) => (a === 0 || b === 0 ? 0 : EXP[LOG[a] + LOG[b]]);

/** Reed-Solomon generator polynomial of the given degree (coefficients without the leading 1). */
function generator(deg: number): number[] {
  let g = [1];
  for (let i = 0; i < deg; i++) {
    const next = new Array(g.length + 1).fill(0);
    for (let j = 0; j < g.length; j++) { next[j] ^= g[j]; next[j + 1] ^= gmul(g[j], EXP[i]); }
    g = next;
  }
  return g.slice(1);
}
/** Remainder of data(x) * x^deg divided by the generator: the error-correction codewords. */
export function rsRemainder(data: number[], deg: number): number[] {
  const g = generator(deg), r = new Array(deg).fill(0);
  for (const d of data) {
    const f = d ^ r.shift()!;
    r.push(0);
    for (let i = 0; i < deg; i++) r[i] ^= gmul(g[i], f);
  }
  return r;
}

function bitsOf(bytes: Uint8Array, version: number): number[] {
  const bits: number[] = [];
  const put = (v: number, n: number) => { for (let i = n - 1; i >= 0; i--) bits.push((v >>> i) & 1); };
  put(0b0100, 4);
  put(bytes.length, version >= 10 ? 16 : 8);
  for (const b of bytes) put(b, 8);
  return bits;
}

/** The interleaved data + error-correction codewords for a payload (exported for tests). */
export function qrCodewords(text: string): { version: number; words: number[]; dataWords: number } {
  const bytes = new TextEncoder().encode(text);
  if (bytes.length > QR_MAX_BYTES) throw new RangeError("QR payload too long");
  let version = 0;
  for (let v = 1; v <= 10; v++) {
    const cap = L_TABLE[v - 1].blocks.reduce((a, b) => a + b, 0) * 8;
    if (4 + (v >= 10 ? 16 : 8) + bytes.length * 8 <= cap) { version = v; break; }
  }
  if (!version) throw new RangeError("QR payload too long");
  const { ec, blocks } = L_TABLE[version - 1];
  const total = blocks.reduce((a, b) => a + b, 0);
  const bits = bitsOf(bytes, version);
  for (let i = 0; i < 4 && bits.length < total * 8; i++) bits.push(0);
  while (bits.length % 8) bits.push(0);
  const data: number[] = [];
  for (let i = 0; i < bits.length; i += 8) data.push(parseInt(bits.slice(i, i + 8).join(""), 2));
  for (let pad = 0xec; data.length < total; pad ^= 0xec ^ 0x11) data.push(pad);
  const dataBlocks: number[][] = [], ecBlocks: number[][] = [];
  let at = 0;
  for (const n of blocks) { const d = data.slice(at, at + n); at += n; dataBlocks.push(d); ecBlocks.push(rsRemainder(d, ec)); }
  const words: number[] = [];
  const maxLen = Math.max(...blocks);
  for (let i = 0; i < maxLen; i++) for (const d of dataBlocks) if (i < d.length) words.push(d[i]);
  for (let i = 0; i < ec; i++) for (const e of ecBlocks) words.push(e[i]);
  return { version, words, dataWords: total };
}

const MASKS: ((x: number, y: number) => boolean)[] = [
  (x, y) => (x + y) % 2 === 0, (_x, y) => y % 2 === 0, (x) => x % 3 === 0, (x, y) => (x + y) % 3 === 0,
  (x, y) => (Math.floor(y / 2) + Math.floor(x / 3)) % 2 === 0, (x, y) => ((x * y) % 2) + ((x * y) % 3) === 0,
  (x, y) => (((x * y) % 2) + ((x * y) % 3)) % 2 === 0, (x, y) => (((x + y) % 2) + ((x * y) % 3)) % 2 === 0,
];

/** 15-bit format information for level L and a mask (BCH(15,5), then XOR 0x5412). */
export function formatBits(mask: number): number {
  const data = (0b01 << 3) | mask; // level L = 01
  let r = data << 10;
  for (let i = 14; i >= 10; i--) if ((r >>> i) & 1) r ^= 0x537 << (i - 10);
  return ((data << 10) | r) ^ 0x5412;
}
/** 18-bit version information (BCH(18,6)) for versions 7 and up. */
export function versionBits(version: number): number {
  let r = version << 12;
  for (let i = 17; i >= 12; i--) if ((r >>> i) & 1) r ^= 0x1f25 << (i - 12);
  return (version << 12) | r;
}

export interface QrMatrix { size: number; version: number; rows: boolean[][] }

export function qrMatrix(text: string): QrMatrix {
  const { version, words } = qrCodewords(text);
  const size = 17 + 4 * version;
  const mod: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false));
  const fn: boolean[][] = Array.from({ length: size }, () => new Array(size).fill(false)); // function-pattern modules
  const set = (x: number, y: number, dark: boolean) => { mod[y][x] = dark; fn[y][x] = true; };

  const finder = (cx: number, cy: number) => {
    for (let dy = -4; dy <= 4; dy++) for (let dx = -4; dx <= 4; dx++) {
      const x = cx + dx, y = cy + dy;
      if (x < 0 || y < 0 || x >= size || y >= size) continue;
      const d = Math.max(Math.abs(dx), Math.abs(dy));
      set(x, y, d !== 2 && d !== 4);
    }
  };
  finder(3, 3); finder(size - 4, 3); finder(3, size - 4);
  for (let i = 8; i < size - 8; i++) { set(6, i, i % 2 === 0); set(i, 6, i % 2 === 0); } // timing
  const pos = ALIGN[version - 1];
  for (const cy of pos) for (const cx of pos) {
    if ((cx === 6 && cy === 6) || (cx === 6 && cy === size - 7) || (cx === size - 7 && cy === 6)) continue;
    for (let dy = -2; dy <= 2; dy++) for (let dx = -2; dx <= 2; dx++) set(cx + dx, cy + dy, Math.max(Math.abs(dx), Math.abs(dy)) !== 1);
  }
  // Reserve format areas (written per mask below) and the always-dark module.
  const putFormat = (mask: number) => {
    const f = formatBits(mask);
    const bit = (i: number) => ((f >>> i) & 1) === 1;
    for (let i = 0; i <= 5; i++) set(8, i, bit(i));
    set(8, 7, bit(6)); set(8, 8, bit(7)); set(7, 8, bit(8));
    for (let i = 9; i < 15; i++) set(14 - i, 8, bit(i));
    for (let i = 0; i < 8; i++) set(size - 1 - i, 8, bit(i));
    for (let i = 8; i < 15; i++) set(8, size - 15 + i, bit(i));
    set(8, size - 8, true);
  };
  putFormat(0);
  if (version >= 7) {
    const v = versionBits(version);
    for (let i = 0; i < 18; i++) {
      const dark = ((v >>> i) & 1) === 1, a = size - 11 + (i % 3), b = Math.floor(i / 3);
      set(a, b, dark); set(b, a, dark);
    }
  }

  // Place the data bits in the zigzag order.
  const bits: number[] = [];
  for (const w of words) for (let i = 7; i >= 0; i--) bits.push((w >>> i) & 1);
  let k = 0;
  for (let right = size - 1; right >= 1; right -= 2) {
    if (right === 6) right = 5;
    for (let v = 0; v < size; v++) {
      for (let j = 0; j < 2; j++) {
        const x = right - j, up = ((right + 1) & 2) === 0, y = up ? size - 1 - v : v;
        if (!fn[y][x] && k < bits.length) { mod[y][x] = bits[k] === 1; k++; }
      }
    }
  }

  let best: boolean[][] | null = null, bestScore = Infinity;
  for (let m = 0; m < 8; m++) {
    const grid = mod.map((row, y) => row.map((d, x) => (fn[y][x] ? d : d !== MASKS[m](x, y))));
    const saved = mod.map((r) => r.slice());
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) mod[y][x] = grid[y][x];
    putFormat(m);
    const score = penalty(mod);
    if (score < bestScore) { bestScore = score; best = mod.map((r) => r.slice()); }
    for (let y = 0; y < size; y++) for (let x = 0; x < size; x++) mod[y][x] = saved[y][x];
  }
  return { size, version, rows: best! };
}

function penalty(g: boolean[][]): number {
  const n = g.length;
  let score = 0;
  const runs = (line: boolean[]) => {
    let s = 0, run = 1;
    for (let i = 1; i <= line.length; i++) {
      if (i < line.length && line[i] === line[i - 1]) run++; else { if (run >= 5) s += run - 2; run = 1; }
    }
    // finder-like 1:1:3:1:1 with 4 light modules on a side
    const str = line.map((d) => (d ? "1" : "0")).join("");
    for (const p of ["10111010000", "00001011101"]) { let at = str.indexOf(p); while (at >= 0) { s += 40; at = str.indexOf(p, at + 1); } }
    return s;
  };
  for (let y = 0; y < n; y++) score += runs(g[y]);
  for (let x = 0; x < n; x++) score += runs(g.map((r) => r[x]));
  for (let y = 0; y < n - 1; y++) for (let x = 0; x < n - 1; x++) if (g[y][x] === g[y][x + 1] && g[y][x] === g[y + 1][x] && g[y][x] === g[y + 1][x + 1]) score += 3;
  const dark = g.reduce((a, r) => a + r.filter(Boolean).length, 0);
  score += Math.floor(Math.abs((dark * 100) / (n * n) - 50) / 5) * 10;
  return score;
}

/** One SVG path (run-length rectangles) for the dark modules; coordinates are module units, with a 4-module quiet zone added. */
export function qrSvg(text: string): { size: number; path: string } {
  const { size, rows } = qrMatrix(text);
  let path = "";
  rows.forEach((row, y) => {
    let x = 0;
    while (x < size) {
      if (!row[x]) { x++; continue; }
      let e = x; while (e < size && row[e]) e++;
      path += `M${x + 4} ${y + 4}h${e - x}v1h${x - e}z`;
      x = e;
    }
  });
  return { size: size + 8, path };
}
