import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "../api";
import { proposeThemes } from "../ai/themes";
import { can } from "../auth";
import { isSupported, MAX_ITEMS, MIN_ITEMS, SOURCE_KINDS, type SourceKind, type SourceRef, type ThemeMethod, type VoiceItem } from "./core";

/** Server side of the themes feature (WP 11). Reads public texts, proposes drafts, and calls the audited database functions. Route handlers only call these. */
const KEY = z.string().trim().min(1).max(60).regex(/^[a-z0-9-]+$/, "invalid");
const AREA = z.object({ constituency: KEY });
const query = (c: Ctx) => Object.fromEntries(c.url.searchParams);

export interface ThemeSource { kind: SourceKind; ref: string; link_ref: string | null; title: string | null; excerpt: string | null; created_at: string | null; gone?: boolean }
export interface PublicTheme { ref: string; title: string; summary: string; lang: "bn" | "en"; method: ThemeMethod; edited: boolean; generated_at: string; reviewed_at: string | null; source_count: number | null; sources: ThemeSource[] }
export type ThemeStatus = "draft" | "approved" | "rejected" | "withdrawn";
export interface OfficeTheme extends Omit<PublicTheme, "source_count"> { status: ThemeStatus; model: string | null; review_note: string | null; source_total: number; sources: ThemeSource[] }

const ITEM_COLS = "kind,ref,link_ref,title,body,created_at";

async function loadItems(c: Ctx, key: string): Promise<VoiceItem[]> {
  const { data, error } = await c.sb.from("public_voice_items").select(ITEM_COLS).eq("constituency_key", key).order("created_at", { ascending: false }).limit(MAX_ITEMS);
  if (error) throw fromDbError(error);
  return (data ?? []) as VoiceItem[];
}

/** Public: approved themes of one area, each with the source texts it links to. The exact count shows only from 5 sources up (the view decides). */
export async function listPublicThemes(c: Ctx): Promise<Result> {
  const q = parse(AREA, query(c));
  const { data, error } = await c.sb.from("public_themes").select("ref,title,summary,lang,method,edited,generated_at,reviewed_at,source_count,is_demo").eq("constituency_key", q.constituency).order("reviewed_at", { ascending: false }).limit(20);
  if (error) throw fromDbError(error);
  const rows = (data ?? []) as (Omit<PublicTheme, "sources"> & { is_demo: boolean })[];
  const refs = rows.map((r) => r.ref);
  const { data: src, error: e2 } = refs.length ? await c.sb.from("public_theme_sources").select("theme_ref,kind,ref,link_ref,title,excerpt,created_at").in("theme_ref", refs).order("created_at", { ascending: false }) : { data: [], error: null };
  if (e2) throw fromDbError(e2);
  const by = new Map<string, ThemeSource[]>();
  for (const s of (src ?? []) as (ThemeSource & { theme_ref: string })[]) { const { theme_ref, ...rest } = s; by.set(theme_ref, [...(by.get(theme_ref) ?? []), rest]); }
  const themes: PublicTheme[] = rows.map((r) => ({ ref: r.ref, title: r.title, summary: r.summary, lang: r.lang, method: r.method, edited: r.edited, generated_at: r.generated_at, reviewed_at: r.reviewed_at, source_count: r.source_count, sources: by.get(r.ref) ?? [] }));
  return { data: { themes, label: "ai_assisted_staff_approved", ...(rows.some((r) => r.is_demo) ? { is_sample: true } : {}) }, headers: { "Cache-Control": "public, max-age=60, stale-while-revalidate=300" } };
}

