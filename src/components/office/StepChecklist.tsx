"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import Boundary, { saveError } from "@/components/office/ws/Boundary";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDate } from "@/lib/format";
import { nextStep, stepProgress, type IssueStep } from "@/lib/office-ops";
import { addStepTo, fetchSteps, removeStepFrom, setStepDone } from "@/lib/office-ops-api";

/** Step checklist on one case, for work that passes through several agencies. Office only. Ticking a step never changes the case status. */
export default function StepChecklist({ cref, readOnly = false }: { cref: string; readOnly?: boolean }) {
  return <QueryProvider><Inner cref={cref} readOnly={readOnly} /></QueryProvider>;
}

function Inner({ cref, readOnly }: { cref: string; readOnly: boolean }) {
  const t = useT();
  const lang = useLang();
  const qc = useQueryClient();
  const key = ["office-steps", cref];
  const q = useQuery({ queryKey: key, queryFn: () => fetchSteps(cref) });
  const [title, setTitle] = useState("");
  const [agency, setAgency] = useState("");
  const [err, setErr] = useState<string | null>(null);
  const refresh = () => qc.invalidateQueries({ queryKey: key });
  const fail = (e: unknown, fallback: string) => setErr(e instanceof ApiError && e.status === 403 ? t.ooStepNoAccess : e instanceof ApiError && e.code === "rule_not_met" ? t.ooStepFull : e instanceof ApiError && e.isNetwork ? saveError(t, e) : fallback);
  const add = useMutation({ mutationFn: () => addStepTo(cref, title, agency), onSuccess: () => { setTitle(""); setAgency(""); setErr(null); void refresh(); }, onError: (e) => fail(e, t.ooStepAddFail) });
  const tick = useMutation({ mutationFn: (v: { id: string; done: boolean }) => setStepDone(cref, v.id, v.done), onSuccess: () => { setErr(null); void refresh(); }, onError: (e) => fail(e, t.ooStepSaveFail) });
  const del = useMutation({ mutationFn: (id: string) => removeStepFrom(cref, id), onSuccess: () => { setErr(null); void refresh(); }, onError: (e) => fail(e, t.ooStepSaveFail) });

  return (
    <section aria-labelledby="oo-steps-h" className="space-y-3 jk-card p-4">
      <h2 id="oo-steps-h" className="font-medium">{t.ooStepsTitle}</h2>
      <p className="text-xs text-muted">{t.ooStepsLead}</p>
      <Boundary<IssueStep[]> q={q} emptyTitle={t.ooStepsError}>
        {(steps) => {
          const p = stepProgress(steps);
          const next = nextStep(steps);
          return (
            <div className="space-y-2">
              {steps.length === 0 ? <p className="text-sm text-muted">{t.ooStepsEmpty}</p> : (
                <>
                  <p className="text-sm" aria-live="polite">{fillNum(t.ooStepsProgress, { done: p.done, total: p.total }, lang)}{next ? ` · ${fillNum(t.ooStepsNext, { title: next.title }, lang)}` : ""}</p>
                  {!next && <p className="text-sm text-amber-900">{t.ooStepsAllDone}</p>}
                  <ol className="space-y-2">
                    {steps.map((s) => (
                      <li key={s.id} className="flex items-start gap-2">
                        <label className="flex min-h-11 min-w-11 items-center justify-center">
                          <input type="checkbox" className="size-5 accent-civic" checked={!!s.done_at} disabled={readOnly || tick.isPending} onChange={(e) => tick.mutate({ id: s.id, done: e.target.checked })} />
                          <span className="sr-only">{fillNum(t.ooStepTick, { n: s.position, title: s.title }, lang)}</span>
                        </label>
                        <div className="min-w-0 flex-1 py-2 text-sm">
                          <p className={s.done_at ? "text-muted line-through" : "font-medium"}>{s.position}. {s.title}</p>
                          {s.agency_name && <p className="text-xs text-muted">{s.agency_name}</p>}
                          {s.done_at && <p className="text-xs text-leaf-strong">{fillNum(t.ooStepDoneAt, { date: fmtDate(s.done_at, lang) }, lang)}</p>}
                        </div>
                        {!readOnly && !s.done_at && <Button variant="ghost" aria-label={fillNum(t.ooStepRemoveAria, { n: s.position }, lang)} disabled={del.isPending} onClick={() => del.mutate(s.id)}>{t.ooStepRemove}</Button>}
                      </li>
                    ))}
                  </ol>
                </>
              )}
            </div>
          );
        }}
      </Boundary>
      {readOnly ? <p className="text-sm text-muted">{t.oaReadOnly}</p> : <form className="space-y-2" onSubmit={(e) => { e.preventDefault(); if (title.trim().length >= 3) add.mutate(); }}>
        <Input label={t.ooStepTitle} value={title} onChange={(e) => setTitle(e.target.value)} maxLength={160} />
        <Input label={t.ooStepAgency} value={agency} onChange={(e) => setAgency(e.target.value)} maxLength={200} />
        <Button type="submit" variant="secondary" loading={add.isPending} disabled={title.trim().length < 3}>{t.ooStepAdd}</Button>
      </form>}
      {err && <p role="alert" className="text-sm text-danger">{err}</p>}
    </section>
  );
}
