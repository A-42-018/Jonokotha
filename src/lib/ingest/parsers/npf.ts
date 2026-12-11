import { attachmentMime, candidate, dedupeCandidates, officialLink, parseOfficialDate, visibleText, type CandidateFile, type NoticeCandidate, type ParseOptions } from "../notice-candidates";

/**
 * The notice table that government portals share (parser `npf_notice_table`): one row per notice with a serial number, the title (usually a link to the
 * notice page), the publishing date and a download link. Columns are read by what they hold, not by position, so a reordered or extra column does not break it.
 */
const anchors = (html: string, baseUrl: string) =>
  [...html.matchAll(/<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)].flatMap((m) => {
    const url = officialLink(m[1] ?? m[2] ?? "", baseUrl);
    return url ? [{ url, text: visibleText(m[3]) }] : [];
  });

export function parseNpfTable(html: string, o: ParseOptions): NoticeCandidate[] {
  const body = html.replace(/<!--[\s\S]*?-->/g, " ");
  const rows = [...body.matchAll(/<tr\b[^>]*>([\s\S]*?)<\/tr>/gi)].map((m) => m[1]);
  if (!rows.length) throw new Error("no table rows");
  const out: (NoticeCandidate | null)[] = [];
  for (const row of rows) {
    const cells = [...row.matchAll(/<td\b[^>]*>([\s\S]*?)<\/td>/gi)].map((m) => m[1]);
    if (cells.length < 2) continue;                                       // header rows use <th>
    const links = anchors(row, o.baseUrl);
    if (!links.length) continue;
    const texts = cells.map(visibleText);
    const page = links.find((l) => !attachmentMime(l.url));
    const files: CandidateFile[] = links.filter((l) => attachmentMime(l.url)).map((l) => ({ url: l.url, mime: attachmentMime(l.url) }));
    // the date column is a short cell that is nothing but a date
    const dateAt = texts.findIndex((t) => t.length <= 40 && parseOfficialDate(t) !== null);
    const issued = dateAt >= 0 ? parseOfficialDate(texts[dateAt]) : null;
    // the title is the text of the notice link, else the longest cell that is not the date
    const longest = texts.filter((_, i) => i !== dateAt).sort((a, b) => b.length - a.length)[0] ?? "";
    const title = page && page.text.length >= 10 ? page.text : longest;
    const url = page?.url ?? files[0]?.url;
    if (!url) continue;
    out.push(candidate({ url, title, context: texts.join(" "), issued, attachments: files }));
  }
  return dedupeCandidates(out);
}
