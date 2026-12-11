import { attachmentMime, candidate, dedupeCandidates, officialLink, parseOfficialDate, visibleText, type NoticeCandidate, type ParseOptions } from "../notice-candidates";

/**
 * A page that is a list of PDF links (parser `link_list_pdf`). Each linked PDF is one notice: the link text is the title, and the text of the list item or
 * table row around it gives the date and number. Links that are not PDF files (menus, other pages) are ignored.
 */
export function parseLinkList(html: string, o: ParseOptions): NoticeCandidate[] {
  const body = html.replace(/<!--[\s\S]*?-->/g, " ").replace(/<(script|style|nav|header|footer)\b[\s\S]*?<\/\1>/gi, " ");
  const out: (NoticeCandidate | null)[] = [];
  const BLOCK = /<(li|tr|p|dd)\b[^>]*>/gi;
  for (const m of body.matchAll(/<a\b[^>]*?href\s*=\s*(?:"([^"]*)"|'([^']*)')[^>]*>([\s\S]*?)<\/a>/gi)) {
    const url = officialLink(m[1] ?? m[2] ?? "", o.baseUrl);
    if (!url || attachmentMime(url) !== "application/pdf") continue;
    // the enclosing block: from the nearest opening tag before the link to its closing tag
    const before = body.slice(Math.max(0, m.index - 600), m.index);
    const open = [...before.matchAll(BLOCK)].pop();
    let context = "";
    if (open) {
      const start = Math.max(0, m.index - 600) + open.index;
      const end = body.toLowerCase().indexOf(`</${open[1].toLowerCase()}>`, m.index);
      if (end > 0 && end - start < 1500) context = visibleText(body.slice(start, end));
    }
    const text = visibleText(m[3]);
    const generic = text.length < 8 || /^(download|view|pdf|ডাউনলোড|দেখুন)\b/i.test(text);
    out.push(candidate({ url, title: generic ? context : text, context, issued: parseOfficialDate(context || text), attachments: [{ url, mime: "application/pdf" }] }));
  }
  return dedupeCandidates(out);
}
