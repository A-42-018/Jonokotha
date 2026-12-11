"use client";
import type { Dict } from "@/lib/i18n";

/** The four sample texts of the "Try an example" menu, in the page language. */
export const exampleTexts = (t: Dict): string[] => [t.fpExText1, t.fpExText2, t.fpExText3, t.fpExText4];

/**
 * "Try an example" (a-example): a small menu under the report box. Choosing a sample only fills the box. The form keeps the sample out of the saved
 * draft and refuses to send while the box still holds it, so a sample can never become a real report.
 */
export default function TryExample({ t, onPick }: { t: Dict; onPick: (text: string) => void }) {
  const labels = [t.fpExLabel1, t.fpExLabel2, t.fpExLabel3, t.fpExLabel4];
  const texts = exampleTexts(t);
  return (
    <details className="jk-example rounded-xl border border-line/50 bg-white px-3 py-1">
      <summary className="flex min-h-11 cursor-pointer items-center gap-2 text-civic underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
        <span aria-hidden>💡</span>{t.fpExTitle}
      </summary>
      <div className="space-y-2 pb-2">
        <p className="text-sm text-muted">{t.fpExHint}</p>
        <ul className="flex flex-wrap gap-2">
          {labels.map((label, i) => (
            <li key={label}>
              <button type="button" onClick={() => onPick(texts[i])}
                className="inline-flex min-h-11 items-center rounded-full border border-civic/40 bg-white px-4 text-sm font-medium text-foreground hover:border-civic focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
                {label}
              </button>
            </li>
          ))}
        </ul>
      </div>
    </details>
  );
}
