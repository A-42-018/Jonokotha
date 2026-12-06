import { z } from "zod";
import { fromDbError, parse, type Ctx, type Result } from "./api";
import { DECISION_KINDS, type DecisionEntry, type DecisionKind } from "./decision-log-api";

/**
 * Area decision log (WP 3). One read-only list of what the office decided and when, built from the public views that already exist:
 * `public_ideas` (decision and reason), `public_commitments` + `public_commitment_events` (status changes and reasons),
 * `public_pb_cycles` (budget round outcomes, including "not followed, because...") and `public_announcements` (title and date only).
 * Nothing is computed or inferred; every row is the office's own recorded words and date. No table or view is added.
 */
export { DECISION_KINDS };
export type { DecisionKind, DecisionEntry };

const KEY = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, "invalid");
const Q = z.object({ constituency: KEY, kind: z.enum(DECISION_KINDS).optional(), limit: z.coerce.number().int().min(1).max(100).default(60) });
const PER_SOURCE = 100;

type Rows<T> = { data: T[] | null; error: { code?: string; details?: string | null; message?: string } | null };
const ok = <T,>(r: Rows<T>): T[] => { if (r.error) throw fromDbError(r.error); return r.data ?? []; };
const demo = (is_demo?: boolean) => (is_demo ? { is_sample: true } : {});

export async function listDecisionLog(c: Ctx): Promise<Result> {
  const f = parse(Q, Object.fromEntries(c.url.searchParams));
  const want = (k: DecisionKind) => !f.kind || f.kind === k;
  const out: DecisionEntry[] = [];

  if (want("idea")) {
    const rows = ok(await c.sb.from("public_ideas").select("ref,title,status,decision_note,decided_at,is_demo").eq("constituency_key", f.constituency).in("status", ["under_consideration", "planned", "declined"]).not("decided_at", "is", null).order("decided_at", { ascending: false }).limit(PER_SOURCE) as unknown as Rows<{ ref: string; title: string; status: string; decision_note: string | null; decided_at: string; is_demo: boolean }>);
    for (const r of rows) out.push({ kind: "idea", ref: r.ref, title: r.title, at: r.decided_at, outcome: r.status, reason: r.decision_note, href: `/ideas/${encodeURIComponent(r.ref)}`, ...demo(r.is_demo) });
  }

  if (want("commitment")) {
    const cms = ok(await c.sb.from("public_commitments").select("ref,title,is_demo").eq("constituency_key", f.constituency).order("updated_at", { ascending: false }).limit(PER_SOURCE) as unknown as Rows<{ ref: string; title: string; is_demo: boolean }>);
    if (cms.length) {
      const by = new Map(cms.map((m) => [m.ref, m]));
      const evs = ok(await c.sb.from("public_commitment_events").select("commitment_ref,from_status,to_status,note,created_at").in("commitment_ref", [...by.keys()]).not("from_status", "is", null).order("created_at", { ascending: false }).limit(PER_SOURCE) as unknown as Rows<{ commitment_ref: string; from_status: string; to_status: string; note: string | null; created_at: string }>);
      for (const e of evs) { const m = by.get(e.commitment_ref); if (m) out.push({ kind: "commitment", ref: m.ref, title: m.title, at: e.created_at, outcome: e.to_status, reason: e.note, href: `/commitments/${encodeURIComponent(m.ref)}`, ...demo(m.is_demo) }); }
    }
  }

  if (want("budget")) {
    const rows = ok(await c.sb.from("public_pb_cycles").select("ref,title,followed_result,deviation_reason,outcome_recorded_at,is_demo").eq("constituency_key", f.constituency).not("outcome_recorded_at", "is", null).order("outcome_recorded_at", { ascending: false }).limit(PER_SOURCE) as unknown as Rows<{ ref: string; title: string; followed_result: boolean | null; deviation_reason: string | null; outcome_recorded_at: string; is_demo: boolean }>);
    for (const r of rows) out.push({ kind: "budget", ref: r.ref, title: r.title, at: r.outcome_recorded_at, outcome: r.followed_result === null ? null : r.followed_result ? "followed" : "not_followed", reason: r.deviation_reason, href: `/budgeting/${encodeURIComponent(r.ref)}`, ...demo(r.is_demo) });
  }

  if (want("announcement")) {
    const rows = ok(await c.sb.from("public_announcements").select("ref,title,published_at,is_demo").eq("constituency_key", f.constituency).not("published_at", "is", null).order("published_at", { ascending: false }).limit(PER_SOURCE) as unknown as Rows<{ ref: string; title: string; published_at: string; is_demo: boolean }>);
    for (const r of rows) out.push({ kind: "announcement", ref: r.ref, title: r.title, at: r.published_at, outcome: null, reason: null, href: null, ...demo(r.is_demo) });
  }

  out.sort((a, b) => (a.at < b.at ? 1 : a.at > b.at ? -1 : a.ref < b.ref ? 1 : -1));
  return { data: out.slice(0, f.limit) };
}
