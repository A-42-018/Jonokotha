"use client";
import { useMutation, useQuery } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Button, { buttonClass } from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import { cx } from "@/components/ui/cx";
import { HelpIcon } from "@/components/help/HelpParts";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDay } from "@/lib/format";
import { addRank, barWidth, fetchRound, fetchRoundResults, fetchRounds, MAX_RANKED, moveRank, removeRank, submitRanking, type Round, type RoundFull } from "@/lib/priorities-api";
import { writeProblem } from "@/lib/r11";

/** Community priority ranking for citizens (F7.8, B7.8). Always labelled non-binding. One ranking per verified local account, replaceable until the round closes. */
export default function PrioritiesPanel(props: { constituency: string; signedIn: boolean; loginHref: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency, signedIn, loginHref }: { constituency: string; signedIn: boolean; loginHref: string }) {
  const t = useT();
  const q = useQuery({ queryKey: ["rounds", constituency], queryFn: () => fetchRounds(constituency), retry: false });
  return (
    <div className="space-y-3">
      <p className="jk-amber-soft jk-solid flex items-start gap-2.5 rounded-2xl px-4 py-3 text-sm" role="note"><HelpIcon name="alert" className="mt-0.5 size-5" /><span>{t.prxNonBinding}</span></p>
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
        {q.data?.kind === "planned" ? <PlannedPanel title={t.prxPlannedTitle} body={t.r1PlannedBody} /> : q.data && q.data.data.length === 0 ? <EmptyState title={t.prxEmpty} body={t.prxEmptyBody} /> : q.data && (
          <ul className="space-y-6">{q.data.data.map((r) => <li key={r.ref}><RoundCard row={r} signedIn={signedIn} loginHref={loginHref} /></li>)}</ul>
        )}
      </AsyncBlock>
    </div>
  );
}

function RoundCard({ row, signedIn, loginHref }: { row: Round; signedIn: boolean; loginHref: string }) {
  const t = useT();
  const lang = useLang();
  const open = row.status === "open";
  const d = useQuery({ queryKey: ["round", row.ref], queryFn: () => fetchRound(row.ref) });
  return (
    <section className="space-y-3">
      <div className="space-y-2">
        <div className="flex flex-wrap items-center gap-2">
          <Chip tint={open ? "jk-chip-done" : "jk-chip-off"} icon={open ? "clock" : "lock"}>{open ? t.prxOpen : t.prxClosed}</Chip>
          <Chip tint="jk-chip-new" icon="alert">{t.prxLabel}</Chip>
          {row.is_sample && <CapabilityLabel status="sample" />}
          {row.closes_at && open && <span className="text-sm text-muted">{fillNum(t.r1Closes, { date: fmtDay(row.closes_at, lang) }, lang)}</span>}
        </div>
        <h2 className="jk-h2 break-words">{row.title}</h2>
        {row.description && <p className="break-words text-muted">{row.description}</p>}
      </div>
      <AsyncBlock pending={d.isPending} error={d.error} onRetry={() => void d.refetch()}>
        {d.data && (open ? (signedIn ? <Ranker round={d.data} /> : <div className="jk-card space-y-2 rounded-2xl p-4"><p>{t.prxSignIn}</p><Link href={loginHref} className={`${buttonClass()} !rounded-full`}>{t.signIn}</Link></div>) : <Results refId={row.ref} />)}
      </AsyncBlock>
    </section>
  );
}

