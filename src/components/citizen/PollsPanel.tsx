"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState } from "react";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Button, { buttonClass } from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import { cx } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import Segmented from "@/components/ui/Segmented";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fillNum, fmtDay } from "@/lib/format";
import { withDigits } from "@/lib/numerals";
import { fetchPoll, fetchPolls, percent, voteProblem, votePoll, whyHidden, type PollDetail, type PollRow, type VoteProblem } from "@/lib/polls-api";

/** Polls for citizens (F5.11, F7.6) on the shipped B5.5 contract. One vote per verified account; results only when the server allows them. */
export default function PollsPanel({ signedIn, loginHref, constituency }: { signedIn: boolean; loginHref: string; constituency: string }) {
  return <QueryProvider><Inner signedIn={signedIn} loginHref={loginHref} constituency={constituency} /></QueryProvider>;
}

function Inner({ signedIn, loginHref, constituency }: { signedIn: boolean; loginHref: string; constituency: string }) {
  const t = useT();
  const lang = useLang();
  const [filter, setFilter] = useState("all");
  const q = useQuery({ queryKey: ["polls", constituency], queryFn: () => fetchPolls(constituency) });
  const rows = q.data?.kind === "ok" ? q.data.data : [];
  const openCount = rows.filter((p) => p.status === "open").length;
  const shown = filter === "all" ? rows : rows.filter((p) => p.status === filter);
  const count = (name: string, n: number) => `${name} (${withDigits(String(n), lang)})`;
  return (
    <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.pvLoadError}>
      {q.data?.kind === "planned" ? <PlannedPanel title={t.plPlannedTitle} body={t.plPlannedBody} /> : q.data && rows.length === 0 ? <EmptyState title={t.pvEmptyTitle} body={t.pvEmptyBody} /> : q.data && (
        <div className="space-y-4">
          {openCount > 0 && openCount < rows.length && (
            <Segmented fit legendHidden legend={t.b4Filter} value={filter} onChange={setFilter}
              options={[{ value: "all", label: count(t.b4All, rows.length) }, { value: "open", label: count(t.pvOpen, openCount) }, { value: "closed", label: count(t.pvClosed, rows.length - openCount) }]} />
          )}
          {/* Open polls sit two to a row; a finished one takes the full width. */}
          <ul className="grid items-start gap-4 sm:grid-cols-2">{shown.map((p) => <li key={p.ref} className={p.status === "open" ? "" : "sm:col-span-2"}><PollCard row={p} signedIn={signedIn} loginHref={loginHref} /></li>)}</ul>
        </div>
      )}
    </AsyncBlock>
  );
}

function PollCard({ row, signedIn, loginHref }: { row: PollRow; signedIn: boolean; loginHref: string }) {
  const t = useT();
  const lang = useLang();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["poll", row.ref], queryFn: () => fetchPoll(row.ref) });
  const [pick, setPick] = useState("");
  const [err, setErr] = useState<VoteProblem | null>(null);
  const key = useRef(crypto.randomUUID());   // one key per attempt, so a retry cannot count twice
  const vote = useMutation({
    mutationFn: () => votePoll(row.ref, pick, key.current),
    onSuccess: () => { setErr(null); void qc.invalidateQueries({ queryKey: ["poll", row.ref] }); },
    onError: (e) => { key.current = crypto.randomUUID(); const p = voteProblem(e); setErr(p); if (p === "again" || p === "closed") void qc.invalidateQueries({ queryKey: ["poll", row.ref] }); },
  });
  const open = row.status === "open";
  const voted = !!q.data?.results.my_option_id;
  const votable = open && signedIn && !!q.data && !voted && !q.data.results.results_shown;
  return (
    <section className={cx("jk-card space-y-3 rounded-2xl p-4", votable && "border-2 border-civic")}>
      <div className="flex flex-wrap items-center gap-2">
        <Chip tint={open ? "jk-chip-done" : "jk-chip-off"} icon={open ? "clock" : "lock"}>{open ? t.pvOpen : t.pvClosed}</Chip>
        {voted && <Chip tint="jk-chip-progress" icon="check">{t.b4PlYouVoted}</Chip>}
        {row.is_sample && <CapabilityLabel status="sample" />}
        {row.closes_at && open && <span className="text-sm text-muted">{fillNum(t.pvCloses, { date: fmtDay(row.closes_at, lang) }, lang)}</span>}
      </div>
      <h3 className="jk-h3 break-words">{row.question}</h3>
      <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()} errorText={t.pvLoadError}>
        {q.data && <Body d={q.data} open={open} signedIn={signedIn} loginHref={loginHref} pick={pick} setPick={setPick} vote={() => vote.mutate()} voting={vote.isPending} />}
      </AsyncBlock>
      {err && <p role="alert" className="text-sm text-danger">{err === "auth" ? t.pvErrAuth : err === "again" ? t.pvErrAgain : err === "closed" ? t.pvErrClosed : t.pvErrFail}</p>}
    </section>
  );
}

