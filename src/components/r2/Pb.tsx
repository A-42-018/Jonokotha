"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import { HelpIcon } from "@/components/help/HelpParts";
import Boundary from "@/components/office/ws/Boundary";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import Button, { buttonClass } from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { cx } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import Input from "@/components/ui/Input";
import Segmented from "@/components/ui/Segmented";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDay } from "@/lib/format";
import { withDigits } from "@/lib/numerals";
import { createPb, noteTooShort, num, fetchOfficePb, fetchOfficePbs, fetchPb, fetchPbList, money, pbAct, pbProblem, submitBallot, type OfficePb, type PbFull } from "@/lib/r2-api";
import { Gate, useR2Fail } from "./bits";

/** Participatory budgeting (F8.6). Always labelled advisory until the office records that it will follow the result; the pledge is the office's own statement. */
export function PbList({ constituency }: { constituency: string }) {
  return <QueryProvider><List constituency={constituency} /></QueryProvider>;
}

const STATUSES = ["open", "closed"] as const;

function StatusChip({ status }: { status: PbFull["status"] }) {
  const t = useT();
  return <Chip tint={status === "open" ? "jk-chip-done" : "jk-chip-off"} icon={status === "open" ? "clock" : "check"}>{t[`r2PbStatus_${status}`]}</Chip>;
}

function Advisory() {
  const t = useT();
  return (
    <p className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm">
      <HelpIcon name="alert" className="mt-0.5 size-5" />
      <span>{t.r2PbAdvisory}</span>
    </p>
  );
}

