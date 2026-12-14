/**
 * The /api/v1 handlers of the live docs page. Who may read or change what is decided in the database (migration 0321); these check the
 * input and shape the answer. Admin payloads say `heading` and `text`, not `title` and `body`, because the browser client rewrites
 * fields of those names (lib/unlabel.ts) and an editor must get back exactly what was saved.
 */
import { z } from "zod";
import { ApiError, parse, rpc, type Ctx, type Result } from "../api";
import { MAX_UPLOAD_BYTES, scanForMalware } from "../media";
import { endAfter } from "./access";
import { DEFAULT_SECTIONS } from "./defaults";
import { toMarkdown } from "./export";
import { prepareMemberPhoto } from "./photo";
import { SECTION_KEYS, groupOf, isSectionKey, moveSection, orderedKeys, type DocGroup, type SectionKey } from "./sections";
import type { DocsState, DocsStats, DocsView, TeamMember } from "./types";
import { loadDocs, notMigrated, readSwitches, type AdminSectionRow } from "./view";

export interface AdminText { heading: string; text: string; at: string | null }
export interface AdminSection { key: SectionKey; group: DocGroup; builtin: { heading: string; text: string }; draft: AdminText | null; published: (AdminText & { version: number }) | null }
/** As the editor gets a member: the address always, with the switch that decides whether the page shows it. */
export interface AdminMember extends TeamMember { show_email: boolean }
export interface AdminDocs {
  /** false until migration 0321 is in the database: nothing can be saved. */
  ready: boolean;
  state: DocsState;
  settings: { enabled: boolean; starts_at: string | null; ends_at: string | null; team_name: string | null };
  sections: AdminSection[];
  members: AdminMember[];
  stats: DocsStats | null;
  /** For the preview: the feature matrix reads the same switches as the public page. */
  switches: Record<string, boolean> | null;
}
export interface SectionVersion { version: number; heading: string; text: string; published_at: string; published_by: string | null }

const requireAdmin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };
const uuid = (c: Ctx) => { const r = z.uuid().safeParse(c.params.id); if (!r.success) throw new ApiError("not_found", "Not found."); return r.data; };
const sectionKey = (c: Ctx): SectionKey => { if (!isSectionKey(c.params.key)) throw new ApiError("not_found", "Unknown section."); return c.params.key; };

// Public ---------------------------------------------------------------------------------------------------------------------------
/** The page for this caller, or an error when it is closed to them. An administrator may still read and export a closed page. */
async function openView(c: Ctx): Promise<DocsView> {
  const view = await loadDocs(c.sb);
  if (view.state.reason === "unavailable") throw new ApiError("unavailable", "The page cannot be read at the moment.");
  if (!view.state.open && !view.admin) throw new ApiError("feature_disabled", "The docs page is not open.", { _: view.state.reason });
  return view;
}

export async function publicDocs(c: Ctx): Promise<Result> {
  const { state, sections, team, stats } = await openView(c);
  return { data: { state, sections: sections.map((s) => ({ key: s.key, group: s.group, title: s.title, body: s.body, updated_at: s.updatedAt })), team, stats } };
}

export async function exportDocs(c: Ctx): Promise<Result> {
  const view = await openView(c);
  const base = (process.env.NEXT_PUBLIC_SITE_URL || process.env.NEXT_PUBLIC_APP_URL || c.url.origin).replace(/\/+$/, "");
  return {
    raw: { body: toMarkdown(view, base), contentType: "text/markdown; charset=utf-8" },
    headers: { "content-disposition": 'attachment; filename="jonokotha-docs.md"' },
  };
}

/** The database answers only while the page is open (or to an administrator), so a closed page hides the photos too. */
export async function teamPhoto(c: Ctx): Promise<Result> {
  const id = uuid(c);
  const { data, error } = await c.sb.rpc("docs_team_photo", { p_id: id });
  if (notMigrated(error) || (!error && !data) || error?.code === "JK404") throw new ApiError("not_found", "Not found.");
  if (error) throw new ApiError("internal_error", "Something went wrong.");
  return { raw: { body: new Uint8Array(Buffer.from(data as string, "base64")), contentType: "image/jpeg" } };
}