function Ranker({ round }: { round: RoundFull }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [rank, setRank] = useState<string[]>([]);
  const [msg, setMsg] = useState("");
  const [sent, setSent] = useState(false);
  const key = useRef(crypto.randomUUID());
  const label = (id: string) => round.items.find((i) => i.id === id)?.label ?? id;
  const send = useMutation({
    mutationFn: () => submitRanking(round.ref, rank),
    onSuccess: () => { setSent(true); setMsg(""); toast("success", t.prxSent); },
    onError: (e) => {
      key.current = crypto.randomUUID();
      const p = writeProblem(e);
      setMsg(p === "closed" ? t.prxClosedNow : p === "auth" ? t.r1AuthMsg : e instanceof ApiError && e.status === 403 ? t.prxFollowArea : t.prxFail);
    },
  });
  // Your list comes first on phones; on wide screens it sits beside the needs.
  return (
    <div className="flex flex-col gap-4 lg:grid lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
      <div className="jk-card space-y-3 rounded-2xl border-2 border-civic p-4 lg:order-2">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h3 className="jk-h3">{t.prxPick}</h3>
          <Chip tint="jk-chip-done">{fillNum(t.b4Count, { n: rank.length, max: MAX_RANKED }, lang)}</Chip>
        </div>
        <p className="text-sm text-muted">{t.prxPickHint}</p>
        {rank.length === 0 ? <p className="text-muted">{t.prxNone}</p> : (
          <ol className="space-y-2">
            {rank.map((id, i) => (
              <li key={id} className="jk-sand flex flex-wrap items-center gap-1 rounded-xl py-1 ps-3 pe-1">
                <span className="min-w-0 flex-1 basis-32 break-words font-semibold">{fillNum(t.prxRank, { n: i + 1 }, lang)}: {label(id)}</span>
                <Button variant="ghost" className="!min-w-11 !px-2" aria-label={`${t.prxUp}: ${label(id)}`} disabled={i === 0} onClick={() => setRank(moveRank(rank, id, -1))}><span aria-hidden>↑</span></Button>
                <Button variant="ghost" className="!min-w-11 !px-2" aria-label={`${t.prxDown}: ${label(id)}`} disabled={i === rank.length - 1} onClick={() => setRank(moveRank(rank, id, 1))}><span aria-hidden>↓</span></Button>
                <Button variant="ghost" className="!min-w-11 !px-2" aria-label={`${t.prxRemove}: ${label(id)}`} onClick={() => setRank(removeRank(rank, id))}><HelpIcon name="cross" className="size-5" /></Button>
              </li>
            ))}
          </ol>
        )}
        {rank.length >= MAX_RANKED ? <p className="text-sm text-muted">{t.prxFull}</p> : rank.length > 0 && <p className="rounded-xl border-2 border-dashed border-line px-3 py-2 text-sm text-muted">{fillNum(t.b4PrMore, { n: MAX_RANKED - rank.length }, lang)}</p>}
        {msg && <p role="alert" className="text-sm text-danger">{msg}</p>}
        {sent && <p role="status" className="text-sm">{t.prxSent}</p>}
        <Button className="w-full !rounded-full" loading={send.isPending} onClick={() => { if (rank.length === 0) { setMsg(t.prxNeedOne); return; } setMsg(""); send.mutate(); }}>{sent ? t.prxSendAgain : t.prxSend}</Button>
      </div>
      <div className="jk-card space-y-3 rounded-2xl p-4 lg:order-1">
        <h3 className="jk-h3">{t.prxAvailable}</h3>
        <ul className="grid gap-2 sm:grid-cols-2">
          {round.items.map((i) => {
            const added = rank.includes(i.id);
            return (
              <li key={i.id} className={cx("flex min-h-14 items-center gap-2 rounded-xl border-2 py-1.5 ps-3 pe-1.5", added ? "jk-mint border-civic" : "border-line")}>
                <span className="min-w-0 flex-1 break-words font-semibold">{i.label}</span>
                {added ? <span className="flex items-center gap-1 pe-1 text-sm font-semibold text-civic"><HelpIcon name="check" className="size-4" />{t.prxAdded}</span> : <Button variant="secondary" className="!rounded-full" aria-label={`${t.prxAdd}: ${i.label}`} disabled={rank.length >= MAX_RANKED} onClick={() => setRank(addRank(rank, i.id))}>{t.prxAdd}</Button>}
              </li>
            );
          })}
        </ul>
      </div>
    </div>
  );
}

function Results({ refId }: { refId: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["round-results", refId], queryFn: () => fetchRoundResults(refId), retry: false });
  const r = q.data;
  return (
    <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {r && (r.results_shown && r.items ? (
        <div className="jk-card space-y-3 rounded-2xl p-4" aria-label={t.prxResults}>
          <p className="text-sm">{fillNum(t.prxParticipants, { n: r.participants ?? 0 }, lang)}</p>
          <ol className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
            {r.items.map((x, i) => (
              <li key={x.id}>
                <p className="flex flex-wrap justify-between gap-2"><span>{fillNum(t.prxRank, { n: i + 1 }, lang)}: {x.label}</span><span className="text-sm">{fillNum(t.prxPoints, { n: x.points }, lang)} · {fillNum(t.prxFirst, { n: x.first_choice }, lang)}</span></p>
                <div aria-hidden className="jk-track mt-1 h-2.5 overflow-hidden rounded-full"><div className="h-full bg-teal" style={{ width: `${barWidth(x.points, r.items![0]?.points ?? 0)}%` }} /></div>
              </li>
            ))}
          </ol>
          <p className="text-sm text-muted">{t.prxHow}</p>
        </div>
      ) : <p className="jk-card rounded-2xl p-4 text-muted">{t.prxHidden}</p>)}
    </AsyncBlock>
  );
}