function List({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [filter, setFilter] = useState("all");
  const q = useQuery({ queryKey: ["pb-list", constituency], queryFn: () => fetchPbList(constituency), retry: false });
  return (
    <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      <Gate data={q.data}>
        {(rows) => {
          if (rows.length === 0) return <EmptyState title={t.r2PbEmpty} />;
          const present = STATUSES.filter((s) => rows.some((c) => c.status === s));
          const shown = filter === "all" ? rows : rows.filter((c) => c.status === filter);
          const count = (label: string, n: number) => `${label} (${withDigits(String(n), lang)})`;
          return (
            <div className="space-y-4">
              <Advisory />
              {present.length > 1 && (
                <Segmented fit legendHidden legend={t.b4Filter} value={filter} onChange={setFilter}
                  options={[{ value: "all", label: count(t.b4All, rows.length) }, ...present.map((s) => ({ value: s, label: count(t[`r2PbStatus_${s}`], rows.filter((c) => c.status === s).length) }))]} />
              )}
              <ul className="grid gap-4 sm:grid-cols-2">
                {shown.map((c) => (
                  <li key={c.ref}>
                    <article className="jk-card flex h-full flex-col gap-2 rounded-2xl p-4">
                      <div className="flex flex-wrap items-center justify-between gap-2">
                        <span className="flex flex-wrap items-center gap-2"><StatusChip status={c.status} />{c.is_sample && <CapabilityLabel status="sample" />}</span>
                        <span className="text-sm text-muted">{c.status === "open" ? fillNum(t.r2PbCloses, { date: fmtDay(c.closes_at, lang) }, lang) : fmtDay(c.closes_at, lang)}</span>
                      </div>
                      <h2 className="jk-h3 break-words">{c.title}</h2>
                      {c.description && <p className="line-clamp-3 break-words text-sm text-muted">{c.description}</p>}
                      <div className="jk-sand mt-auto rounded-xl p-3">
                        <p className="flex flex-wrap items-baseline justify-between gap-2"><span className="text-sm">{t.r2PbBudget}</span><strong className="text-xl">{money(c.budget_amount, c.currency, lang)}</strong></p>
                        {c.participants !== null && <p className="text-sm text-muted">{fillNum(t.r2PbParticipants, { n: c.participants }, lang)}</p>}
                      </div>
                      <Link href={`/budgeting/${encodeURIComponent(c.ref)}`} className={cx(buttonClass({ variant: c.status === "open" ? "primary" : "secondary" }), "w-full !rounded-full")}>{c.status === "open" ? t.b4PbVoteSee : t.b4PbSeeResult}</Link>
                    </article>
                  </li>
                ))}
              </ul>
              <p className="jk-mint rounded-2xl px-4 py-3 text-sm"><strong>{t.b4HowTitle}</strong> {t.b4PbHow}</p>
            </div>
          );
        }}
      </Gate>
    </AsyncBlock>
  );
}

export function PbDetail({ refId, signedIn }: { refId: string; signedIn: boolean }) {
  return <QueryProvider><Detail refId={refId} signedIn={signedIn} /></QueryProvider>;
}

function Detail({ refId, signedIn }: { refId: string; signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["pb", refId], queryFn: () => fetchPb(refId), retry: false });
  const [picked, setPicked] = useState<string[] | null>(null);
  const [problem, setProblem] = useState<"none" | "many" | null>(null);
  const vote = useMutation({
    mutationFn: (ids: string[]) => submitBallot(refId, ids),
    onSuccess: () => { toast("success", t.r2Done); void qc.invalidateQueries({ queryKey: ["pb", refId] }); },
    onError: (e) => toast("error", e instanceof ApiError && e.status === 403 ? t.r2PbFollow : t.r2Fail),
  });
  const back = <Link href="/budgeting" className="inline-flex min-h-11 items-center text-civic underline">← {t.b4PbBack}</Link>;
  return (
    <div className="space-y-4">
      {back}
      {q.data?.kind !== "ok" && <h1 className="jk-h1">{t.r2PbTitle}</h1>}
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        <Gate data={q.data}>{(c: PbFull) => {
          const open = c.status === "open";
          const sel = picked ?? c.my_ballot?.option_ids ?? [];
          const toggle = (id: string) => { setProblem(null); setPicked(sel.includes(id) ? sel.filter((x) => x !== id) : [...sel, id]); };
          const cost = c.options.filter((o) => sel.includes(o.id)).reduce((n, o) => n + o.cost, 0);
          const share = c.budget_amount > 0 ? Math.min(100, Math.round((cost / c.budget_amount) * 100)) : 0;
          // On phones the two columns dissolve, so the order is: title, running cost, choices, vote button, the office's pledge.
          return (
            <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
              <div className="contents lg:flex lg:flex-col lg:gap-4">
                <header className="order-1 space-y-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={c.status} />
                    {c.is_sample && <CapabilityLabel status="sample" />}
                    <span className="text-sm text-muted">{fillNum(t.r2PbCloses, { date: fmtDay(c.closes_at, lang) }, lang)}</span>
                  </div>
                  <h1 className="jk-h1 break-words">{c.title}</h1>
                  {c.description && <p className="break-words">{c.description}</p>}
                  <Advisory />
                </header>
                <fieldset className="order-3 space-y-3" disabled={!open || !signedIn}>
                  <legend className="jk-h3 mb-2">{open ? fillNum(t.r2PbChoose, { n: c.max_choices }, lang) : t.r2PbClosed}</legend>
                  {c.options.map((o) => {
                    const on = sel.includes(o.id);
                    const body = (
                      <>
                        <span className="min-w-0 flex-1">
                          <span className="block break-words font-semibold">{o.title}</span>
                          {o.description && <span className="block break-words text-sm text-muted">{o.description}</span>}
                          {o.approvals !== null && <span className="block text-sm text-muted">{fillNum(t.r2PbApprovals, { n: o.approvals }, lang)}</span>}
                          {o.funded !== null && <span className="mt-1 block"><Chip tint={o.funded ? "jk-chip-done" : "jk-chip-off"} icon={o.funded ? "check" : "circle"}>{o.funded ? t.r2PbFunded : t.r2PbNotFunded}</Chip></span>}
                        </span>
                        <span className="shrink-0 text-end">
                          <strong className="block">{money(o.cost, c.currency, lang)}</strong>
                          {open && on && <span className="block text-sm font-semibold text-civic">{t.b4PbChosen}</span>}
                        </span>
                      </>
                    );
                    const look = cx("flex items-start gap-3 rounded-2xl border-2 p-4", on ? "jk-mint border-civic" : "jk-card border-transparent");
                    return open ? (
                      <label key={o.id} className={cx(look, "min-h-16 cursor-pointer")}>
                        <input type="checkbox" className="mt-1 size-6 shrink-0 accent-civic" checked={on} onChange={() => toggle(o.id)} />
                        {body}
                      </label>
                    ) : <div key={o.id} className={look}>{body}</div>;
                  })}
                </fieldset>
              </div>

              <div className="contents lg:flex lg:flex-col lg:gap-4">
                {open ? (
                  <section aria-labelledby="pb-mine" className="jk-card order-2 space-y-2 rounded-2xl border-2 border-civic p-4">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <h2 id="pb-mine" className="jk-h3">{t.b4PbMine}</h2>
                      <Chip tint="jk-chip-done">{fillNum(t.b4Count, { n: sel.length, max: c.max_choices }, lang)}</Chip>
                    </div>
                    <p className="text-sm text-muted">{t.b4PbCostOf}</p>
                    <p className="text-2xl font-bold" aria-live="polite">{money(cost, c.currency, lang)}</p>
                    <div aria-hidden className="jk-track h-3 overflow-hidden rounded-full"><div className={cx("h-full", cost > c.budget_amount ? "bg-amber" : "bg-civic")} style={{ width: `${share}%` }} /></div>
                    <p className="text-sm">{fillNum(t.b4PbBudgetIs, { amount: money(c.budget_amount, c.currency, lang) }, lang)}</p>
                    <p className="text-sm text-muted">{cost > c.budget_amount ? t.b4PbOver : fillNum(t.b4PbLeft, { amount: money(c.budget_amount - cost, c.currency, lang) }, lang)}</p>
                  </section>
                ) : (
                  <section aria-labelledby="pb-result" className="jk-card order-2 space-y-2 rounded-2xl p-4 text-sm">
                    <h2 id="pb-result" className="jk-h3">{t.b4PbResult}</h2>
                    <p>{t.r2PbBudget}: <strong>{money(c.budget_amount, c.currency, lang)}</strong></p>
                    {c.result_valid === false ? <p role="status">{t.r2PbInvalid}</p> : c.participants !== null && <p>{fillNum(t.r2PbParticipants, { n: c.participants }, lang)}</p>}
                    <p role="status" className="font-semibold">{c.followed_result === true ? t.r2PbFollowed : c.followed_result === false ? fillNum(t.r2PbNotFollowed, { reason: c.deviation_reason ?? "" }, lang) : t.r2PbNoOutcome}</p>
                    <p className="text-muted">{t.r2PbRule}</p>
                  </section>
                )}
                {open && (
                  <div className="order-4 space-y-2">
                    {signedIn ? (
                      <>
                        {c.my_ballot && <p role="status" className="text-sm">{t.r2PbVoted}</p>}
                        {problem && <p role="alert" className="text-sm text-danger">{problem === "none" ? t.r2PbNone : fillNum(t.r2PbTooMany, { n: c.max_choices }, lang)}</p>}
                        <Button className="w-full !rounded-full" loading={vote.isPending} onClick={() => { if (sel.length < 1) return setProblem("none"); if (sel.length > c.max_choices) return setProblem("many"); vote.mutate(sel); }}>{c.my_ballot ? t.r2PbChange : t.r2PbVote}</Button>
                        <p className="text-center text-sm text-muted">{t.b4VotePrivate}</p>
                      </>
                    ) : <p><Link href={`/login?next=/budgeting/${encodeURIComponent(refId)}`} className="text-civic underline">{t.r2SignIn}</Link> · {t.r2PbFollow}</p>}
                  </div>
                )}
                <section aria-labelledby="pb-pledge" className="jk-amber-soft jk-solid order-5 space-y-2 rounded-2xl p-4">
                  <h2 id="pb-pledge" className="flex items-center gap-2 font-semibold"><HelpIcon name="shield" className="size-5" />{t.r2PbPledge}</h2>
                  <p className="break-words">{c.pledge}</p>
                  <p className="text-sm">{t.r2PbPledgeNote}</p>
                </section>
              </div>
            </div>
          );
        }}</Gate>
      </AsyncBlock>
    </div>
  );
}

