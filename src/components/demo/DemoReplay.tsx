"use client";
import Link from "next/link";
import { useEffect, useState } from "react";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { DEMO_CASE_REF, REPLAY_STEPS, stepReplay } from "@/lib/demo/tour";
import { fmtNum } from "@/lib/format";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";

/** WP 12: replay of one scripted case. Nothing is stored or sent; it is a scripted walk-through and says so at the top. */
export default function DemoReplay() {
  const t = useT();
  const lang = useLang();
  const [i, setI] = useState(0);
  const [playing, setPlaying] = useState(false);
  const last = REPLAY_STEPS.length - 1;
  useEffect(() => {
    if (!playing) return;
    const id = setInterval(() => setI((x) => { const n = stepReplay(x, 1); if (n === last) setPlaying(false); return n; }), 4500);
    return () => clearInterval(id);
  }, [playing, last]);
  const s = REPLAY_STEPS[i];
  const actor = s.actor === "citizen" ? t.dkActorCitizen : s.actor === "ai" ? t.dkActorAi : t.dkActorOffice;
  return (
    <section aria-labelledby="demo-replay" className="space-y-3">
      <div>
        <h2 id="demo-replay" className="jk-h2">{t.dkReplayTitle}</h2>
        <p className="text-muted">{t.dkReplayLead}</p>
      </div>
      <Card tone="info">
        <p className="mb-2"><Badge tone="warning" icon="◐">{t.dkReplayLabel}</Badge></p>
        <ol className="mb-3 flex gap-1" aria-label={t.dkReplayTitle}>
          {REPLAY_STEPS.map((r, k) => <li key={r.key} aria-current={k === i ? "step" : undefined} className={`h-2 flex-1 rounded-full ${k <= i ? "bg-civic" : "bg-slate-200"}`}><span className="sr-only">{fmtNum(k + 1, lang)}</span></li>)}
        </ol>
        <div aria-live="polite" className="space-y-2">
          <p className="flex flex-wrap items-center gap-2">
            <b>{t.dkStepWord} {fmtNum(i + 1, lang)} / {fmtNum(REPLAY_STEPS.length, lang)}</b>
            <Badge tone="neutral">{actor}</Badge>
            <Badge tone={s.human ? "success" : "neutral"} icon={s.human ? "✓" : "…"}>{s.human ? t.dkHumanYes : t.dkHumanNo}</Badge>
          </p>
          <p className="text-lg">{t[s.key]}</p>
          {i === last && <p className="text-muted">{t.dkRpEnd}</p>}
        </div>
        <div className="mt-3 flex flex-wrap gap-2">
          <Button variant="secondary" onClick={() => { setPlaying(false); setI((x) => stepReplay(x, -1)); }} disabled={i === 0}>{t.dkPrev}</Button>
          <Button onClick={() => { setPlaying(false); setI((x) => stepReplay(x, 1)); }} disabled={i === last}>{t.dkNext}</Button>
          <Button variant="secondary" onClick={() => { if (i === last) setI(0); setPlaying((p) => !p); }}>{playing ? t.dkPause : t.dkPlay}</Button>
          <Button variant="secondary" onClick={() => { setPlaying(false); setI(0); }}>{t.dkRestart}</Button>
        </div>
        <p className="mt-3"><Link href={`/issue/${DEMO_CASE_REF}`} className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t.dkRpOpenCase}</Link></p>
      </Card>
    </section>
  );
}
