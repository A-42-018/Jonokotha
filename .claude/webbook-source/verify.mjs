import fs from "node:fs";
import path from "node:path";
import a from "./data/a.mjs"; import b from "./data/b.mjs"; import c from "./data/c.mjs"; import d from "./data/d.mjs"; import e from "./data/e.mjs"; import f from "./data/f.mjs"; import g from "./data/g.mjs";
import "./data/update-2026-12-13.mjs";
import { fileURLToPath } from "node:url";
const here = path.dirname(fileURLToPath(import.meta.url));
const ROOT = path.resolve(here, "../..");
const all = [a,b,c,d,e,f,g].flat();
let bad = 0, checked = 0;
for (const x of all) {
  if (!x.ev) continue;
  for (const part of x.ev.split(" · ")) {
    let p = part.trim().replace(/\s*\(.*\)\s*$/, "");   // drop "(flag_emergency)" style notes
    if (!p) continue;
    checked++;
    const full = path.join(ROOT, p);
    if (!fs.existsSync(full)) { bad++; console.log("MISSING", x.id, "->", part); }
  }
}
console.log("evidence paths checked:", checked, "missing:", bad);

// contrast
const lum = (hex) => { const n = parseInt(hex.slice(1), 16); const ch = [(n>>16)&255,(n>>8)&255,n&255].map(v => { v/=255; return v<=0.03928? v/12.92 : Math.pow((v+0.055)/1.055,2.4); }); return 0.2126*ch[0]+0.7152*ch[1]+0.0722*ch[2]; };
const cr = (f, bg) => { const l1 = lum(f), l2 = lum(bg); const [hi, lo] = l1>l2?[l1,l2]:[l2,l1]; return ((hi+0.05)/(lo+0.05)); };
const pairs = [
 ["ink on cream", "#1b2a22", "#fbf6ec", 4.5], ["ink on paper", "#1b2a22", "#fffdf8", 4.5], ["ink2 on cream", "#3b4a41", "#fbf6ec", 4.5], ["ink2 on paper", "#3b4a41", "#fffdf8", 4.5],
 ["muted on cream", "#55625a", "#fbf6ec", 4.5], ["muted on paper", "#55625a", "#fffdf8", 4.5], ["green-d link on cream", "#005a42", "#fbf6ec", 4.5], ["green-d link on paper", "#005a42", "#fffdf8", 4.5],
 ["deep headings on cream", "#0b3d2e", "#fbf6ec", 4.5], ["brick-d on white (honest h2)", "#9a3412", "#ffffff", 4.5],
 ["built chip text", "#0b3d2e", "#dff0e7", 4.5], ["partial chip text", "#7c2d12", "#fde8da", 4.5], ["planned chip text", "#3b4a41", "#ffffff", 4.5],
 ["white on green (pressed)", "#ffffff", "#006a4e", 4.5], ["white on deep (header)", "#ffffff", "#0b3d2e", 4.5], ["cover sub on deep", "#e9f1ec", "#0b3d2e", 4.5], ["cover stamp on deep", "#d4e6dc", "#0b3d2e", 4.5],
 ["ink on built nav bg", "#1b2a22", "#dff0e7", 4.5], ["brick-d number on cream", "#9a3412", "#fbf6ec", 4.5], ["part-fg on miss bg", "#7c2d12", "#fde8da", 4.5], ["ink on note bg", "#1b2a22", "#f4efe2", 4.5], ["ink2 on note bg", "#3b4a41", "#f4efe2", 4.5],
 ["ink2 on table head", "#0b3d2e", "#efe8d8", 4.5], ["code ink on code bg", "#1b2a22", "#f1ece0", 4.5],
 ["test badge cannot on note bg", "#3b4a41", "#f4efe2", 4.5], ["white on brick-d (fail pressed)", "#ffffff", "#9a3412", 4.5], ["white on muted (not tested pressed)", "#ffffff", "#55625a", 4.5], ["brick-d delete button on white", "#9a3412", "#ffffff", 4.5], ["ink on fail box", "#1b2a22", "#fde8da", 4.5], ["ink on works box", "#1b2a22", "#dff0e7", 4.5],
 ["control border #64748b on white (3:1)", "#64748b", "#ffffff", 3], ["focus ring brick-d on cream (3:1)", "#9a3412", "#fbf6ec", 3], ["muted dashed border on paper (3:1)", "#55625a", "#fffdf8", 3],
];
let lowc = 0;
for (const [n, fg, bg, min] of pairs) { const r = cr(fg, bg); const ok = r >= min; if (!ok) lowc++; console.log((ok?"ok  ":"LOW ")+r.toFixed(2)+"  "+n); }
console.log("contrast pairs below target:", lowc);

// output file scans
const html = fs.readFileSync(process.argv[2] || path.join(ROOT, "docs/webbook/jonokotha-webbook.html"), "utf8");
const ext = html.match(/(?:src|href)\s*=\s*"(?!#)[^"]*"|@import|url\(|https?:\/\/[^\s"'<)]+/g) || [];
console.log("external refs:", ext.length, ext.slice(0,5));
const emoji = html.match(/[\u{1F300}-\u{1FAFF}\u{2600}-\u{27BF}\u{1F900}-\u{1F9FF}\u{FE0F}]/gu) || [];
console.log("emoji chars:", emoji.length, [...new Set(emoji)].slice(0,10));
const scripts = (html.match(/<script/g) || []).length;
console.log("script tags:", scripts);