// Office ----------------------------------------------------------------------------------------------------------------------------------------------
export function PbOffice({ constituency }: { constituency: string }) {
  return <QueryProvider><OfficeInner constituency={constituency} /></QueryProvider>;
}

function OfficeInner({ constituency }: { constituency: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["office-pb"], queryFn: fetchOfficePbs, retry: false });
  return (
    <Gate data={q.data}>
      {() => (
        <div className="space-y-4">
          <NewCycle constituency={constituency} />
          <Boundary q={q} isEmpty={(d) => d.kind === "ok" && d.data.length === 0} emptyTitle={t.r2PbEmpty}>
            {(d) => d.kind === "ok" ? <ul className="space-y-3">{d.data.map((c) => <li key={c.ref}><Row c={c} /></li>)}</ul> : null}
          </Boundary>
        </div>
      )}
    </Gate>
  );
}

const nextMonth = () => new Date(Date.now() + 30 * 864e5).toISOString().slice(0, 10);

function NewCycle({ constituency }: { constituency: string }) {
  const t = useT();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useR2Fail();
  const [f, setF] = useState({ src: "", title: "", desc: "", budget: "", pledge: "", max: "3", closes: nextMonth() });
  const [opts, setOpts] = useState([{ title: "", cost: "" }, { title: "", cost: "" }]);
  const [err, setErr] = useState<ReturnType<typeof pbProblem> | "src">(null);
  const [key, setKey] = useState(() => crypto.randomUUID());
  const set = (k: keyof typeof f) => (e: { target: { value: string } }) => { setF((s) => ({ ...s, [k]: e.target.value })); setErr(null); };
  const parsed = opts.map((o) => ({ title: o.title, cost: num(o.cost) }));
  const m = useMutation({
    mutationFn: () => createPb({ constituency, budget_source_ref: f.src.trim(), title: f.title.trim(), ...(f.desc.trim() ? { description: f.desc.trim() } : {}), budget_amount: num(f.budget), pledge: f.pledge.trim(), max_choices: num(f.max), closes_at: `${f.closes}T23:59:00+06:00`, options: parsed.filter((o) => o.title.trim()).map((o) => ({ title: o.title.trim(), cost: o.cost })) }, key),
    onSuccess: () => { toast("success", t.r2Done); setKey(crypto.randomUUID()); void qc.invalidateQueries({ queryKey: ["office-pb"] }); },
    onError: (e) => { setKey(crypto.randomUUID()); fail(e); },
  });
  const submit = () => {
    if (!f.src.trim()) { setErr("src"); return; }
    const p = pbProblem({ title: f.title, budget: num(f.budget), pledge: f.pledge, maxChoices: num(f.max), options: parsed });
    setErr(p);
    if (!p) m.mutate();
  };
  const e = (k: Exclude<typeof err, null | "src">) => (err === k ? t[`r2PbErr_${k}`] : undefined);
  return (
    <form noValidate onSubmit={(ev) => { ev.preventDefault(); submit(); }} className="space-y-3 rounded-2xl border border-line bg-white p-4">
      <h2 className="jk-h2">{t.r2PbNew}</h2>
      <Input label={t.r2PbSrc} value={f.src} onChange={set("src")} error={err === "src" ? t.r2PbSrc : undefined} />
      <Input label={t.r2PbName} value={f.title} onChange={set("title")} error={e("title")} />
      <Textarea label={t.r2PbDesc} optional rows={2} value={f.desc} onChange={set("desc")} />
      <div className="grid gap-3 sm:grid-cols-3">
        <Input label={t.r2PbAmount} inputMode="decimal" value={f.budget} onChange={set("budget")} error={e("budget")} />
        <Input label={t.r2PbMax} inputMode="numeric" value={f.max} onChange={set("max")} error={e("choices")} />
        <Input type="date" label={t.r2PbCloseAt} value={f.closes} onChange={set("closes")} />
      </div>
      <Textarea label={t.r2PbPledgeField} rows={3} maxLength={1000} value={f.pledge} onChange={set("pledge")} error={e("pledge")} />
      <fieldset className="space-y-2">
        <legend className="font-medium">{t.r2PbOptions}</legend>
        {opts.map((o, i) => (
          <div key={i} className="grid gap-2 sm:grid-cols-[1fr_10rem]">
            <Input label={`${t.r2PbOptTitle} ${i + 1}`} value={o.title} onChange={(ev) => setOpts((a) => a.map((x, j) => (j === i ? { ...x, title: ev.target.value } : x)))} />
            <Input label={t.r2PbOptCost} inputMode="decimal" value={o.cost} onChange={(ev) => setOpts((a) => a.map((x, j) => (j === i ? { ...x, cost: ev.target.value } : x)))} />
          </div>
        ))}
        {(err === "options" || err === "cost") && <p role="alert" className="text-sm text-danger">{e(err)}</p>}
        {opts.length < 30 && <Button variant="secondary" onClick={() => setOpts((a) => [...a, { title: "", cost: "" }])}>{t.r2PbAddOpt}</Button>}
      </fieldset>
      <Button type="submit" loading={m.isPending}>{t.r2PbCreate}</Button>
    </form>
  );
}

