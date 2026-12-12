"use client";
import { useState } from "react";
import AiSuggestionNote from "@/components/ui/AiSuggestionNote";
import Button from "@/components/ui/Button";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import type { AiSort, AiSortResult } from "@/lib/ai-sort";
import { requestAiSort } from "@/lib/ai-sort-api";
import { fillNum, fmtDate } from "@/lib/format";
import type { CaseRecord } from "@/lib/types";
import { aiSortError } from "./ai-sort-message";

/** The command button of the AI priority sort, and what it last did. The model is called only from the click handler here and in the row's "sort again". */
export default function AiSortBar({ cases, constituency, canSort, ai, onSorted }: { cases: CaseRecord[]; constituency: string; canSort: boolean; ai: AiSort | null; onSorted: (r: AiSortResult) => void }) {
  const t = useT();
  const lang = useLang();
  const [busy, setBusy] = useState(false);
  const [said, setSaid] = useState<{ error: boolean; text: string } | null>(null);
  const withAi = cases.filter((c) => ai?.items[c.ref]).length;
  const sample = withAi > 0 && cases.every((c) => !ai?.items[c.ref] || ai.items[c.ref].sample);

  async function sort() {
    setBusy(true); setSaid(null);
    try {
      const r = await requestAiSort(constituency, cases);
      onSorted(r);
      const isSample = Object.values(r.items).some((x) => x.sample);
      const first = r.sorted === 0 ? t.aisNothing : fillNum(isSample ? t.aisDoneSample : t.aisDone, { n: r.sorted }, lang);
      setSaid({ error: false, text: r.left > 0 && r.sorted > 0 ? `${first} ${fillNum(t.aisLeft, { n: r.left }, lang)}` : first });
    } catch (e) {
      setSaid({ error: true, text: aiSortError(e, t) });
    }
    setBusy(false);
  }

  return (
    <div role="group" aria-label={t.aisTitle} className="jk-card space-y-2 rounded-2xl p-3">
      <div className="flex flex-wrap items-center gap-3">
        {canSort ? <Button loading={busy} onClick={() => void sort()}>{busy ? t.aisWorking : t.aisButton}</Button> : <p className="text-sm text-muted">{t.aisOnlyManagers}</p>}
        <p className="text-sm">
          {ai?.lastRun
            ? sample ? fillNum(t.aisLastRunSample, { date: fmtDate(ai.lastRun.at, lang) }, lang) : t.aisLastRun.replace("{date}", fmtDate(ai.lastRun.at, lang)).replace("{model}", ai.lastRun.model ?? "—")
            : withAi === 0 ? t.aisNeverRun : null}
          {withAi > 0 && <> {fillNum(t.aisCountAi, { n: withAi, m: cases.length - withAi }, lang)}</>}
        </p>
      </div>
      <p role="status" aria-live="polite" className={said?.error ? "text-sm font-medium text-danger" : "text-sm"}>{said?.text}</p>
      {canSort && <p className="text-xs text-muted">{t.aisExplain}</p>}
      <AiSuggestionNote t={t} />
    </div>
  );
}
