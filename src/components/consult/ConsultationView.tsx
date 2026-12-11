"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Button, { buttonClass } from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Card from "@/components/ui/Card";
import Chip from "@/components/ui/Chip";
import { cx } from "@/components/ui/cx";
import { HelpIcon, type HelpIconName } from "@/components/help/HelpParts";
import EmptyState from "@/components/ui/EmptyState";
import ReadAloud from "@/components/ui/ReadAloud";
import Textarea from "@/components/ui/Textarea";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { useToast } from "@/components/ui/Toast";
import { addStatement, answered, fetchConsultation, isNotFound, nextStatement, voteStatement, type ConsultationFull, type VoteKind } from "@/lib/consult-api";
import { fillNum, fmtDay } from "@/lib/format";
import { writeProblem } from "@/lib/r11";
import { ApiError } from "@/lib/api-client";
import { CONSULT_LOOK } from "./ConsultationsList";

const KINDS: VoteKind[] = ["agree", "disagree", "pass"];
const LOOK: Record<VoteKind, { tint: string; icon: HelpIconName }> = { agree: { tint: "jk-chip-done", icon: "check" }, disagree: { tint: "jk-rose text-danger", icon: "cross" }, pass: { tint: "jk-chip-off", icon: "circle" } };

/** One consultation: one statement at a time, three answers, an optional statement of your own (F7.1, masterplan 7.14). No replies, no counts before the report. */
export default function ConsultationView(props: { refId: string; signedIn: boolean; loginHref: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ refId, signedIn, loginHref }: { refId: string; signedIn: boolean; loginHref: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["consultation", refId], queryFn: () => fetchConsultation(refId), retry: (n, e) => !isNotFound(e) && n < 2 });
  const back = <Link href="/consultations" className="inline-flex min-h-11 items-center text-civic underline">← {t.csAllList}</Link>;
  if (q.error && isNotFound(q.error)) return <div className="space-y-3">{back}<EmptyState title={t.csNotFound} body={t.csNotFoundBody} /></div>;
  return (
    <div className="space-y-4">
      {back}
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data && (
          <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_19rem] lg:items-start">
            <div className="min-w-0 space-y-4">
              <header className="space-y-2">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tint={CONSULT_LOOK[q.data.status].tint} icon={CONSULT_LOOK[q.data.status].icon}>{q.data.status === "open" ? t.csTabOpen : q.data.status === "reported" ? t.csTabReported : t.csTabClosed}</Chip>
                  {q.data.is_sample && <CapabilityLabel status="sample" />}
                  {q.data.closes_at && <span className="text-sm text-muted">{fillNum(q.data.status === "open" ? t.r1Closes : t.r1Closed, { date: fmtDay(q.data.closes_at, lang) }, lang)}</span>}
                </div>
                <h1 className="jk-h1 break-words">{q.data.question}</h1>
                {q.data.description && <p className="break-words">{q.data.description}</p>}
                <p className="text-sm text-muted">{t.csScope}</p>
              </header>
              <Body c={q.data} refId={refId} signedIn={signedIn} loginHref={loginHref} />
            </div>
            <aside className="space-y-4">
              <section aria-labelledby="cs-how" className="jk-card space-y-2 rounded-2xl p-4">
                <h2 id="cs-how" className="jk-h3">{t.b4CsHowTitle}</h2>
                <ul className="list-disc space-y-1 ps-5 text-sm">
                  <li>{t.b4CsHowOne}</li>
                  <li>{t.csChangeNote}</li>
                  <li>{t.csNoCounts}</li>
                  <li>{t.b4CsNoTalk}</li>
                </ul>
              </section>
              <section aria-labelledby="cs-part" className="jk-sand rounded-2xl p-4">
                <h2 id="cs-part" className="text-sm">{t.b4CsTakingPart}</h2>
                <p className="text-lg font-bold">{q.data.participant_count === null ? t.csPeopleFew : fillNum(t.csPeople, { n: q.data.participant_count }, lang)}</p>
                {q.data.statement_count !== null && <p className="text-sm text-muted">{fillNum(t.csStatements, { n: q.data.statement_count }, lang)}</p>}
              </section>
            </aside>
          </div>
        )}
      </AsyncBlock>
    </div>
  );
}

function Body({ c, refId, signedIn, loginHref }: { c: ConsultationFull; refId: string; signedIn: boolean; loginHref: string }) {
  const t = useT();
  if (c.status === "reported") return <Card tone="info"><p>{t.csReportedNote}</p><Link href={`/consultations/${encodeURIComponent(refId)}/report`} className={`${buttonClass()} mt-3`}>{t.csSeeReport}</Link></Card>;
  if (c.status === "closed") return <Card tone="info"><p>{t.csClosedNote}</p></Card>;
  if (!signedIn) return <Card><p>{t.r1SignInTo}</p><Link href={loginHref} className={`${buttonClass()} mt-3`}>{t.r1SignIn}</Link></Card>;
  return <Open c={c} refId={refId} />;
}

