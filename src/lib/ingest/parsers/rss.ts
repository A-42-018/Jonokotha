import { attachmentMime, candidate, dedupeCandidates, decodeEntities, officialLink, parseOfficialDate, type CandidateFile, type NoticeCandidate, type ParseOptions } from "../notice-candidates";

/** RSS 2.0 and Atom (parsers `rss` and `atom`): a small reader for the few tags a notice needs. No XML library, no external entities. */
const inner = (block: string, tag: string) => new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, "i").exec(block)?.[1] ?? "";
const uncdata = (s: string) => s.replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, "$1").trim();
const attr = (tag: string, name: string) => new RegExp(`\\s${name}\\s*=\\s*(?:"([^"]*)"|'([^']*)')`, "i").exec(tag)?.slice(1).find((v) => v !== undefined);

/** A feed time (RFC 822 or ISO) as the calendar day in the country's time zone; a day written out in words is read as it stands. */
function feedDay(raw: string, timeZone: string): string | null {
  const t = uncdata(raw);
  if (!t) return null;
  const when = new Date(t);
  if (Number.isNaN(when.getTime()) || !/\d{2}:\d{2}/.test(t)) return parseOfficialDate(t);
  return new Intl.DateTimeFormat("en-CA", { timeZone, year: "numeric", month: "2-digit", day: "2-digit" }).format(when);
}

export function parseFeed(xml: string, o: ParseOptions): NoticeCandidate[] {
  const body = xml.replace(/<!DOCTYPE[\s\S]*?>/gi, " ").replace(/<!--[\s\S]*?-->/g, " ");
  if (!/<(rss|feed|rdf:RDF)\b/i.test(body)) throw new Error("not a feed");
  const entries = [...body.matchAll(/<(item|entry)(?:\s[^>]*)?>([\s\S]*?)<\/\1>/gi)].map((m) => m[2]);
  return dedupeCandidates(entries.map((e) => {
    const linkTags = [...e.matchAll(/<link\b[^>]*>/gi)].map((m) => m[0]);
    const alternate = linkTags.find((t) => attr(t, "href") && (attr(t, "rel") ?? "alternate") === "alternate");
    const href = alternate ? attr(alternate, "href")! : decodeEntities(uncdata(inner(e, "link")));
    const url = href ? officialLink(href, o.baseUrl) : null;
    if (!url) return null;
    const files: CandidateFile[] = [...e.matchAll(/<(?:enclosure|link)\b[^>]*>/gi)].flatMap((m) => {
      const tag = m[0];
      const isFile = tag.startsWith("<enclosure") || attr(tag, "rel") === "enclosure";
      const f = isFile ? officialLink(attr(tag, "url") ?? attr(tag, "href") ?? "", o.baseUrl) : null;
      return f && attachmentMime(f) ? [{ url: f, mime: attachmentMime(f) }] : [];
    });
    const when = inner(e, "pubDate") || inner(e, "published") || inner(e, "dc:date") || inner(e, "updated");
    return candidate({ url, title: inner(e, "title"), context: inner(e, "description") || inner(e, "summary"), issued: feedDay(when, o.timeZone ?? "UTC"), attachments: files });
  }));
}
