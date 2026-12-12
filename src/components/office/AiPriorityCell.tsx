"use client";
import { useState } from "react";
import Badge, { type BadgeTone } from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Select from "@/components/ui/Select";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { effectiveLevel, type AiChoice, type AiPriority } from "@/lib/ai-sort";
import { decideAiPriority, requestAiSort } from "@/lib/ai-sort-api";
import { LEVELS, type Level } from "@/lib/ai/triage";
import { detectEmergency } from "@/lib/emergency";
import { fillNum } from "@/lib/format";
import type { Suggested } from "@/lib/office-queue";
import type { CaseRecord } from "@/lib/types";
import { aiSortError } from "./ai-sort-message";

const TONE: Record<Level, BadgeTone> = { low: "neutral", normal: "info", high: "warning", urgent: "danger" };

/** One row's AI suggestion: level and reason in view, the facts and the person's choices behind one tap. Nothing here changes the case. */
export default function AiPriorityCell({ record, ai, rules, constituency, canDecide, canSort, onChange }: {
  record: CaseRecord; ai: AiPriority; rules: Suggested | undefined; constituency: string; canDecide: boolean; canSort: boolean; onChange: (next: AiPriority) => void;
}) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [busy, setBusy] = useState(false);
  const [other, setOther] = useState<Level>(ai.finalLevel ?? ai.level);
  const emergency = ai.emergency || detectEmergency(`${record.title}\n${record.description}`) !== null;
  const level = effectiveLevel(ai, rules?.level);
  const name = (l: Level) => t[`aisLevel_${l}`];
  const label = ai.decision === "ignored" ? t.aisBadgeIgnored
    : (ai.sample && ai.decision === "pending" ? t.aisBadgeSample : ai.decision === "accepted" ? t.aisBadgeAccepted : ai.decision === "changed" ? t.aisBadgeChanged : t.aisBadgePending)
      .replace("{level}", name(ai.decision === "changed" && ai.finalLevel ? ai.finalLevel : ai.level));
  const facts: [string, string][] = [
    [t.aisFactDanger, ai.facts.danger_words.join(", ")], [t.aisFactRisk, ai.facts.people_at_risk], [t.aisFactAffected, ai.facts.affected], [t.aisFactEvidence, ai.facts.evidence],
  ];

  async function act(work: () => Promise<AiPriority | undefined>, done: string) {
    setBusy(true);
    try {
      const next = await work();
      if (next) { onChange(next); toast("success", done); }
    } catch (e) { toast("error", aiSortError(e, t)); }
    setBusy(false);
  }
  const decide = (d: AiChoice) => void act(() => decideAiPriority(record.ref, ai, d, d === "changed" ? other : undefined), t.aisDecided);
  const redo = () => void act(async () => (await requestAiSort(constituency, [record], [record.ref])).items[record.ref], fillNum(t.aisDone, { n: 1 }, lang));

  return (
    <div className="space-y-1">
      <span className="flex flex-wrap items-center gap-1">
        {emergency && <Badge tone="danger">{t.aisEmergency}</Badge>}
        <Badge tone={ai.decision === "ignored" ? "neutral" : TONE[ai.decision === "changed" && ai.finalLevel ? ai.finalLevel : ai.level]}>{label}</Badge>
        {/* What the queue goes by when that is not what the badge says: the rules after "ignore", or a higher level for a changed report. */}
        {level && (ai.decision === "ignored" || (ai.stale && level !== ai.level)) && <Badge tone={TONE[level]}>{name(level)}</Badge>}
      </span>
      {ai.stale && <p className="text-xs text-amber-900">{t.aisStale}</p>}
      {ai.decision !== "ignored" && <p className="text-xs [overflow-wrap:anywhere]" lang={/[ঀ-৿]/.test(ai.reason) ? "bn" : "en"}>{ai.reason}</p>}
      <details>
        <summary className="min-h-11 cursor-pointer py-2.5 text-xs font-medium text-civic underline">{t.aisWhy}<span className="sr-only">: {record.ref}</span></summary>
        <div className="space-y-2 pb-2">
          <dl className="space-y-0.5 text-xs">
            {facts.filter(([, v]) => v).map(([k, v]) => <div key={k}><dt className="inline font-medium">{k}: </dt><dd className="inline [overflow-wrap:anywhere]">{v}</dd></div>)}
          </dl>
          {canDecide && (
            <>
              <div className="flex flex-wrap gap-2">
                <Button variant="secondary" disabled={busy} onClick={() => decide("accepted")}>{t.aisAccept}</Button>
                <Button variant="ghost" disabled={busy} onClick={() => decide("ignored")}>{t.aisIgnore}</Button>
              </div>
              <div className="flex flex-wrap items-end gap-2">
                <Select label={t.aisChangeTo} value={other} onChange={(e) => setOther(e.target.value as Level)} options={[...LEVELS].reverse().map((l) => ({ value: l, label: name(l) }))} />
                <Button variant="secondary" disabled={busy} onClick={() => decide("changed")}>{t.aisChange}</Button>
              </div>
            </>
          )}
          {canSort && <Button variant="ghost" disabled={busy} onClick={redo}>{t.aisRedo}</Button>}
        </div>
      </details>
    </div>
  );
}