function Body({ d, open, signedIn, loginHref, pick, setPick, vote, voting }: { d: PollDetail; open: boolean; signedIn: boolean; loginHref: string; pick: string; setPick: (v: string) => void; vote: () => void; voting: boolean }) {
  const t = useT();
  const lang = useLang();
  const r = d.results;
  const mine = d.options.find((o) => o.id === r.my_option_id);
  if (r.results_shown && r.options) {
    const total = r.options.reduce((n, o) => n + o.votes, 0);
    const most = Math.max(0, ...r.options.map((o) => o.votes));
    return (
      <div className="space-y-2">
        <ul className={cx("grid gap-3", !open && "sm:grid-cols-3")} aria-label={t.pvResults}>
          {r.options.map((o) => {
            const pc = percent(o.votes, total);
            const top = o.votes === most && most > 0;
            return (
              <li key={o.id}>
                <p className="flex flex-wrap justify-between gap-x-2">
                  <span className="break-words font-semibold">{o.label}{mine?.id === o.id && <span className="ms-2 text-sm font-medium text-civic">{t.pvYours}</span>}</span>
                  <span className="text-sm">{fillNum(t.pvShare, { votes: o.votes, pc }, lang)}</span>
                </p>
                <div aria-hidden className="jk-track mt-1 h-2.5 overflow-hidden rounded-full"><div className={cx("h-full", top ? "bg-civic" : "bg-teal")} style={{ width: `${pc}%` }} /></div>
                {!open && top && <p className="mt-1 text-sm font-semibold text-civic">{t.b4PlTop}</p>}
              </li>
            );
          })}
        </ul>
        <p className="text-sm text-muted">{fillNum(t.pvTotal, { n: total }, lang)}</p>
      </div>
    );
  }
  if (mine) return <p role="status">{t.pvVoted} <strong>{mine.label}</strong>{" "}{open ? (whyHidden(r, d.results_visibility) === "few_votes" ? t.svFewVotes : t.pvResultsLater) : t.svFewVotes}</p>;
  if (!open) return <p role="status">{t.pvClosedNoVote}{" "}{whyHidden(r, d.results_visibility) === "few_votes" ? t.svFewVotes : ""}</p>;
  if (!signedIn) return <div className="space-y-2"><p>{t.pvSignIn}</p><Link href={loginHref} className={`${buttonClass()} !rounded-full`}>{t.signIn}</Link></div>;
  return (
    <form onSubmit={(e) => { e.preventDefault(); if (pick) vote(); }} className="space-y-3">
      <fieldset className="space-y-2">
        <legend className="sr-only">{t.pvPick}</legend>
        {d.options.map((o) => (
          <label key={o.id} className={cx("flex min-h-12 cursor-pointer items-center gap-3 rounded-xl border-2 px-3 py-2 font-semibold", pick === o.id ? "jk-mint border-civic" : "border-line")}>
            <input type="radio" name={`poll-${d.ref}`} value={o.id} checked={pick === o.id} onChange={() => setPick(o.id)} className="size-5 shrink-0 accent-civic" />
            <span className="min-w-0 break-words">{o.label}</span>
          </label>
        ))}
      </fieldset>
      <p className="text-sm text-muted">{t.b4PlOnce}</p>
      <Button type="submit" className="w-full !rounded-full" disabled={!pick} loading={voting}>{t.pvVote}</Button>
    </form>
  );
}
