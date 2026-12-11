// node --env-file=.env scripts/graph-build.mjs [--input data.json] [--out graph] [--neo4j]
// Builds the graph from public data, read with the public (anonymous) key, and writes graph/graph.json.
// --input  reads {agencies, cases} from a file instead, without any network.
// --neo4j  also loads it into Neo4j (NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD).
import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";
import { buildGraph, summary } from "./lib/graph.mjs";
import { loadIntoNeo4j } from "./lib/graph-neo4j.mjs";

const arg = (name, fallback) => { const i = process.argv.indexOf(name); return i > -1 ? process.argv[i + 1] : fallback; };
const out = arg("--out", "graph");
const input = arg("--input");
const terms = JSON.parse(readFileSync(new URL("../src/lib/category-terms.json", import.meta.url), "utf8"));

async function publicRows(path) {
  const url = process.env.NEXT_PUBLIC_SUPABASE_URL, key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
  if (!url || !key) { console.error("Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_ANON_KEY (node --env-file=.env …), or use --input."); process.exit(2); }
  const rows = [];
  for (let from = 0; ; from += 1000) {
    const res = await fetch(`${url}/rest/v1/${path}`, { headers: { apikey: key, authorization: `Bearer ${key}`, range: `${from}-${from + 999}` } });
    if (!res.ok) { console.error(`The database answered ${res.status}.`); process.exit(1); }
    const page = await res.json();
    rows.push(...page);
    if (page.length < 1000) return rows;
  }
}

const data = input ? JSON.parse(readFileSync(input, "utf8")) : {
  agencies: await publicRows("agencies?select=key,name_en,name_bn,categories,source,url,checked_at&order=key"),
  cases: await publicRows("public_cases?select=category,constituency_key,is_demo&order=ref"),
};
const graph = buildGraph({ terms, ...data });
mkdirSync(out, { recursive: true });
writeFileSync(join(out, "graph.json"), JSON.stringify({ built_at: new Date().toISOString(), ...graph }));
console.log(`Wrote ${join(out, "graph.json")}:`, JSON.stringify(summary(graph)));

if (process.argv.includes("--neo4j")) {
  const { NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD } = process.env;
  if (!NEO4J_URI || !NEO4J_USER || !NEO4J_PASSWORD) { console.error("Set NEO4J_URI, NEO4J_USER and NEO4J_PASSWORD."); process.exit(2); }
  const { default: neo4j } = await import("neo4j-driver");
  const driver = neo4j.driver(NEO4J_URI, neo4j.auth.basic(NEO4J_USER, NEO4J_PASSWORD), { disableLosslessIntegers: true });
  try { await loadIntoNeo4j(driver, graph); console.log("Loaded into Neo4j."); }
  finally { await driver.close(); }
}
