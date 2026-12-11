import type { SupabaseClient } from "@supabase/supabase-js";
import { flagState } from "./capabilities";
import { DEMO_BODIES, DEMO_HOLDERS, demoDivisions, demoStats } from "./demo/gov";
import { DEMO_GOV_NOTICES } from "./demo/notices";
import { demoOn } from "./demo-mode-server";
import { queryBody, queryBodyList, queryHolder, queryStats } from "./gov";
import type { BodyDetail, BodyRow, DivisionStats, GovStats, HolderRow } from "./gov-board";
import type { Read } from "./notices-api";
import type { NoticeRow } from "./notices-board";
import { noticePage } from "./notices-public";
import { supabaseServer } from "./supabase/server";

/** What the server-rendered ministry pages read (NT-M1): data, "planned" (flag `gov_directory` off or migration missing) or "error". Demo mode uses samples. */
const MISSING = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);
async function readDb<T>(read: (sb: SupabaseClient) => Promise<{ data: T; error: { code?: string } | null }>): Promise<Read<T>> {
  try {
    const sb = await supabaseServer();
    if ((await flagState(sb, "gov_directory"))?.enabled === false) return { kind: "planned" };
    const { data, error } = await read(sb);
    if (error) return MISSING.has(error.code ?? "") ? { kind: "planned" } : { kind: "error" };
    return { kind: "ok", data };
  } catch {
    return { kind: "error" };
  }
}

export async function readBodies(q?: string): Promise<Read<BodyRow[]>> {
  if (await demoOn()) {
    const n = q?.toLowerCase();
    return { kind: "ok", data: (DEMO_BODIES as unknown as BodyRow[]).filter((b) => !n || `${b.name_bn} ${b.name_en}`.toLowerCase().includes(n)) };
  }
  const r = await readDb((sb) => queryBodyList(sb, q));
  return r.kind === "ok" ? { kind: "ok", data: r.data as unknown as BodyRow[] } : r;
}

export async function readBody(slug: string): Promise<Read<BodyDetail | null>> {
  if (await demoOn()) {
    const body = DEMO_BODIES.find((b) => b.slug === slug);
    if (!body) return { kind: "ok", data: null };
    const holders = DEMO_HOLDERS.filter((h) => h.body_slug === slug);
    return { kind: "ok", data: { body, children: DEMO_BODIES.filter((b) => b.parent_slug === slug), office_holders: { current: holders, past: [] }, agencies: [] } as unknown as BodyDetail };
  }
  const r = await readDb((sb) => queryBody(sb, slug));
  return r.kind === "ok" ? { kind: "ok", data: r.data as unknown as BodyDetail | null } : r;
}

export async function readHolder(id: string): Promise<Read<HolderRow | null>> {
  if (await demoOn()) return { kind: "ok", data: (DEMO_HOLDERS.find((h) => h.id === id) as unknown as HolderRow) ?? null };
  const r = await readDb((sb) => queryHolder(sb, id));
  return r.kind === "ok" ? { kind: "ok", data: r.data as unknown as HolderRow | null } : r;
}

export async function readStats(slug: string): Promise<Read<{ stats: GovStats | null; divisions: DivisionStats | null }>> {
  if (await demoOn()) return { kind: "ok", data: { stats: demoStats(slug) as GovStats, divisions: demoDivisions() } };
  return readDb((sb) => queryStats(sb, slug));
}

/** The notices of the body and everything under it. Behind both flags: a switched-off notice board shows an empty feed. */
export async function readBodyNotices(slug: string): Promise<Read<NoticeRow[]>> {
  if (await demoOn()) return { kind: "ok", data: (DEMO_GOV_NOTICES as unknown as NoticeRow[]).filter((n) => n.issuer_slug === slug) };
  const r = await readDb(async (sb) => {
    if ((await flagState(sb, "gov_notices"))?.enabled === false) return { data: [], error: null };
    return sb.rpc("public_body_feed", { p_slug: slug, p_include_descendants: true, p_limit: 20, p_before: null, p_before_ref: null });
  });
  return r.kind === "ok" ? { kind: "ok", data: noticePage((r.data ?? []) as never, 20).items as unknown as NoticeRow[] } : r;
}
