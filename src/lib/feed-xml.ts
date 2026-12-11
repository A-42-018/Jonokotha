/**
 * Atom 1.0 and RSS 2.0 writers for the public notice feeds (NT-N2). Pure: no database, no network. Every value is escaped, and characters that XML 1.0
 * does not allow are dropped, so a stray control character in a title cannot break a reader.
 */
export interface FeedItem { id: string; url: string; title: string; summary?: string | null; published: string; updated?: string | null; author?: string | null; category?: string | null }
export interface FeedMeta { title: string; description: string; selfUrl: string; siteUrl: string; lang: "bn" | "en"; updated?: string | null }
export type FeedFormat = "atom" | "rss";

const ILLEGAL = /[^\t\n\r -퟿-�\u{10000}-\u{10FFFF}]/gu;
export const xmlEscape = (s: string): string =>
  s.replace(ILLEGAL, "").replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;").replace(/'/g, "&apos;");

const el = (name: string, value: string | null | undefined) => (value ? `<${name}>${xmlEscape(value)}</${name}>` : "");
const iso = (s: string) => { const d = new Date(s); return Number.isNaN(d.getTime()) ? new Date(0).toISOString() : d.toISOString(); };
const rfc822 = (s: string) => new Date(iso(s)).toUTCString();
const newest = (m: FeedMeta, items: FeedItem[]) => m.updated ?? items.map((i) => i.updated ?? i.published).sort().at(-1) ?? new Date(0).toISOString();

export function atomFeed(m: FeedMeta, items: FeedItem[]): string {
  const entries = items.map((i) => `<entry>${el("id", i.url)}${el("title", i.title)}<link rel="alternate" href="${xmlEscape(i.url)}"/>`
    + `${el("published", iso(i.published))}${el("updated", iso(i.updated ?? i.published))}${el("summary", i.summary)}`
    + `${i.author ? `<author>${el("name", i.author)}</author>` : ""}${i.category ? `<category term="${xmlEscape(i.category)}"/>` : ""}</entry>`).join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>\n<feed xmlns="http://www.w3.org/2005/Atom" xml:lang="${m.lang}">`
    + `${el("id", m.selfUrl)}${el("title", m.title)}${el("subtitle", m.description)}${el("updated", iso(newest(m, items)))}`
    + `<link rel="self" href="${xmlEscape(m.selfUrl)}"/><link rel="alternate" href="${xmlEscape(m.siteUrl)}"/><author>${el("name", m.title)}</author>\n${entries}\n</feed>\n`;
}

export function rssFeed(m: FeedMeta, items: FeedItem[]): string {
  const rows = items.map((i) => `<item>${el("title", i.title)}${el("link", i.url)}<guid isPermaLink="true">${xmlEscape(i.url)}</guid>`
    + `${el("pubDate", rfc822(i.published))}${el("description", i.summary)}${el("category", i.category)}</item>`).join("\n");
  return `<?xml version="1.0" encoding="utf-8"?>\n<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom"><channel>`
    + `${el("title", m.title)}${el("link", m.siteUrl)}${el("description", m.description)}${el("language", m.lang)}${el("lastBuildDate", rfc822(newest(m, items)))}`
    + `<atom:link href="${xmlEscape(m.selfUrl)}" rel="self" type="application/rss+xml"/>\n${rows}\n</channel></rss>\n`;
}

export const FEED_TYPES: Record<FeedFormat, string> = { atom: "application/atom+xml; charset=utf-8", rss: "application/rss+xml; charset=utf-8" };
export const buildFeed = (format: FeedFormat, m: FeedMeta, items: FeedItem[]) => (format === "rss" ? rssFeed(m, items) : atomFeed(m, items));
