import Card from "@/components/ui/Card";
import { PLAIN_PAGES, type PlainPage } from "@/lib/plain/pages";
import type { Dict } from "@/lib/i18n";

/**
 * The simple-language version of a page (WP 6): short lines on top, and one tap to the full original text. On a page whose original text is on
 * the same page it stays under the anchor `#original`; on a page that has no text of its own (reporting, following a report) `originalHref`
 * points to the page that holds the full rules, and `compact` folds the card away so it never pushes a form down.
 * The lines are written by hand and checked sentence by sentence against the original in tests/unit/plain-language.test.ts. Nothing here is
 * generated at run time. Every card says the Bangla wording still awaits a native-speaker review (docs/aibc/signoffs.md, group 3).
 */
export default function PlainSummary({ t, page, originalHref, compact }: { t: Dict; page: PlainPage; originalHref?: string; compact?: boolean }) {
  const get = (k: string) => (t as unknown as Record<string, string>)[k];
  const body = (
    <>
      <ul className="list-disc space-y-1 ps-5">{PLAIN_PAGES[page].map((l) => <li key={l.plain}>{get(l.plain)}</li>)}</ul>
      <p className="mt-2 text-sm text-muted">{originalHref ? t.fpPlNoteHelp : t.plainNote}</p>
      <p className="text-sm text-muted">{t.fpPlReview}</p>
      {originalHref ? <a href={originalHref} className="inline-flex min-h-11 items-center text-civic underline">{t.fpPlHelp}</a>
        : <a href="#original" className="inline-flex min-h-11 items-center text-civic underline">{t.plainJump}</a>}
    </>
  );
  if (!compact) return <Card tone="info" title={t.plainTitle}>{body}</Card>;
  return (
    <details className="jk-card rounded-2xl p-3">
      <summary className="flex min-h-11 cursor-pointer items-center font-medium">{t.plainTitle}</summary>
      <div className="pt-2">{body}</div>
    </details>
  );
}
