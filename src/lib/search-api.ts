import { api } from "@/lib/api-client";

/** One hit of `GET /api/v1/search` (public records only; the server returns reference, title, area key and date, nothing personal). */
export interface SearchHit { kind: "issue" | "idea" | "question" | "announcement" | "project" | "notice"; ref: string; title: string; constituency_key: string; created_at: string }

/** Label of a notice hit. Kept here, not in the dictionary: notice strings never go into the first-load dictionary. */
export const NOTICE_HIT_LABEL = { bn: "সরকারি নোটিশ", en: "Government notice" };

/** Shortest query the server accepts (the same rule as the route). */
export const SEARCH_MIN = 2;

/** Searches every public record of the area on the server, so a result does not depend on what the list has loaded. */
export async function fetchSearch(q: string, constituency: string, signal?: AbortSignal): Promise<SearchHit[]> {
  const p = new URLSearchParams({ q: q.trim(), constituency, limit: "20" });
  const { data } = await api<SearchHit[]>(`/search?${p}`, { signal });
  return data;
}

/** Where a hit opens. Questions and announcements have no page of their own yet, so they open the list they belong to. */
export function hitHref(h: Pick<SearchHit, "kind" | "ref">): string {
  switch (h.kind) {
    case "issue": return `/issue/${encodeURIComponent(h.ref)}`;
    case "idea": return `/ideas/${encodeURIComponent(h.ref)}`;
    case "project": return `/projects/${encodeURIComponent(h.ref)}`;
    case "question": return "/ask";
    case "announcement": return "/area";
    case "notice": return `/notices/${encodeURIComponent(h.ref)}`;
  }
}
