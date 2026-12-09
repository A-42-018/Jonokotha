import { attachmentMime, candidate, dedupeCandidates, officialLink, parseOfficialDate, type NoticeCandidate, type ParseOptions } from "../notice-candidates";
import { parseJsonList } from "../parse";
import { parseCkan } from "./ckan";
import { parseLinkList } from "./links";
import { parseNpfTable } from "./npf";
import { parseFeed } from "./rss";

export const NOTICE_PARSERS = ["npf_notice_table", "rss", "atom", "link_list_pdf", "json_list", "ckan"] as const;
export type NoticeParser = (typeof NOTICE_PARSERS)[number];

/** A plain JSON list of {id, title, url, date?, pdf?} (parser `json_list`). */
function parseJsonNotices(body: string, o: ParseOptions): NoticeCandidate[] {
  const text = (v: unknown) => (typeof v === "string" ? v : "");
  return dedupeCandidates(parseJsonList(body).map(({ payload: p }) => {
    const url = officialLink(text(p.url) || text(p.link), o.baseUrl);
    if (!url) return null;
    const file = officialLink(text(p.pdf) || text(p.attachment), o.baseUrl);
    return candidate({ url, title: text(p.title), context: text(p.summary), issued: parseOfficialDate(text(p.date) || text(p.published_at)), attachments: file && attachmentMime(file) ? [{ url: file, mime: attachmentMime(file) }] : [] });
  }));
}

/** Reads one fetched page with the parser the source names. Throws when the page is not what the parser expects, so a changed page shows as an error. */
export function parseNotices(parser: string, body: string, o: ParseOptions): NoticeCandidate[] {
  switch (parser) {
    case "npf_notice_table": return parseNpfTable(body, o);
    case "rss": case "atom": return parseFeed(body, o);
    case "link_list_pdf": return parseLinkList(body, o);
    case "json_list": return parseJsonNotices(body, o);
    case "ckan": return parseCkan(body, o);
    default: throw new Error(`unknown parser ${parser}`);
  }
}