/** Staff: every theme of the area, drafts included, with sources and the current state of each source text (`gone` when it is no longer public). */
export async function listOfficeThemes(c: Ctx): Promise<Result> {
  const q = parse(AREA, query(c));
  const { data: area } = await c.sb.from("constituencies").select("id").eq("key", q.constituency).maybeSingle();
  if (!area) return { data: { themes: [], items: 0 } };
  const { data, error } = await c.sb.from("voice_themes").select("ref,title,summary,lang,method,model,edited,status,generated_at,reviewed_at,review_note,voice_theme_sources(kind,ref)").eq("constituency_id", area.id).order("generated_at", { ascending: false }).limit(60);
  if (error) throw fromDbError(error);
  const items = await loadItems(c, q.constituency);
  const live = new Map(items.map((i) => [`${i.kind}:${i.ref}`, i]));
  const themes = ((data ?? []) as unknown as (Omit<OfficeTheme, "sources" | "source_total"> & { voice_theme_sources: SourceRef[] })[]).map((row) => {
    const { voice_theme_sources, ...t } = row;
    const sources: ThemeSource[] = voice_theme_sources.map((s) => {
      const i = live.get(`${s.kind}:${s.ref}`);
      return i ? { kind: s.kind, ref: s.ref, link_ref: i.link_ref, title: i.title, excerpt: i.body.slice(0, 280), created_at: i.created_at } : { kind: s.kind, ref: s.ref, link_ref: null, title: null, excerpt: null, created_at: null, gone: true };
    });
    return { ...t, source_total: sources.length, sources };
  });
  return { data: { themes, items: items.length } };
}

function mayPublish(c: Ctx, key: string): boolean {
  // A UI-side pre-check so an unauthorised request costs no model call. The database function repeats the check and stays the authority.
  return c.actor?.role === "admin" || !!c.actor?.offices.some((o) => o.constituencyKey === key && can(c.actor, "publish", { constituencyId: o.constituencyId }));
}

/** Staff: read the public texts of the area, propose themes (model, else keyword baseline) and store them as DRAFTS. Nothing becomes public here. */
export async function generateThemes(c: Ctx): Promise<Result> {
  const q = parse(z.strictObject({ constituency: KEY }), c.body);
  if (!mayPublish(c, q.constituency)) throw new ApiError("forbidden", "You are not allowed to do this.");
  const items = await loadItems(c, q.constituency);
  if (items.length < MIN_ITEMS) return { data: { created: 0, reason: "too_few", items: items.length } };
  const run = await proposeThemes(items, { actorId: c.user?.id ?? null, requestId: c.rid });
  if (run.themes.length === 0) return { data: { created: 0, reason: "no_themes", items: items.length, method: run.method } };
  const saved = await rpc<{ created: number; method: ThemeMethod }>(c.sb, "save_theme_drafts", { p_constituency: q.constituency, p_method: run.method, p_model: run.model, p_themes: run.themes });
  return { data: { created: saved.created, method: saved.method, items: items.length, ...(run.reason ? { fallback_reason: run.reason } : {}) }, status: 201 };
}

const Decision = z.strictObject({
  decision: z.enum(["approve", "reject", "withdraw"]),
  note: z.string().trim().max(300).optional(),
  title: z.string().trim().min(5).max(140).optional(),
  summary: z.string().trim().min(10).max(600).optional(),
});

/** Staff: approve (optionally after editing the text), reject or withdraw one theme. Edited text must still be supported by the theme's own sources. */
export async function decideTheme(c: Ctx): Promise<Result> {
  const ref = parse(z.string().trim().regex(/^TH-\d{4}-\d{1,8}$/), c.params.ref);
  const b = parse(Decision, c.body);
  if (b.decision === "approve" && (b.title || b.summary)) {
    const { data, error } = await c.sb.from("voice_themes").select("title,summary,voice_theme_sources(kind,ref)").eq("ref", ref).maybeSingle();
    if (error) throw fromDbError(error);
    if (!data) throw new ApiError("not_found", "Theme not found.");
    const srcs = (data as unknown as { voice_theme_sources: SourceRef[] }).voice_theme_sources;
    const { data: pool, error: e2 } = await c.sb.from("public_voice_items").select(ITEM_COLS).in("kind", [...SOURCE_KINDS]).in("ref", srcs.map((s) => s.ref));
    if (e2) throw fromDbError(e2);
    const texts = ((pool ?? []) as VoiceItem[]).filter((i) => srcs.some((s) => s.kind === i.kind && s.ref === i.ref));
    if (!isSupported(`${b.title ?? data.title}\n${b.summary ?? data.summary}`, texts.map((t) => ({ title: t.title, body: t.body })))) throw new ApiError("validation_failed", "The text contains a number, date or place that is not in the sources.", { summary: "unsupported" });
  }
  return { data: await rpc(c.sb, "review_theme", { p_ref: ref, p_decision: b.decision, p_note: b.note ?? null, p_title: b.title ?? null, p_summary: b.summary ?? null }) };
}
