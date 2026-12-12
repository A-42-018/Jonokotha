"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useEffect, useId, useRef, useState } from "react";
import PublicNotice from "@/components/PublicNotice";
import Button, { buttonClass } from "@/components/ui/Button";
import PlannedPanel from "@/components/ui/PlannedPanel";
import Card from "@/components/ui/Card";
import { Checkbox } from "@/components/ui/Choice";
import { cx } from "@/components/ui/cx";
import { FieldError } from "@/components/ui/Field";
import Input from "@/components/ui/Input";
import Select from "@/components/ui/Select";
import Textarea from "@/components/ui/Textarea";
import ClarityHelper from "./ClarityHelper";
import { pill } from "./IdeaSupport";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { costLabel } from "@/lib/country";
import { fillNum } from "@/lib/format";
import { fetchSimilar, ideaBody, postIdea } from "@/lib/ideas-api";
import { newId } from "@/lib/offline-queue";
import { CATEGORIES } from "@/lib/categories";
import QueryProvider from "../QueryProvider";

type Form = { title: string; problem: string; solution: string; benefit: string; area: string; category: string; cost: string; ack: boolean };
const EMPTY: Form = { title: "", problem: "", solution: "", benefit: "", area: "", category: "", cost: "", ack: false };

export function validateIdea(f: Form, t: { idErrTitle: string; idErrProblem: string; idErrSolution: string; idErrCategory: string; idErrAck: string }) {
  const e: Partial<Record<keyof Form, string>> = {};
  if (f.title.trim().length < 5) e.title = t.idErrTitle;
  if (f.problem.trim().length < 10) e.problem = t.idErrProblem;
  if (f.solution.trim().length < 10) e.solution = t.idErrSolution;
  if (!f.category) e.category = t.idErrCategory;
  if (!f.ack) e.ack = t.idErrAck;
  return e;
}

export default function NewIdeaForm(props: { constituency: string; signedIn: boolean }) {
  return <QueryProvider><NewIdeaInner {...props} /></QueryProvider>;
}