function Row({ c }: { c: OfficePb }) {
  const t = useT();
  const lang = useLang();
  const [open, setOpen] = useState(false);
  const label = (t as unknown as Record<string, string>)[`r2PbOfficeStatus_${c.status}`] ?? c.status;
  return (
    <div className="space-y-2 rounded-xl border border-line bg-white p-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge tone={c.status === "open" ? "success" : "neutral"}>{label}</Badge>
        <p className="min-w-0 flex-1 break-words font-medium">{c.title}</p>
        <span className="text-sm text-muted">{fmtDay(c.closes_at, lang)}</span>
      </div>
      <Button variant="ghost" aria-expanded={open} onClick={() => setOpen((x) => !x)}>{t.r2PbSee}</Button>
      {open && <Manage refId={c.ref} />}
    </div>
  );
}

function Manage({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const fail = useR2Fail();
  const v = useQuery({ queryKey: ["office-pb", refId], queryFn: () => fetchOfficePb(refId), retry: false });
  const [note, setNote] = useState("");
  const [reason, setReason] = useState("");
  const act = useMutation({
    mutationFn: (a: { action: Parameters<typeof pbAct>[1]; body?: Record<string, unknown> }) => pbAct(refId, a.action, a.body),
    onSuccess: () => { toast("success", t.r2Done); void qc.invalidateQueries({ queryKey: ["office-pb"] }); },
    onError: fail,
  });
  return (
    <AsyncBlock pending={v.isPending} error={v.error} onRetry={() => void v.refetch()}>
      <Gate data={v.data}>{(c) => (
    <div className="space-y-3">
      <p className="text-sm">{t.r2PbBudget}: {money(c.budget_amount, "BDT", lang)} · {fillNum(t.r2PbLive, { n: c.participants }, lang)}</p>
      <p className="break-words text-sm text-muted">{c.pledge}</p>
      {(c.status === "draft") && <ConfirmAction label={t.r2PbReqOpen} body={t.r2PbReqOpenBody} loading={act.isPending} onConfirm={() => act.mutateAsync({ action: "request-open" })} />}
      {c.status === "pending_approval" && (
        <div className="space-y-2">
          <Textarea label={t.r2Reason} optional rows={2} maxLength={500} value={note} error={noteTooShort(note) ? t.r2NoteShort : undefined} onChange={(e) => setNote(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <Button disabled={noteTooShort(note)} loading={act.isPending} onClick={() => act.mutate({ action: "decision", body: { decision: "approve", ...(note.trim() ? { note: note.trim() } : {}) } })}>{t.r2PbApprove}</Button>
            <Button variant="danger" disabled={note.trim().length < 5} loading={act.isPending} onClick={() => act.mutate({ action: "decision", body: { decision: "reject", note: note.trim() } })}>{t.r2PbRejectBtn}</Button>
          </div>
        </div>
      )}
      {c.status === "open" && <ConfirmAction label={t.r2PbCloseBtn} body={t.r2PbCloseBody} loading={act.isPending} onConfirm={() => act.mutateAsync({ action: "close" })} />}
      {c.status === "closed" && !c.outcome_recorded && c.followed_result === null && (
        <div className="space-y-2">
          <Textarea label={t.r2PbOutcomeReason} optional rows={2} maxLength={1000} value={reason} onChange={(e) => setReason(e.target.value)} />
          <div className="flex flex-wrap gap-2">
            <ConfirmAction label={t.r2PbFollowedYes} body={t.r2PbOutcomeBody} loading={act.isPending} onConfirm={() => act.mutateAsync({ action: "outcome", body: { followed: true } })} />
            <ConfirmAction label={t.r2PbFollowedNo} variant="danger" body={t.r2PbOutcomeBody} disabled={reason.trim().length < 10} loading={act.isPending} onConfirm={() => act.mutateAsync({ action: "outcome", body: { followed: false, reason: reason.trim() } })} />
          </div>
        </div>
      )}
      {(c.status === "draft" || c.status === "pending_approval" || c.status === "open") && (
        <div className="space-y-2">
          <Textarea label={t.r2Reason} rows={2} maxLength={500} value={reason} onChange={(e) => setReason(e.target.value)} />
          <ConfirmAction label={t.r2PbCancel} variant="danger" body={t.r2PbCancelBody} disabled={reason.trim().length < 5} loading={act.isPending} onConfirm={() => act.mutateAsync({ action: "cancel", body: { reason: reason.trim() } })} />
        </div>
      )}
    </div>
      )}</Gate>
    </AsyncBlock>
  );
}
