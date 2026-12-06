"use client";
import { useState } from "react";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { readingCheck } from "@/lib/ai/plain";
import { sentencesOf } from "@/lib/ai/support-check";

/**
 * Reading check for a reply or notice that staff are about to send (WP 6). It flags long sentences and office words and offers a
 * one-sentence-per-line view. It never changes the text: the original stays in the box above, and the person decides.
 */
export default function ReadingCheck({ text }: { text: string }) {
  const t = useT();
  const lang = useLang();
  const [lines, setLines] = useState(false);
  if (!text.trim()) return null;
  const r = readingCheck(text, lang);
  return (
    <div role="note" className="space-y-1 text-sm">
      <p className="text-xs font-medium">{t.rdgTitle}</p>
      {r.ok ? <p className="text-xs text-muted">{t.rdgOk}</p> : (
        <>
          <ul className="list-disc space-y-1 ps-5">{r.issues.map((i, k) => (
            <li key={k}>
              {i.kind === "long" ? t.rdgLong.replace("{n}", String(i.words)) : t.rdgFormal.replace("{w}", i.formal ?? "").replace("{p}", i.plain ?? "")}{" "}
              <span lang={lang}>{i.sentence}</span>
            </li>
          ))}</ul>
          <p className="text-xs text-muted">{t.rdgNote}</p>
        </>
      )}
      <button type="button" className="inline-flex min-h-11 items-center text-civic underline" aria-expanded={lines} onClick={() => setLines((v) => !v)}>{t.rdgView}</button>
      {lines && <ol className="list-decimal space-y-1 ps-5" lang={lang}>{sentencesOf(text).map((s, k) => <li key={k}>{s}</li>)}</ol>}
    </div>
  );
}
