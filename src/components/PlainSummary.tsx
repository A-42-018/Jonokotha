import Card from "@/components/ui/Card";
import { PLAIN_PAGES, type PlainPage } from "@/lib/plain/pages";
import type { Dict } from "@/lib/i18n";

/**
 * The simple-language version of a page (WP 6): short lines on top, and one tap to the full original text, which stays on the same page
 * under the anchor `#original`. The lines are written by hand and checked sentence by sentence against the original in
 * tests/unit/plain-language.test.ts. Nothing here is generated at run time.
 */
export default function PlainSummary({ t, page }: { t: Dict; page: PlainPage }) {
  const get = (k: string) => (t as unknown as Record<string, string>)[k];
  return (
    <Card tone="info" title={t.plainTitle}>
      <ul className="list-disc space-y-1 ps-5">{PLAIN_PAGES[page].map((l) => <li key={l.plain}>{get(l.plain)}</li>)}</ul>
      <p className="mt-2 text-sm text-muted">{t.plainNote}</p>
      <a href="#original" className="inline-flex min-h-11 items-center text-civic underline">{t.plainJump}</a>
    </Card>
  );
}
