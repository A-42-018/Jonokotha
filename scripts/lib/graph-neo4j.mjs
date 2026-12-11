// WP C: loads the derived graph into Neo4j, and asks it the routing question in Cypher. Needs a Neo4j instance
// (NEO4J_URI, NEO4J_USER, NEO4J_PASSWORD). Node labels and relationship types come from a fixed list, never from data.

export const LABELS = ["Term", "Category", "Agency", "Area"];
export const TYPES = ["POINTS_TO", "HANDLED_BY", "REPORTED"];

const END = { POINTS_TO: ["Term", "Category"], HANDLED_BY: ["Category", "Agency"], REPORTED: ["Area", "Category"] };

/** The statements that rebuild the graph from nothing. Values travel as parameters. */
export function loadStatements(graph) {
  // Only our own labels are removed, so a shared database keeps anything else it holds.
  const statements = [{ text: `MATCH (n) WHERE ${LABELS.map((l) => `n:${l}`).join(" OR ")} DETACH DELETE n`, params: {} }];
  for (const label of LABELS) {
    const rows = graph.nodes.filter((n) => n.label === label).map((n) => ({ key: n.key, props: n.props }));
    if (rows.length) statements.push({ text: `UNWIND $rows AS row MERGE (n:${label} {key: row.key}) SET n += row.props`, params: { rows } });
  }
  for (const type of TYPES) {
    const [a, b] = END[type];
    const rows = graph.edges.filter((e) => e.type === type).map((e) => ({ from: e.from.slice(a.length + 1), to: e.to.slice(b.length + 1), props: e.props }));
    if (rows.length) statements.push({ text: `UNWIND $rows AS row MATCH (a:${a} {key: row.from}), (b:${b} {key: row.to}) MERGE (a)-[r:${type}]->(b) SET r += row.props`, params: { rows } });
  }
  return statements;
}

/** The same rule as routeText() in graph.mjs, as one Cypher query. */
export const ROUTE_CYPHER = `
MATCH (t:Term) WHERE toLower($text) CONTAINS t.key
WITH t, size(split(toLower($text), t.key)[0]) AS at
MATCH (t)-[:POINTS_TO]->(c:Category)-[:HANDLED_BY]->(a:Agency)
WITH a, count(*) AS points, min(at) AS first, collect({term: t.key, category: c.key}) AS paths
RETURN a.key AS agency, a.name_en AS name_en, points, paths
ORDER BY points DESC, first ASC`;

/** driver: a neo4j-driver instance. Runs all statements in one transaction, so a failure leaves the old graph. */
export async function loadIntoNeo4j(driver, graph) {
  const session = driver.session();
  try {
    await session.executeWrite(async (tx) => {
      for (const s of loadStatements(graph)) await tx.run(s.text, s.params);
    });
  } finally { await session.close(); }
}
