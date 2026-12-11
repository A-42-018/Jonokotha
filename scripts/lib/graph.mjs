// WP C: a small read-only graph derived from public data: words -> problem category -> responsible office, plus which
// areas report which categories. No report, name or place finer than the constituency goes in. The same graph can be
// kept in memory (here) or loaded into Neo4j (scripts/lib/graph-neo4j.mjs).

const MIN_GROUP = 5;

/**
 * @typedef {{ id: string, label: string, key: string, props: Record<string, any> }} Node
 * @typedef {{ type: string, from: string, to: string, props: Record<string, any> }} Edge
 * @typedef {{ nodes: Node[], edges: Edge[] }} Graph
 * @typedef {{ key: string, name_en: string, name_bn: string, source: string | null, url: string | null, checked_at: string | null }} Office
 */

const node = (label, key, props = {}) => ({ id: `${label}:${key}`, label, key, props });
const edge = (type, from, to, props = {}) => ({ type, from, to, props });

/**
 * terms:    { category: [word, …] }                         (src/lib/category-terms.json)
 * agencies: [{ key, name_en, name_bn, categories, source, url, checked_at }]
 * cases:    [{ category, constituency_key, is_demo }]       (rows of the public_cases view)
 * @param {{ terms: Record<string, string[]>, agencies: any[], cases?: any[] }} data
 * @returns {Graph}
 */
export function buildGraph({ terms, agencies, cases = [] }) {
  const nodes = new Map(), edges = [];
  const add = (n) => { if (!nodes.has(n.id)) nodes.set(n.id, n); return n.id; };

  for (const [category, words] of Object.entries(terms)) {
    const c = add(node("Category", category));
    for (const word of words) edges.push(edge("POINTS_TO", add(node("Term", word.toLowerCase())), c));
  }
  for (const a of agencies) {
    const id = add(node("Agency", a.key, { name_en: a.name_en, name_bn: a.name_bn, source: a.source ?? null, url: a.url ?? null, checked_at: a.checked_at ?? null }));
    (a.categories ?? []).forEach((category, rank) => edges.push(edge("HANDLED_BY", add(node("Category", category)), id, { rank })));
  }

  // Area counts follow the small-group rule: fewer than five public reports leaves no edge at all. Sample reports are left out.
  const counts = new Map();
  for (const r of cases) {
    if (r.is_demo || !r.constituency_key || !r.category) continue;
    const k = `${r.constituency_key}|${r.category}`;
    counts.set(k, (counts.get(k) ?? 0) + 1);
  }
  for (const [k, count] of counts) {
    if (count < MIN_GROUP) continue;
    const [area, category] = k.split("|");
    edges.push(edge("REPORTED", add(node("Area", area)), add(node("Category", category)), { count }));
  }
  return { nodes: [...nodes.values()], edges };
}

const from = (graph, id, type) => graph.edges.filter((e) => e.from === id && e.type === type);
const byId = (graph, id) => graph.nodes.find((n) => n.id === id);
const agencyOut = (n) => ({ key: n.key, name_en: n.props.name_en, name_bn: n.props.name_bn, source: n.props.source, url: n.props.url, checked_at: n.props.checked_at });

/** Offices for a category, the one that lists it first coming first. @param {Graph} graph @param {string} category @returns {Office[]} */
export function whoHandles(graph, category) {
  return from(graph, `Category:${category}`, "HANDLED_BY")
    .sort((a, b) => a.props.rank - b.props.rank)
    .map((e) => agencyOut(byId(graph, e.to)));
}

/** The words of the graph that appear in a text, with where each first appears. @param {Graph} graph @param {string} text */
export function matchTerms(graph, text) {
  const lower = String(text).toLowerCase();
  return graph.nodes
    .filter((n) => n.label === "Term")
    .map((n) => ({ term: n.key, at: lower.indexOf(n.key) }))
    .filter((m) => m.at >= 0)
    .sort((a, b) => a.at - b.at);
}

/**
 * Graph routing: every matched word walks Term -> Category -> Agency and adds one point to each office it reaches.
 * The office with most points wins; a tie goes to the one reached by the earliest word. Each result carries the paths
 * that led to it, so a person can check why.
 * @param {Graph} graph
 * @param {string} text
 * @returns {{ agency: Office, points: number, paths: { term: string, category: string }[] }[]}
 */
export function routeText(graph, text) {
  const scores = new Map();
  for (const { term, at } of matchTerms(graph, text)) {
    for (const p of from(graph, `Term:${term}`, "POINTS_TO")) {
      const category = byId(graph, p.to).key;
      for (const h of from(graph, p.to, "HANDLED_BY")) {
        const s = scores.get(h.to) ?? { points: 0, first: at, paths: [] };
        s.points += 1;
        s.paths.push({ term, category });
        scores.set(h.to, s);
      }
    }
  }
  return [...scores]
    .sort(([, a], [, b]) => b.points - a.points || a.first - b.first)
    .map(([id, s]) => ({ agency: agencyOut(byId(graph, id)), points: s.points, paths: s.paths }));
}

/** Everything one step away from a node, in both directions. @param {Graph} graph @param {string} id */
export function neighbours(graph, id) {
  if (!byId(graph, id)) return null;
  return graph.edges
    .filter((e) => e.from === id || e.to === id)
    .map((e) => ({ type: e.type, direction: e.from === id ? "out" : "in", other: e.from === id ? e.to : e.from, ...e.props }));
}

export function summary(graph) {
  const count = (list, key) => list.reduce((m, x) => ({ ...m, [x[key]]: (m[x[key]] ?? 0) + 1 }), {});
  return { nodes: count(graph.nodes, "label"), edges: count(graph.edges, "type") };
}
