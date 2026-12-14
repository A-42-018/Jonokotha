"use client";
import { useState } from "react";
import { buttonClass } from "@/components/ui/Button";
import { controlClass } from "@/components/ui/Field";

/**
 * Search, PDF, Markdown and sharing for the /docs page. Search hides the sections that do not contain the words; it reads the text
 * already on the page, so nothing is sent or loaded twice. Printing always shows every section.
 */
export default function DocsTools() {
  const [found, setFound] = useState<number | null>(null);
  const [shared, setShared] = useState("");

  function search(q: string) {
    const words = q.toLowerCase().split(/\s+/).filter(Boolean);
    let n = 0;
    for (const el of document.querySelectorAll<HTMLElement>("[data-doc-section]")) {
      const text = (el.textContent ?? "").toLowerCase();
      const hit = words.every((w) => text.includes(w));
      el.toggleAttribute("data-miss", !hit);
      // The list of sections is on the page twice (the folded one for phones and the side column).
      for (const link of document.querySelectorAll(`[data-doc-nav="${el.dataset.docSection}"]`)) link.toggleAttribute("data-miss", !hit);
      if (hit) n++;
    }
    setFound(words.length ? n : null);
  }

  async function share() {
    const url = window.location.href;
    try {
      if (navigator.share) { await navigator.share({ title: document.title, url }); return; }
      await navigator.clipboard.writeText(url);
      setShared("Link copied.");
    } catch (e) {
      // Closing the share sheet is not a failure.
      if ((e as Error)?.name !== "AbortError") setShared(`Copy this address: ${url}`);
    }
  }

  const button = `${buttonClass({ variant: "secondary" })} !rounded-full`;
  return (
    <div className="jk-no-print space-y-2">
      <div className="flex flex-wrap items-center gap-2">
        <label className="min-w-0 flex-1 basis-60">
          <span className="sr-only">Search the sections</span>
          <input type="search" placeholder="Search the sections" onChange={(e) => search(e.target.value)}
            className={`${controlClass(false)} !rounded-full px-4`} />
        </label>
        <button type="button" className={button} onClick={() => window.print()} title="Opens the print dialog; choose Save as PDF">Export PDF</button>
        <a className={button} href="/api/v1/docs/export" download>Markdown</a>
        <button type="button" className={button} onClick={() => void share()}>Share link</button>
      </div>
      <p role="status" className="text-sm text-muted">
        {found === null ? shared : found === 0 ? "No section contains those words." : `${found} ${found === 1 ? "section matches" : "sections match"}.`}
      </p>
    </div>
  );
}
