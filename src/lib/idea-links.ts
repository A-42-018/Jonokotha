import { z } from "zod";
import { ApiError, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { redactPii } from "./pii";

/**
 * Links from an idea to the consultations, polls and budget options that follow it up (migration 0313). The public read uses only `public_idea_links`;
 * the office writes only through the audited functions `link_idea` and `unlink_idea`, which check that the target is public and in the idea's own area.
 */
const REF = /^[A-Za-z0-9-]{3,40}$/;
const TARGET = /^[A-Za-z0-9._-]{3,64}$/;
const NO_STORE = { "Cache-Control": "private, no-store" };
const PUBLIC_CACHE = { "Cache-Control": "public, max-age=60, s-maxage=120, stale-while-revalidate=300" };
/** Postgres and PostgREST answers that mean "this part of the database is not there yet" (the migration is not applied). */
const MISSING = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);
export const LINK_KINDS = ["consultation", "poll", "budget_option"] as const;
export type LinkKind = (typeof LINK_KINDS)[number];
const refOf = (c: Ctx) => { const v = c.params.ref; if (!REF.test(v ?? "")) throw new ApiError("not_found", "Not found."); return v; };

export interface PublicIdeaLink { kind: LinkKind; target_ref: string; option_position: number | null; note: string | null; target_title: string | null; target_status: string | null }

/** GET /ideas/{ref}/links: the public links of one idea. `available: false` means the database does not have the table yet. */
export async function publicIdeaLinks(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  const { data, error } = await c.sb.from("public_idea_links").select("kind,target_ref,option_position,note,target_title,target_status").eq("idea_ref", ref).order("created_at", { ascending: true }).limit(30);
  if (error) {
    if (MISSING.has(error.code ?? "")) return { data: { available: false, links: [] }, headers: NO_STORE };
    throw fromDbError(error);
  }
  return { data: { available: true, links: (data ?? []) as PublicIdeaLink[] }, headers: PUBLIC_CACHE };
}

/** GET /office/ideas/{ref}/links: what can be linked, and what is linked now (RLS limits it to the idea's office). */
export async function officeIdeaLinks(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  const [choices, links] = await Promise.all([
    c.sb.rpc("idea_link_choices", { p_idea: ref }),
    c.sb.from("idea_links").select("kind,target_ref,option_position,note,ideas!inner(ref)").eq("ideas.ref", ref).order("created_at", { ascending: true }).limit(50),
  ]);
  if (choices.error) { if (MISSING.has(choices.error.code ?? "")) return { data: { available: false, choices: null, links: [] }, headers: NO_STORE }; throw fromDbError(choices.error); }
  if (links.error) throw fromDbError(links.error);
  const mine = ((links.data ?? []) as { kind: LinkKind; target_ref: string; option_position: number | null; note: string | null }[]).map(({ kind, target_ref, option_position, note }) => ({ kind, target_ref, option_position, note }));
  return { data: { available: true, choices: choices.data, links: mine }, headers: NO_STORE };
}

const Body = z.strictObject({
  action: z.enum(["add", "remove"]),
  kind: z.enum(LINK_KINDS),
  target_ref: z.string().regex(TARGET, "invalid"),
  option_position: z.number().int().min(1).max(30).nullable().optional(),
  note: z.string().trim().max(200).optional(),
});

/** POST /office/ideas/{ref}/links {action: add | remove, kind, target_ref, option_position?, note?}. Audited by the database. */
export async function officeChangeIdeaLink(c: Ctx): Promise<Result> {
  const ref = refOf(c);
  const b = parse(Body, c.body);
  if (b.action === "remove") return { data: await rpc(c.sb, "unlink_idea", { p_idea: ref, p_kind: b.kind, p_target: b.target_ref, p_position: b.option_position ?? null }), headers: NO_STORE };
  return { data: await rpc(c.sb, "link_idea", { p_idea: ref, p_kind: b.kind, p_target: b.target_ref, p_position: b.option_position ?? null, p_note: b.note ? redactPii(b.note).text : null }), headers: NO_STORE };
}