// Administration --------------------------------------------------------------------------------------------------------------------
interface AdminRow {
  state: DocsState;
  settings: AdminDocs["settings"] & { order: string[] | null };
  sections: AdminSectionRow[];
  members: AdminMember[];
  stats: DocsStats | null;
}

export function shapeAdmin(row: AdminRow | null, switches: Record<string, boolean> | null = null): AdminDocs {
  const stored = new Map((row?.sections ?? []).map((s) => [s.key, s]));
  return {
    ready: !!row,
    state: row?.state ?? { open: true, reason: "open", opens_at: null },
    settings: row ? { enabled: row.settings.enabled, starts_at: row.settings.starts_at, ends_at: row.settings.ends_at, team_name: row.settings.team_name } : { enabled: true, starts_at: null, ends_at: null, team_name: null },
    sections: orderedKeys(row?.settings.order).map((key) => {
      const s = stored.get(key);
      return {
        key, group: groupOf(key), builtin: { heading: DEFAULT_SECTIONS[key].title, text: DEFAULT_SECTIONS[key].body },
        draft: s && s.draft_body !== null && s.draft_title !== null ? { heading: s.draft_title, text: s.draft_body, at: s.draft_at } : null,
        published: s && s.published_body !== null && s.published_title !== null ? { heading: s.published_title, text: s.published_body, at: s.published_at, version: s.published_version } : null,
      };
    }),
    members: row?.members ?? [],
    stats: row?.stats ?? null,
    switches,
  };
}

export async function adminDocs(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const [{ data, error }, switches] = await Promise.all([c.sb.rpc("docs_admin_get"), readSwitches(c.sb).catch(() => null)]);
  if (error && !notMigrated(error)) throw new ApiError(error.code === "42501" ? "forbidden" : "internal_error", "The page settings could not be read.");
  return { data: shapeAdmin(error ? null : (data as AdminRow), switches) };
}

const When = z.iso.datetime({ offset: true }).nullable();
const SettingsAction = z.discriminatedUnion("action", [
  z.strictObject({
    action: z.literal("access"), enabled: z.boolean(), starts_at: When, ends_at: When,
    duration: z.strictObject({ amount: z.number().int().min(1).max(3650), unit: z.enum(["hours", "days"]) }).nullable().default(null),
  }),
  z.strictObject({ action: z.literal("move"), key: z.enum(SECTION_KEYS as [SectionKey, ...SectionKey[]]), step: z.union([z.literal(-1), z.literal(1)]) }),
  z.strictObject({ action: z.literal("team_name"), name: z.string().trim().max(120) }),
]);

export async function saveSettings(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const b = parse(SettingsAction, c.body);
  if (b.action === "access") {
    if (b.duration && b.ends_at) throw new ApiError("validation_failed", "Give an end time or a duration, not both.", { ends_at: "both" });
    const ends = b.duration ? endAfter(b.starts_at, b.duration.amount, b.duration.unit) : b.ends_at;
    if (ends && b.starts_at && Date.parse(ends) <= Date.parse(b.starts_at)) throw new ApiError("validation_failed", "The end must be after the start.", { ends_at: "before_start" });
    return { data: { state: await rpc<DocsState>(c.sb, "docs_set_access", { p_enabled: b.enabled, p_starts: b.starts_at, p_ends: ends }), ends_at: ends } };
  }
  if (b.action === "move") {
    const now = await rpc<AdminRow>(c.sb, "docs_admin_get");
    const order = moveSection(now.settings.order, b.key, b.step);
    await rpc(c.sb, "docs_set_order", { p_keys: order });
    return { data: { order } };
  }
  await rpc(c.sb, "docs_set_team_name", { p_name: b.name });
  return { data: { team_name: b.name || null } };
}