function Open({ c, refId }: { c: ConsultationFull; refId: string }) {
  const t = useT();
  const lang = useLang();
  const qc = useQueryClient();
  const toast = useToast();
  const [changing, setChanging] = useState(false);
  const next = nextStatement(c);
  const done = answered(c);
  const vote = useMutation({
    mutationFn: (v: { id: string; vote: VoteKind }) => voteStatement(refId, v.id, v.vote),
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["consultation", refId] }),
    onError: (e) => { const p = writeProblem(e); toast("error", p === "closed" ? t.r1ClosedMsg : p === "auth" ? t.r1AuthMsg : t.r1FailMsg); void qc.invalidateQueries({ queryKey: ["consultation", refId] }); },
  });
  if (c.statements.length === 0) return <><EmptyState title={t.csNoStatements} /><AddStatement refId={refId} /></>;
  return (
    <div className="space-y-4">
      {next && !changing ? (
        <section className="jk-card space-y-3 rounded-2xl border-2 border-civic p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="font-semibold" aria-live="polite">{fillNum(t.csStatementOf, { i: done + 1, n: c.statements.length }, lang)}</p>
            <Chip tint="jk-chip-off" icon="lock">{t.b4VoteSecret}</Chip>
          </div>
          <div aria-hidden className="jk-track h-2 overflow-hidden rounded-full"><div className="h-full bg-civic" style={{ width: `${Math.round(((done + 1) / c.statements.length) * 100)}%` }} /></div>
          <p className="break-words text-xl font-semibold" data-testid="statement">{next.statement.text}</p>
          <ReadAloud text={next.statement.text} what={t.raWhatStatement} />
          <VoteButtons current={null} busy={vote.isPending} onVote={(v) => vote.mutate({ id: next.statement.id, vote: v })} />
        </section>
      ) : !next && !changing ? (
        <Card tone="info"><h2 className="jk-h2">{t.csDoneTitle}</h2><p>{t.csDoneBody}</p></Card>
      ) : null}
      {done > 0 && (
        <section className="space-y-2">
          <Button variant="secondary" aria-expanded={changing} onClick={() => setChanging((x) => !x)}>{changing ? t.csChangeHide : t.csChange}</Button>
          {changing && (
            <>
              <p className="text-sm text-muted">{t.csChangeNote}</p>
              <ul className="space-y-3">
                {c.statements.filter((s) => s.my_vote).map((s) => (
                  <li key={s.id} className="jk-card rounded-2xl p-3">
                    <p className="break-words">{s.text}</p>
                    <p className="mb-2 text-sm text-muted">{t.csYouSaid} <strong>{t[`csVoted_${s.my_vote}` as "csVoted_agree"]}</strong></p>
                    <VoteButtons current={s.my_vote} busy={vote.isPending} onVote={(v) => vote.mutate({ id: s.id, vote: v })} />
                  </li>
                ))}
              </ul>
            </>
          )}
        </section>
      )}
      <AddStatement refId={refId} />
    </div>
  );
}

function VoteButtons({ current, busy, onVote }: { current: VoteKind | null; busy: boolean; onVote: (v: VoteKind) => void }) {
  const t = useT();
  const label: Record<VoteKind, string> = { agree: t.csAgree, disagree: t.csDisagree, pass: t.csPass };
  return (
    <div role="group" aria-label={t.csYouSaid} className="grid gap-2 sm:grid-cols-3">
      {KINDS.map((k) => (
        <button key={k} type="button" aria-pressed={current === k} disabled={busy} onClick={() => onVote(k)}
          className={cx("jk-chip flex min-h-12 w-full items-center justify-center gap-2 rounded-full border-2 px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:opacity-60", LOOK[k].tint, current === k ? "jk-seg-on border-current ring-2 ring-current" : "border-current/40")}>
          <HelpIcon name={LOOK[k].icon} className="size-5" />
          {label[k]}
        </button>
      ))}
    </div>
  );
}

function AddStatement({ refId }: { refId: string }) {
  const t = useT();
  const toast = useToast();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  const key = useRef(crypto.randomUUID());
  const send = useMutation({
    mutationFn: () => addStatement(refId, text.trim(), key.current),
    onSuccess: () => { setText(""); setErr(""); key.current = crypto.randomUUID(); toast("success", t.csAddSent); },
    onError: (e) => {
      key.current = crypto.randomUUID();
      const p = writeProblem(e);
      setErr(p === "limit" ? t.csAddLimit : p === "duplicate" ? t.csAddDup : p === "closed" ? t.r1ClosedMsg : p === "auth" ? t.r1AuthMsg : t.r1FailMsg);
      if (e instanceof ApiError && e.fieldErrors._ === "statement_limit") setErr(t.csAddLimit);
    },
  });
  return (
    <Card as="section" title={t.csAddTitle} headingAs="h2">
      <form onSubmit={(e) => { e.preventDefault(); if (text.trim().length < 5) { setErr(t.csAddShort); return; } setErr(""); send.mutate(); }} className="space-y-3">
        <Textarea label={t.csAddLabel} hint={t.csAddHint} value={text} maxLength={140} rows={3} error={err || undefined} onChange={(e) => setText(e.target.value)} />
        <p className="text-sm text-muted">{t.csAddNote}</p>
        <Button type="submit" loading={send.isPending}>{t.csAddSend}</Button>
      </form>
    </Card>
  );
}
