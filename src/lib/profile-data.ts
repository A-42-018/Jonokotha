import type { SupabaseClient } from "@supabase/supabase-js";
import type { Actor } from "./auth";
import { country } from "./country";
import { followedBodies } from "./followed-bodies";
import { KIND_LABELS, type NoticeKind } from "./notice-rules";
import type { IssueStatus } from "./types";

/**
 * What the profile page (/me) shows besides the reports list. Every read runs as the signed-in person, so row-level security limits it to
 * their own rows (or, for staff, their own office). A part that cannot be read is `null` and the page says so; it is never guessed.
 */

async function soft<T>(fn: () => Promise<T>): Promise<T | null> {
  try { return await fn(); } catch { return null; }
}

export interface FollowItem { type: string; label: string | { bn?: string; en?: string } | null; target: string | null; href: string | null; createdAt: string }
export interface IdeaItem { ref: string; title: string; status: string; createdAt: string }
export interface QuestionItem { ref: string; title: string; status: string; createdAt: string }

/** Total "me too" marks on the person's own reports (numbers only, never who). */
export const supportTotal = (sb: SupabaseClient, refs: string[]) => soft(async () => {
  if (!refs.length) return 0;
  const { data, error } = await sb.rpc("issue_affected_counts", { p_refs: refs });
  if (error) throw error;
  return ((data ?? []) as { affected_count: number }[]).reduce((n, r) => n + (r.affected_count ?? 0), 0);
});

export const myFollows = (sb: SupabaseClient, userId: string) => soft(async () => {
  const cols = "target_type,category,created_at,issues(ref,title),constituencies(key,name_bn,name_en),projects(ref,title),representatives(id,full_name)";
  const read = (c: string) => sb.from("follows").select(c).eq("user_id", userId).order("created_at", { ascending: false }).limit(100);
  let res = await read(`${cols},gov_body_id,notice_kind`);
  if (res.error?.code === "42703") res = await read(cols); // the two columns exist only after migration 0307
  const { data, error } = res;
  if (error) throw error;
  const bodies = await followedBodies(sb, ((data ?? []) as unknown as { gov_body_id?: string | null }[]).map((r) => r.gov_body_id));
  type Row = { target_type: string; category: string | null; gov_body_id?: string | null; notice_kind?: string | null; created_at: string; issues: { ref: string; title: string } | null; constituencies: { key: string; name_bn: string; name_en: string } | null; projects: { ref: string; title: string } | null; representatives: { id: string; full_name: string } | null };
  return ((data ?? []) as unknown as Row[]).map((r): FollowItem => {
    switch (r.target_type) {
      case "issue": return { type: "issue", label: r.issues?.title ?? null, target: r.issues?.ref ?? null, href: r.issues ? `/issue/${r.issues.ref}` : null, createdAt: r.created_at };
      case "area": return { type: "area", label: r.constituencies ? { bn: r.constituencies.name_bn, en: r.constituencies.name_en } : null, target: r.constituencies?.key ?? null, href: "/area", createdAt: r.created_at };
      case "project": return { type: "project", label: r.projects?.title ?? null, target: r.projects?.ref ?? null, href: r.projects ? `/projects/${r.projects.ref}` : null, createdAt: r.created_at };
      case "representative": return { type: "representative", label: r.representatives?.full_name ?? null, target: r.representatives?.id ?? null, href: r.representatives ? `/mp/${r.representatives.id}` : null, createdAt: r.created_at };
      case "gov_body": { const b = bodies.get(r.gov_body_id ?? ""); return { type: "gov_body", label: b?.name ?? null, target: b?.slug ?? null, href: null, createdAt: r.created_at }; }
      case "notice_kind": return { type: "notice_kind", label: KIND_LABELS[r.notice_kind as NoticeKind] ?? null, target: r.notice_kind ?? null, href: null, createdAt: r.created_at };
      default: return { type: r.target_type, label: null, target: r.category, href: null, createdAt: r.created_at };
    }
  });
});