/** Submit-an-idea form with similar-idea suggestions while typing. Posts to /api/v1/ideas; a moderator reviews it before it is public. */
function NewIdeaInner({ constituency, signedIn }: { constituency: string; signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [f, setF] = useState<Form>(EMPTY);
  const [errors, setErrors] = useState<Partial<Record<keyof Form, string>>>({});
  const [done, setDone] = useState(false);
  const [removed, setRemoved] = useState(false);
  const key = useRef(newId()); // one Idempotency-Key per idea: a double tap does not post twice
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setF((x) => ({ ...x, [k]: v }));

  // Similar ideas in the same area, looked up a moment after typing stops (the API wants at least 5 characters).
  const [probe, setProbe] = useState("");
  useEffect(() => {
    const text = `${f.title} ${f.problem} ${f.solution}`.trim();
    const id = setTimeout(() => setProbe(text.length >= 5 ? text.slice(0, 2000) : ""), 600);
    return () => clearTimeout(id);
  }, [f.title, f.problem, f.solution]);
  const similarQ = useQuery({ queryKey: ["ideas-similar", constituency, probe], queryFn: () => fetchSimilar(constituency, probe), enabled: probe.length > 0, staleTime: 60_000 });
  const similar = similarQ.data ?? [];

  const post = useMutation({
    mutationFn: () => {
      const cost = costLabel(f.cost, lang);
      const body = ideaBody(f, { problem: t.idFProblem, solution: t.idFSolution, benefit: t.idFBenefit, area: t.idFArea, cost: t.idCostBody }, cost);
      return postIdea(constituency, f, body, key.current);
    },
    onSuccess: (r) => { setRemoved(r.pii_removed.length > 0); setDone(true); },
    onError: (e) => toast("error", e instanceof ApiError && e.status === 401 ? t.idSupportNeedsSignIn : e instanceof ApiError && e.status === 429 ? t.idRateLimited : t.idSubmitFail),
  });

  if (!signedIn) {
    return <><h1 className="jk-h1 mb-3">{t.idNewTitle}</h1><Card tone="info"><p className="mb-3">{t.idSupportNeedsSignIn}</p><Link href={`/login?need=1&next=${encodeURIComponent("/ideas/new")}`} className={buttonClass()}>{t.signIn}</Link></Card></>;
  }

  if (done) {
    return (
      <div className="mx-auto max-w-md space-y-3 text-center">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img loading="lazy" decoding="async" src="/illustrations/spot-idea.svg" alt="" className="mx-auto w-44" />
        <h1 role="status" className="jk-h1">{t.idDoneTitle}</h1>
        <p>{t.idDoneBody}</p>
        <p className="rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">{t.idDonePending}</p>
        {removed && <p role="status" className="text-sm text-muted">{t.idPiiRemoved}</p>}
        <div className="flex flex-col gap-2 sm:flex-row sm:justify-center">
          <Link href="/ideas" className={buttonClass()}>{t.idBack}</Link>
          <Button variant="secondary" onClick={() => { setF(EMPTY); setDone(false); key.current = newId(); }}>{t.idAnother}</Button>
        </div>
      </div>
    );
  }

  function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs = validateIdea(f, t);
    setErrors(errs);
    if (Object.keys(errs).length) { document.querySelector<HTMLElement>("[aria-invalid=true]")?.focus(); return; }
    post.mutate();
  }

  const field = (k: "title" | "category") => errors[k];
  return (
    <div className="space-y-4">
      <div>
        <Link href="/ideas" className="inline-flex min-h-11 items-center gap-2 font-semibold text-civic hover:underline"><span aria-hidden>←</span>{t.idBack}</Link>
        <h1 className="jk-h1">{t.idNewTitle}</h1>
        <p className="text-muted">{t.idNewLead}</p>
      </div>
      {/* Wide screens: form left, similar ideas and tips right. Phones: similar ideas first, tips last. */}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_18rem] lg:grid-rows-[auto_1fr]">
        <div aria-live="polite" className={similar.length ? "lg:col-start-2 lg:row-start-1" : "hidden"}>
          {similar.length > 0 && (
            <section className="jk-card space-y-3 border-2 border-amber p-4">
              <h2 className="text-base font-bold">{t.idSimilarTitle}</h2>
              <p className="text-sm">{t.idSimilarBody}</p>
              <ul className="space-y-2">
                {similar.map((i) => (
                  <li key={i.ref} className="jk-sand space-y-1 rounded-xl p-3">
                    <p className="break-words font-semibold">{i.title}</p>
                    <p className="text-sm text-muted">{fillNum(t.idSupportCount, { n: i.support_count }, lang)}</p>
                    <Link href={`/ideas/${encodeURIComponent(i.ref)}`} aria-label={`${t.irSimilarSee}: ${i.title}`} className={cx(pill, "w-full border-2 border-civic bg-white text-civic")}>{t.irSimilarSee}</Link>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </div>

        <form onSubmit={submit} noValidate className="jk-card space-y-5 p-4 sm:p-6 lg:col-start-1 lg:row-span-2 lg:row-start-1">
          <Input label={t.idFTitle} maxLength={120} value={f.title} error={field("title")} onChange={(e) => set("title", e.target.value)} />
          <CategoryChips legend={t.idFCategory} value={f.category} error={field("category")} prefix={t.uiError} onChange={(v) => set("category", v)} labels={t.cats} />
          <Textarea label={t.idFProblem} rows={4} maxLength={700} value={f.problem} error={errors.problem} onChange={(e) => set("problem", e.target.value)} />
          <Textarea label={t.idFSolution} rows={4} maxLength={700} value={f.solution} error={errors.solution} onChange={(e) => set("solution", e.target.value)} />
          <ClarityHelper title={f.title} text={`${f.problem} ${f.solution}`} />
          <Textarea label={t.idFBenefit} optional rows={3} maxLength={300} value={f.benefit} onChange={(e) => set("benefit", e.target.value)} />
          <div className="grid items-start gap-4 sm:grid-cols-2">
            <Input label={t.idFArea} optional maxLength={120} value={f.area} onChange={(e) => set("area", e.target.value)} />
            <Select label={t.idFCost} optional hint={t.idFCostHint} value={f.cost} onChange={(e) => set("cost", e.target.value)}
              options={[{ value: "", label: t.idCostNone }, { value: "s", label: costLabel("s", lang) }, { value: "m", label: costLabel("m", lang) }, { value: "l", label: costLabel("l", lang) }]} />
          </div>
          <PlannedPanel as="h2" title={t.idAttachTitle} body={t.idAttachBody} />
          <div className="jk-mint rounded-xl px-3 py-1">
            <Checkbox label={t.idFAck} checked={f.ack} error={errors.ack} onChange={(e) => set("ack", e.target.checked)} />
          </div>
          <PublicNotice kind="idea" />
          <div className="flex justify-end">
            <button type="submit" disabled={post.isPending} aria-busy={post.isPending || undefined} className={cx(pill, "min-h-12 w-full bg-civic text-lg text-white hover:bg-civic-dark sm:w-auto sm:px-8")}>
              {post.isPending ? t.idPublishing : t.idPublish}
            </button>
          </div>
        </form>

        <aside className="jk-card space-y-2 p-4 lg:col-start-2 lg:row-start-2">
          <h2 className="text-base font-bold">{t.irTipsTitle}</h2>
          <ul className="list-disc space-y-1 ps-5 text-sm">
            <li>{t.irTip1}</li><li>{t.irTip2}</li><li>{t.irTip3}</li>
          </ul>
        </aside>
      </div>
    </div>
  );
}

/** Category as tap-friendly chips: real radio buttons, so arrow keys and screen readers work as usual. */
function CategoryChips({ legend, value, error, prefix, onChange, labels }: { legend: string; value: string; error?: string; prefix: string; onChange: (v: string) => void; labels: Record<(typeof CATEGORIES)[number], string> }) {
  const id = useId();
  const errorId = error ? `${id}-error` : undefined;
  return (
    <fieldset role="radiogroup" aria-labelledby={`${id}-legend`} aria-describedby={errorId} aria-invalid={error ? true : undefined} tabIndex={error ? -1 : undefined} className="min-w-0 rounded-xl border-0 p-0 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
      <legend id={`${id}-legend`} className="mb-2 p-0 font-medium">{legend}</legend>
      <div className="flex flex-wrap gap-2 pe-12">
        {CATEGORIES.map((c) => (
          <label key={c} className={cx("relative inline-flex min-h-11 cursor-pointer items-center rounded-full px-4 text-sm font-semibold has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2 has-[:focus-visible]:outline-civic", value === c ? "jk-seg-on bg-civic text-white" : "jk-sand")}>
            <input type="radio" name={id} value={c} required checked={value === c} onChange={() => onChange(c)} className="absolute inset-0 size-full cursor-pointer opacity-0" />
            {labels[c]}
          </label>
        ))}
      </div>
      {error && <FieldError id={errorId} prefix={prefix}>{error}</FieldError>}
    </fieldset>
  );
}
