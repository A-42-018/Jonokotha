import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { country } from "./country";
import { politeFetch, type FetchDeps } from "./ingest/fetcher";
import { parseNotices } from "./ingest/parsers";
import { domainAllowed } from "./notice-rules";

/** Collector sources (NT-C1): the preview, and the list of sources with the collector's columns. Registering, licence, switch and "fetch now" are in pilot-service. */
const KEY = z.string().regex(/^[a-z0-9-]{3,60}$/);
const NO_STORE = { "Cache-Control": "private, no-store" };
const PREVIEW_ITEMS = 20;

const needAdmin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };

const SOURCE_FIELDS = ["key", "name", "kind", "url", "license", "license_checked_at", "license_ok", "attribution", "refresh_hours", "min_interval_ms", "max_bytes", "is_demo", "enabled",
  "last_run_at", "parser", "default_kind", "priority", "max_new_per_run", "fetch_detail"] as const;

/** GET /admin/ingestion/sources. Reads every column and passes on the ones listed, so it also works on a database without migration 0305. */
export async function listSources(c: Ctx): Promise<Result> {
  needAdmin(c);
  const { data, error } = await c.sb.from("ingestion_sources").select("*").order("created_at", { ascending: false }).limit(200);
  if (error) throw fromDbError(error);
  const rows = (data ?? []) as Record<string, unknown>[];
  const ids = [...new Set(rows.map((r) => r.issuer_body_id).filter((v): v is string => typeof v === "string"))];
  const slugs = new Map<string, string>();
  if (ids.length) {
    const b = await c.sb.from("gov_bodies").select("id,slug").in("id", ids);
    if (b.error) throw fromDbError(b.error);
    for (const r of (b.data ?? []) as { id: string; slug: string }[]) slugs.set(r.id, r.slug);
  }
  return {
    data: rows.map((r) => ({ ...Object.fromEntries(SOURCE_FIELDS.filter((k) => k in r).map((k) => [k, r[k]])), ...(typeof r.issuer_body_id === "string" ? { issuer: slugs.get(r.issuer_body_id) ?? null } : {}) })),
    headers: NO_STORE,
  };
}

/** POST /admin/ingestion/sources/{key}/preview: one polite fetch and parse. It writes nothing: no run, no record, no notice. Works before the source is enabled. */
export async function previewIngestionSource(c: Ctx, deps: FetchDeps = {}): Promise<Result> {
  needAdmin(c);
  parse(z.strictObject({}), c.body);
  const key = KEY.safeParse(c.params.key);
  if (!key.success) throw new ApiError("not_found", "Not found.");
  const { data, error } = await c.sb.from("ingestion_sources").select("*").eq("key", key.data).maybeSingle();
  if (error) throw fromDbError(error);
  if (!data) throw new ApiError("not_found", "Not found.");
  const s = data as { url: string; parser?: string | null; min_interval_ms: number; max_bytes: number };
  if (!s.parser) throw new ApiError("rule_not_met", "Only a collector source has a preview.", { _: "no_parser" });
  const suffixes = await rpc<string[]>(c.sb, "notice_source_suffixes");
  if (!domainAllowed(s.url, suffixes ?? [])) throw new ApiError("rule_not_met", "The address is not on an official domain.", { _: "source_domain" });
  const r = await politeFetch(s.url, { minIntervalMs: s.min_interval_ms, maxBytes: s.max_bytes }, deps);
  const base = { outcome: r.outcome as string, http_status: r.httpStatus ?? null, bytes: r.bytes ?? null, robots_allowed: r.robotsAllowed, total: 0, items: [] as unknown[] };
  if (r.outcome !== "ok") return { data: base, headers: NO_STORE };
  try {
    const items = parseNotices(s.parser, r.body!, { baseUrl: s.url, timeZone: country().timezone });
    return { data: { ...base, total: items.length, items: items.slice(0, PREVIEW_ITEMS) }, headers: NO_STORE };
  } catch {
    return { data: { ...base, outcome: "parse_failed" }, headers: NO_STORE };
  }
}