export const myIdeas = (sb: SupabaseClient, userId: string) => soft(async () => {
  const { data, error } = await sb.from("ideas").select("ref,title,status,created_at").eq("author_id", userId).order("created_at", { ascending: false }).limit(100);
  if (error) throw error;
  return ((data ?? []) as { ref: string; title: string; status: string; created_at: string }[]).map((r): IdeaItem => ({ ref: r.ref, title: r.title, status: r.status, createdAt: r.created_at }));
});

export const myQuestionList = (sb: SupabaseClient, userId: string) => soft(async () => {
  const { data, error } = await sb.from("questions").select("ref,title,status,created_at").eq("asker_id", userId).order("last_message_at", { ascending: false }).limit(100);
  if (error) throw error;
  return ((data ?? []) as { ref: string; title: string; status: string; created_at: string }[]).map((r): QuestionItem => ({ ref: r.ref, title: r.title, status: r.status, createdAt: r.created_at }));
});

/** The office the staff member works for: the first active membership, with its name. */
export const officeArea = (sb: SupabaseClient, actor: Actor | null) => soft(async () => {
  const m = actor?.offices[0];
  if (!m) return null;
  const { data } = await sb.from("constituencies").select("key,name_bn,name_en").eq("id", m.constituencyId).maybeSingle();
  return data ? { key: (data as { key: string }).key, bn: (data as { name_bn: string }).name_bn, en: (data as { name_en: string }).name_en } : null;
});

export interface OfficeToday { newToday: number | null; waitingOver3: number | null; withAgency: number | null }

/** Midnight today in the country's time zone, as an ISO instant. */
function startOfToday(now = Date.now()): string {
  const tz = country().timezone;
  const day = new Date(now).toLocaleDateString("en-CA", { timeZone: tz });
  // The zone's offset at this moment, from the difference between the local wall clock and UTC.
  const wall = new Date(new Date(now).toLocaleString("en-US", { timeZone: tz })).getTime();
  const offset = wall - new Date(new Date(now).toLocaleString("en-US", { timeZone: "UTC" })).getTime();
  return new Date(Date.parse(`${day}T00:00:00Z`) - offset).toISOString();
}

/**
 * Today's three office counts for the staff member's own offices: reports in today, reports with no office reply after more than three
 * days (still submitted or under review), and reports waiting on an agency (referred). Each is null when it cannot be read.
 */
export async function officeToday(sb: SupabaseClient, actor: Actor | null, now = Date.now()): Promise<OfficeToday> {
  const ids = actor?.offices.map((o) => o.constituencyId) ?? [];
  if (!ids.length) return { newToday: null, waitingOver3: null, withAgency: null };
  const count = (build: (q: ReturnType<typeof base>) => ReturnType<typeof base>) => soft(async () => {
    const { count: n, error } = await build(base());
    if (error) throw error;
    return n ?? 0;
  });
  const base = () => sb.from("issues").select("id", { count: "exact", head: true }).in("constituency_id", ids);
  const [newToday, waitingOver3, withAgency] = await Promise.all([
    count((q) => q.gte("created_at", startOfToday(now))),
    count((q) => q.in("status", ["submitted", "under_review"]).lt("created_at", new Date(now - 3 * 86_400_000).toISOString())),
    count((q) => q.eq("status", "referred_to_authority")),
  ]);
  return { newToday, waitingOver3, withAgency };
}

export interface StaffAction { ref: string; toStatus: IssueStatus | null; eventType: string; at: string }

/** The staff member's own latest actions on reports (status changes and other logged events), newest first. */
export const myRecentActions = (sb: SupabaseClient, userId: string) => soft(async () => {
  const { data, error } = await sb.from("issue_events").select("event_type,to_status,created_at,issues(ref)").eq("actor_id", userId).order("created_at", { ascending: false }).limit(6);
  if (error) throw error;
  type Row = { event_type: string; to_status: IssueStatus | null; created_at: string; issues: { ref: string } | null };
  return ((data ?? []) as unknown as Row[]).filter((r) => r.issues).map((r): StaffAction => ({ ref: r.issues!.ref, toStatus: r.to_status, eventType: r.event_type, at: r.created_at }));
});
