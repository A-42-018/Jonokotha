import { unlabel } from "./unlabel";
import type { SupabaseClient } from "@supabase/supabase-js";
import { flagState } from "./capabilities";
import { findDemoNotice, DEMO_GOV_NOTICES, demoNoticeDetail } from "./demo/notices";
import { demoOn } from "./demo-mode-server";
import type { NoticeDetail, NoticeRow } from "./notices-board";
import { noticePage, queryDistricts, queryNotice, queryNotices, type District, type NoticeFilter } from "./notices-public";
import { supabaseServer } from "./supabase/server";

/**
 * What the server-rendered notice pages read (NT-P1). Every read answers one of three things: the data, "planned" (the server flag is off, or the
 * migration is not applied here), or "error". Demo mode answers from the labelled samples and never touches the database.
 */
export type Read<T> = { kind: "ok"; data: T } | { kind: "planned" } | { kind: "error" };

function demoRows(f: NoticeFilter): NoticeRow[] {
  const needle = f.q?.toLowerCase();
  const rows = (DEMO_GOV_NOTICES as unknown as NoticeRow[]).filter((n) =>
    (!f.kind || n.kind === f.kind) && (!f.kinds || f.kinds.includes(n.kind)) && (!f.body || n.issuer_slug === f.body) && (!f.scope || n.scope_level === f.scope)
    && (!f.constituency || n.scope_level === "constituency") && f.period !== "archive" && !f.district && (!needle || `${n.title_bn} ${n.title_en}`.toLowerCase().includes(needle)));
  return f.sort === "closing" ? rows.filter((n) => n.closes_at).sort((a, b) => a.closes_at!.localeCompare(b.closes_at!)) : rows;
}

/** Postgres and PostgREST answers that mean "this part of the database is not there yet". */
const MISSING = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);
async function readDb<T>(read: (sb: SupabaseClient) => Promise<{ data: T; error: { code?: string } | null }>): Promise<Read<T>> {
  try {
    const sb = await supabaseServer();
    if ((await flagState(sb, "gov_notices"))?.enabled === false) return { kind: "planned" };
    const { data, error } = await read(sb);
    if (error) return MISSING.has(error.code ?? "") ? { kind: "planned" } : { kind: "error" };
    return { kind: "ok", data };
  } catch {
    return { kind: "error" };
  }
}

export interface Board { items: NoticeRow[]; next: string | null }
export async function readBoard(f: NoticeFilter): Promise<Read<Board>> {
  if (await demoOn()) return { kind: "ok", data: { items: demoRows(f), next: null } };
  const r = await readDb((sb) => queryNotices(sb, f));
  if (r.kind !== "ok") return r;
  const { items, page } = noticePage(r.data, f.limit, f.sort === "closing" ? "closes_at" : "published_at");
  return { kind: "ok", data: { items: unlabel(items) as unknown as NoticeRow[], next: page.next_cursor } };
}

/** For the district filter; none (so no filter) in demo mode and on any failure. */
export async function readDistricts(): Promise<District[]> {
  if (await demoOn()) return [];
  const r = await readDb((sb) => queryDistricts(sb));
  return r.kind === "ok" ? r.data : [];
}

export async function readNotice(ref: string): Promise<Read<NoticeDetail | null>> {
  if (await demoOn()) {
    const n = findDemoNotice(ref);
    return { kind: "ok", data: n ? (demoNoticeDetail(n) as unknown as NoticeDetail) : null };
  }
  const r = await readDb((sb) => queryNotice(sb, ref));
  return r.kind === "ok" ? { kind: "ok", data: unlabel(r.data) as unknown as NoticeDetail | null } : r;
}
