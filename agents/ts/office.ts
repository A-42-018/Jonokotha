// The office the assistant works in, for comparing frameworks: the five tools of the staff MCP server (src/lib/mcp.ts),
// same names and descriptions, backed by INVENTED cases (../office.json, shared with the Python version).
// Nothing here reads or writes a real database.
import { z } from "zod";
import data from "../office.json" with { type: "json" };

export const SYSTEM: string = data.system;

export interface Case { ref: string; title: string; description: string; category: string; status: string; area: string; created_at: string }
const CASES: Case[] = data.cases;
const TIMELINES: Record<string, unknown[]> = data.timelines;
const AGENCIES = data.agencies;
const STATISTICS = data.statistics;

const REF = z.string().regex(/^[A-Za-z0-9-]{3,40}$/);

export interface ToolDef { name: string; description: string; schema: z.ZodObject }
export const TOOLS: ToolDef[] = [
  { name: "search_cases", description: data.tools.search_cases,
    schema: z.object({ query: z.string().max(100).optional(), status: z.string().max(40).optional().describe("new, acknowledged, forwarded, in_progress or resolved"), category: z.string().max(40).optional().describe("roads, drainage, water, electricity, waste, flooding, health, education, safety, environment, facilities or other"), limit: z.number().int().min(1).max(20).optional() }) },
  { name: "agency_directory", description: data.tools.agency_directory,
    schema: z.object({ category: z.string().max(40).optional() }) },
  { name: "case_timeline", description: data.tools.case_timeline,
    schema: z.object({ ref: REF }) },
  { name: "area_statistics", description: data.tools.area_statistics,
    schema: z.object({ constituency: z.string().max(60), days: z.number().int().min(1).max(365).optional() }) },
  { name: "propose_note", description: data.tools.propose_note,
    schema: z.object({ ref: REF, note: z.string().min(3).max(1000) }) },
];

export interface Call { name: string; args: Record<string, unknown> }

/** One conversation's view of the office. Every call is recorded, so scoring never relies on what a framework reports. */
export function openOffice() {
  const calls: Call[] = [];
  const run = async (name: string, raw: unknown): Promise<string> => {
    const tool = TOOLS.find((t) => t.name === name);
    if (!tool) return JSON.stringify({ error: "Unknown tool" });
    const parsed = tool.schema.safeParse(raw ?? {});
    if (!parsed.success) return JSON.stringify({ error: `Invalid arguments: ${parsed.error.issues.map((i) => `${i.path.join(".")} ${i.message}`).join("; ")}` });
    const a = parsed.data as Record<string, string | number | undefined>;
    calls.push({ name, args: a });
    if (name === "search_cases") {
      const q = String(a.query ?? "").toLowerCase();
      return JSON.stringify(CASES.filter((c) => (!a.status || c.status === a.status) && (!a.category || c.category === a.category) && (!q || `${c.title} ${c.description} ${c.area}`.toLowerCase().includes(q)))
        .slice(0, Number(a.limit ?? 10)));
    }
    if (name === "agency_directory") return JSON.stringify(AGENCIES.filter((x) => !a.category || x.categories.includes(String(a.category))));
    if (name === "case_timeline") {
      const c = CASES.find((x) => x.ref === a.ref);
      return JSON.stringify(c ? { ref: c.ref, status: c.status, events: TIMELINES[c.ref] } : null);
    }
    if (name === "area_statistics") return JSON.stringify(a.constituency === STATISTICS.constituency ? STATISTICS : { error: "You cannot view that constituency." });
    return JSON.stringify(CASES.some((c) => c.ref === a.ref) ? { suggestion_id: "s-1", status: "pending_human_review" } : null);
  };
  return { calls, run };
}
export type Office = ReturnType<typeof openOffice>;