const Words = { heading: z.string().trim().min(1).max(120), text: z.string().trim().min(1).max(20_000) };
const SectionAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("save"), ...Words }),
  z.strictObject({ action: z.literal("publish"), ...Words }),
  z.strictObject({ action: z.literal("discard") }),
  z.strictObject({ action: z.literal("unpublish") }),
  z.strictObject({ action: z.literal("restore"), version: z.number().int().min(1) }),
]);
interface VersionRow { version: number; title: string; body: string; published_at: string; published_by: string | null }

async function versions(c: Ctx, key: SectionKey): Promise<SectionVersion[]> {
  const rows = await rpc<VersionRow[] | null>(c.sb, "docs_versions", { p_key: key });
  return (rows ?? []).map(({ title, body, ...v }) => ({ ...v, heading: title, text: body }));
}

export async function sectionHistory(c: Ctx): Promise<Result> {
  requireAdmin(c);
  return { data: await versions(c, sectionKey(c)) };
}

/** Save, publish (which saves first, so what is on the screen is what goes live), discard, go back to the built-in text, or restore. */
export async function sectionAction(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const key = sectionKey(c);
  const b = parse(SectionAction, c.body);
  switch (b.action) {
    case "save":
    case "publish": {
      await rpc(c.sb, "docs_save_draft", { p_key: key, p_title: b.heading, p_body: b.text });
      if (b.action === "save") return { data: { saved: true } };
      return { data: await rpc(c.sb, "docs_publish", { p_key: key }) };
    }
    case "discard": await rpc(c.sb, "docs_discard_draft", { p_key: key }); return { data: { discarded: true } };
    case "unpublish": await rpc(c.sb, "docs_unpublish", { p_key: key }); return { data: { unpublished: true } };
    case "restore": {
      // An old version comes back as a draft; it goes live only when it is published again.
      const old = (await versions(c, key)).find((v) => v.version === b.version);
      if (!old) throw new ApiError("not_found", "Unknown version.");
      await rpc(c.sb, "docs_save_draft", { p_key: key, p_title: old.heading, p_body: old.text });
      return { data: { saved: true } };
    }
  }
}

const Member = z.strictObject({
  id: z.uuid().nullable().default(null),
  name: z.string().trim().min(2).max(120),
  role: z.string().trim().min(2).max(160),
  email: z.union([z.literal(""), z.email().max(200)]).default(""),
  show_email: z.boolean().default(false),
});

export async function saveMember(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const b = parse(Member, c.body);
  const id = await rpc<string>(c.sb, "docs_save_member", { p_id: b.id, p_name: b.name, p_role: b.role, p_email: b.email || null, p_show_email: !!b.email && b.show_email });
  return { status: b.id ? 200 : 201, data: { id } };
}

const MemberAction = z.discriminatedUnion("action", [
  z.strictObject({ action: z.literal("delete") }),
  z.strictObject({ action: z.literal("move"), step: z.union([z.literal(-1), z.literal(1)]) }),
  z.strictObject({ action: z.literal("remove_photo") }),
]);

export async function memberAction(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const id = uuid(c);
  const b = parse(MemberAction, c.body);
  if (b.action === "delete") await rpc(c.sb, "docs_delete_member", { p_id: id });
  else if (b.action === "move") await rpc(c.sb, "docs_move_member", { p_id: id, p_step: b.step });
  else await rpc(c.sb, "docs_set_member_photo", { p_id: id, p_photo: null });
  return { data: { ok: true } };
}

/** Multipart field `file`. */
export async function saveMemberPhoto(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const id = uuid(c);
  const form = await c.req.formData().catch(() => null);
  const file = form?.get("file");
  if (!(file instanceof File)) throw new ApiError("validation_failed", "Send the photo as the multipart field 'file'.", { file: "required" });
  if (file.size < 100 || file.size > MAX_UPLOAD_BYTES) throw new ApiError("validation_failed", "A photo must be between 100 bytes and 8 MB.", { file: "size" });
  const photo = await prepareMemberPhoto(new Uint8Array(await file.arrayBuffer()));
  await scanForMalware(Buffer.from(photo, "base64"));
  await rpc(c.sb, "docs_set_member_photo", { p_id: id, p_photo: photo });
  return { data: { ok: true } };
}
