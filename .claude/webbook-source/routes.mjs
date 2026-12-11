import fs from "node:fs";
import path from "node:path";
import a from "./data/a.mjs"; import b from "./data/b.mjs"; import c from "./data/c.mjs"; import d from "./data/d.mjs"; import e from "./data/e.mjs"; import f from "./data/f.mjs"; import g from "./data/g.mjs";
import "./data/update-2026-12-11.mjs";
import { fileURLToPath } from "node:url";
const APP = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "../../src/app");
const all = [a,b,c,d,e,f,g].flat();
function match(dir, segs) {
  if (!segs.length) return fs.existsSync(path.join(dir, "page.tsx")) || fs.existsSync(path.join(dir, "route.ts"));
  const [s, ...rest] = segs;
  let ents = []; try { ents = fs.readdirSync(dir, { withFileTypes: true }).filter(x => x.isDirectory()); } catch { return false; }
  if (s.startsWith("[")) { return ents.some(x => /^\[/.test(x.name) && match(path.join(dir, x.name), rest)); }
  if (fs.existsSync(path.join(dir, s)) && match(path.join(dir, s), rest)) return true;
  // route groups like (x)
  return ents.some(x => /^\(/.test(x.name) && match(path.join(dir, x.name), segs));
}
let bad = 0, n = 0;
for (const x of all) {
  if (!x.where || x.where === "every page") continue;
  for (const r0 of x.where.split(", ")) {
    n++;
    let r = r0.replace(/\?.*$/, "").replace(/…$/, "");
    if (r === "/") r = "";
    const segs = r.split("/").filter(Boolean);
    if (!match(APP, segs)) { bad++; console.log("NO ROUTE", x.id, r0); }
  }
}
console.log("routes checked", n, "unmatched", bad);
