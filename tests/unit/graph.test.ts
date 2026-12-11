import { describe, expect, it, vi } from "vitest";
import terms from "@/lib/category-terms.json";
import { AGENCIES } from "@/lib/demo-data";
import { buildNetwork, shortName } from "@/lib/network";
import { buildGraph, neighbours, routeText, whoHandles } from "../../scripts/lib/graph.mjs";
import { LABELS, loadIntoNeo4j, loadStatements, TYPES } from "../../scripts/lib/graph-neo4j.mjs";
import { makeGraphHandler, TOOLS } from "../../scripts/lib/mcp-graph.mjs";

const agencies = AGENCIES.map((a) => ({ key: a.id, name_en: a.nameEn, name_bn: a.nameBn, categories: a.categories, source: a.source, url: a.url, checked_at: a.checkedAt }));
const report = (area: string, category: string, is_demo = false) => ({ constituency_key: area, category, is_demo });
const graph = buildGraph({
  terms,
  agencies,
  cases: [...Array(5).fill(report("bd-001", "roads")), ...Array(4).fill(report("bd-002", "roads")), ...Array(9).fill(report("demo-1", "water", true))],
});

describe("the derived graph (WP C)", () => {
  it("links words to categories and categories to offices", () => {
    expect(whoHandles(graph, "drainage").map((a) => a.key)).toEqual(["ag-wasa"]);
    expect(routeText(graph, "The drain is blocked")[0]).toMatchObject({ agency: { key: "ag-wasa" }, paths: [{ term: "drain", category: "drainage" }] });
  });

  it("adds up every clue, where today's rule takes the first word only", () => {
    const [top] = routeText(graph, "রাস্তার পাশে ড্রেন বন্ধ, জলাবদ্ধ হয়ে পানি জমে আছে");
    expect(top.agency.key).toBe("ag-wasa");
    expect(top.points).toBeGreaterThan(1);
  });

  it("answers nothing, rather than guessing, when no word matches", () => {
    expect(routeText(graph, "hello there")).toEqual([]);
  });

  it("keeps area counts only from five real reports up", () => {
    expect(graph.edges.filter((e) => e.type === "REPORTED")).toEqual([{ type: "REPORTED", from: "Area:bd-001", to: "Category:roads", props: { count: 5 } }]);
    expect(graph.nodes.filter((n) => n.label === "Area").map((n) => n.key)).toEqual(["bd-001"]);
    expect(neighbours(graph, "Area:bd-002")).toBeNull();
  });
});

describe("loading into Neo4j", () => {
  it("sends data only as parameters and removes only its own labels", () => {
    const statements = loadStatements(graph);
    expect(statements[0].text).toBe(`MATCH (n) WHERE ${LABELS.map((l) => `n:${l}`).join(" OR ")} DETACH DELETE n`);
    for (const s of statements) {
      expect(s.text).not.toContain("ag-wasa");
      expect(s.text).not.toContain("ড্রেন");
    }
    expect(statements.filter((s) => TYPES.some((t) => s.text.includes(`:${t}]`)))).toHaveLength(TYPES.length);
  });

  it("runs everything in one transaction and closes the session", async () => {
    const run = vi.fn(async () => undefined), close = vi.fn(async () => undefined);
    const executeWrite = vi.fn(async (work: (tx: { run: typeof run }) => Promise<void>) => work({ run }));
    await loadIntoNeo4j({ session: () => ({ executeWrite, close }) }, graph);
    expect(executeWrite).toHaveBeenCalledTimes(1);
    expect(run).toHaveBeenCalledTimes(loadStatements(graph).length);
    expect(close).toHaveBeenCalled();
  });
});

describe("the jonokotha-graph MCP server", () => {
  const handle = makeGraphHandler(() => ({ built_at: "2026-12-11", ...graph }));
  const call = async (name: string, args: Record<string, unknown> = {}) => {
    const res = await handle({ jsonrpc: "2.0", id: 1, method: "tools/call", params: { name, arguments: args } });
    const result = (res as { result: { isError: boolean; content: { text: string }[] } }).result;
    return { isError: result.isError, text: result.content[0].text };
  };

  it("offers only read-only tools", () => {
    expect(TOOLS.every((t) => t.annotations.readOnlyHint && !t.annotations.destructiveHint)).toBe(true);
  });

  it("answers with the path that led there and says it is only a directory", async () => {
    const r = JSON.parse((await call("route_context", { text: "ময়লা জমে আছে" })).text);
    expect(r.offices[0].agency.key).toBe("ag-city");
    expect(r.offices[0].paths[0].term).toBe("ময়লা");
    expect(r.note).toMatch(/person at the MP office/);
  });

  it("refuses unknown arguments, missing text and unknown ids", async () => {
    expect((await call("route_context", { text: "x", extra: 1 })).isError).toBe(true);
    expect((await call("route_context", {})).isError).toBe(true);
    expect((await call("connections", { id: "Agency:none" })).isError).toBe(true);
  });

  it("says how to build the graph when there is none", async () => {
    const broken = makeGraphHandler(() => { throw new Error("no file"); });
    const res = await broken({ jsonrpc: "2.0", id: 2, method: "tools/call", params: { name: "graph_info" } });
    expect(JSON.stringify(res)).toContain("scripts/graph-build.mjs");
  });
});

describe("who handles what (the diagram)", () => {
  const net = buildNetwork(AGENCIES, "en", (c) => c);

  it("shows every category once, with one line each, to the office routing would pick", () => {
    expect(new Set(net.categories.map((c) => c.id)).size).toBe(net.categories.length);
    expect(net.categories).toHaveLength(12);
    expect(net.links).toHaveLength(12);
    expect(net.links.find((l) => l.category === "flooding")?.office).toBe("ag-wasa");
    expect(net.links.every((l) => l.d.startsWith("M0,"))).toBe(true);
  });

  it("keeps offices in the same order as their categories, so lines do not cross", () => {
    expect(net.offices.map((o) => o.y)).toEqual([...net.offices.map((o) => o.y)].sort((a, b) => a - b));
  });

  it("shortens only long official names", () => {
    expect(shortName("Local Government Engineering Department (LGED)")).toBe("LGED");
    expect(shortName("MP office (direct)")).toBe("MP office");
    expect(shortName("Dhaka WASA")).toBe("Dhaka WASA");
  });
});
