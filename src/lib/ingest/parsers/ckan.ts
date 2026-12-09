import { attachmentMime, candidate, dedupeCandidates, officialLink, parseOfficialDate, type NoticeCandidate, type ParseOptions } from "../notice-candidates";

/**
 * A CKAN data portal answer (parser `ckan`, the JSON of `package_search`): one candidate per dataset, linked to its page on the same portal. Resources that
 * are PDF or image files become attachment links.
 */
interface Pack { name?: unknown; title?: unknown; notes?: unknown; metadata_created?: unknown; url?: unknown; resources?: { url?: unknown; name?: unknown }[] }
const str = (v: unknown) => (typeof v === "string" ? v : "");

export function parseCkan(body: string, o: ParseOptions): NoticeCandidate[] {
  const j = JSON.parse(body) as { success?: boolean; result?: { results?: Pack[] } | Pack[] };
  const list = Array.isArray(j.result) ? j.result : j.result?.results;
  if (j.success !== true || !Array.isArray(list)) throw new Error("not a CKAN search answer");
  return dedupeCandidates(list.slice(0, 500).map((p) => {
    const name = str(p.name);
    const url = officialLink(str(p.url) || (name ? `/dataset/${encodeURIComponent(name)}` : ""), o.baseUrl);
    if (!url) return null;
    const files = (p.resources ?? []).flatMap((r) => {
      const f = officialLink(str(r.url), o.baseUrl);
      return f && attachmentMime(f) ? [{ url: f, title: str(r.name).slice(0, 200) || null, mime: attachmentMime(f) }] : [];
    });
    return candidate({ url, title: str(p.title) || name, context: str(p.notes), issued: parseOfficialDate(str(p.metadata_created).slice(0, 10)), attachments: files });
  }));
}
