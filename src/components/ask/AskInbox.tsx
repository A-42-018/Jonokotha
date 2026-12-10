"use client";
import ReadAloud from "@/components/ui/ReadAloud";
import AnswerCheck from "./AnswerCheck";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Link from "next/link";
import { useRef, useState, useSyncExternalStore } from "react";
import QueryProvider from "@/components/QueryProvider";
import Button, { buttonClass } from "@/components/ui/Button";
import { cx, focusRing } from "@/components/ui/cx";
import EmptyState from "@/components/ui/EmptyState";
import LineChip, { type ChipLook } from "@/components/ui/LineChip";
import Textarea from "@/components/ui/Textarea";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fetchMyQuestions, fetchThread, postReply, type MyQuestion, type QuestionStatus } from "@/lib/ask-api";
import { fillNum, fmtDate, fmtDay } from "@/lib/format";
import { newId } from "@/lib/offline-queue";

const LOOK: Record<QuestionStatus, ChipLook> = { pending_review: "new", open: "progress", answered: "done", closed: "off", hidden: "off" };
type Filter = "all" | "answered" | "waiting";
const IN_FILTER: Record<Filter, (q: MyQuestion) => boolean> = {
  all: () => true,
  answered: (q) => q.status === "answered",
  waiting: (q) => q.status === "open" || q.status === "pending_review",
};

const WIDE = "(min-width: 64rem)";
/** True when there is room for the conversation beside the list. */
const useWide = () => useSyncExternalStore(
  (changed) => {
    const m = window.matchMedia?.(WIDE);
    m?.addEventListener("change", changed);
    return () => m?.removeEventListener("change", changed);
  },
  () => !!window.matchMedia?.(WIDE).matches,
  () => false,
);

export default function AskInbox() {
  return <QueryProvider><InboxInner /></QueryProvider>;
}

/** Private inbox: your questions from /me/questions. One conversation is open at a time: beside the list on wide screens, under its card on phones. */
function InboxInner() {
  const t = useT();
  const lang = useLang();
  const wide = useWide();
  const list = useQuery({ queryKey: ["my-questions"], queryFn: fetchMyQuestions });
  const [filter, setFilter] = useState<Filter>("all");
  // undefined: nothing chosen yet, so a wide screen opens the first one; null: closed by the user.
  const [picked, setPicked] = useState<string | null>();

  if (list.isPending) return <p role="status" className="text-muted">{t.exLoading}</p>;
  if (list.isError) {
    return (
      <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
        <p>{list.error instanceof ApiError && list.error.status === 401 ? t.askNeedsSignIn : t.askLoadError}</p>
        <Button variant="secondary" onClick={() => void list.refetch()}>{t.exRetry}</Button>
      </div>
    );
  }
  if (list.data.length === 0) return <EmptyState title={t.askInboxEmptyTitle} body={t.askInboxEmptyBody} action={<Link href="/ask" className={buttonClass()}>{t.askBackAsk}</Link>} />;

  const rows = list.data.filter(IN_FILTER[filter]);
  const openRef = picked === undefined ? (wide ? rows[0]?.ref : undefined) : picked;
  const open = rows.find((q) => q.ref === openRef);
  const filters: { v: Filter; label: string }[] = [{ v: "all", label: t.aqFilterAll }, { v: "answered", label: t.aqFilterAnswered }, { v: "waiting", label: t.aqFilterWaiting }];

  return (
    <div className="space-y-4">
      <div role="group" aria-label={t.aqFilters} className="flex flex-wrap gap-2">
        {filters.map((f) => (
          <button key={f.v} type="button" aria-pressed={filter === f.v} onClick={() => { setFilter(f.v); setPicked(undefined); }}
            className={cx("min-h-11 rounded-full px-4 font-semibold", focusRing, filter === f.v ? "jk-seg-on bg-civic text-white" : "jk-sand")}>
            {fillNum(f.label, { n: list.data.filter(IN_FILTER[f.v]).length }, lang)}
          </button>
        ))}
      </div>
      {rows.length === 0 && <p role="status" className="text-muted">{t.aqNoneInFilter}</p>}
      <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,20rem)_minmax(0,1fr)]">
        <ul className="space-y-3">
          {rows.map((q) => {
            const on = q.ref === open?.ref;
            return (
              <li key={q.ref} className="space-y-3">
                <article className={cx("jk-card relative space-y-2 border-2 p-4", on ? "border-civic" : "border-transparent")}>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Status s={q.status} />
                    <span className="text-sm text-muted">{fmtDay(q.created_at, lang)}</span>
                  </div>
                  <h2 className="break-words font-semibold">{q.title}</h2>
                  <p className="line-clamp-2 break-words text-sm text-muted">{q.body}</p>
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <Visibility q={q} />
                    {/* The ::after covers the card, so a click anywhere on it opens the conversation. */}
                    <button type="button" aria-expanded={on} onClick={() => setPicked(on ? null : q.ref)}
                      className={cx("min-h-11 rounded-full px-2 font-semibold text-civic after:absolute after:inset-0 after:rounded-2xl", focusRing)}>
                      {on ? t.askHideThread : t.askShowThread}
                    </button>
                  </div>
                </article>
                {!wide && on && <Conversation q={q} />}
              </li>
            );
          })}
        </ul>
        {wide && rows.length > 0 && (open
          ? <Conversation key={open.ref} q={open} />
          : <p className="jk-card p-6 text-center text-muted">{t.aqPickOne}</p>)}
      </div>
    </div>
  );
}

function Status({ s }: { s: QuestionStatus }) {
  const t = useT();
  return <LineChip look={LOOK[s]}>{t[`askStatus_${s}` as keyof typeof t] as string}</LineChip>;
}

function Visibility({ q }: { q: MyQuestion }) {
  const t = useT();
  const label = q.visibility === "private" ? t.askPrivateTag : q.status === "pending_review" ? t.askPublicTag : t.aqPublicTag;
  return <span className="jk-sand inline-flex items-center rounded-full px-3 py-1 text-sm">{label}</span>;
}

function Conversation({ q }: { q: MyQuestion }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const [text, setText] = useState("");
  const key = useRef(newId());
  const thread = useQuery({ queryKey: ["question", q.ref], queryFn: () => fetchThread(q.ref) });
  const reply = useMutation({
    mutationFn: () => postReply(q.ref, text, key.current),
    onSuccess: () => { setText(""); key.current = newId(); void qc.invalidateQueries({ queryKey: ["question", q.ref] }); void qc.invalidateQueries({ queryKey: ["my-questions"] }); },
    onError: (e) => toast("error", e instanceof ApiError && e.status === 429 ? t.askLimit : t.askSendFail),
  });
  const canReply = q.status === "open" || q.status === "answered";
  return (
    <section aria-label={q.title} className="jk-card min-w-0 space-y-4 p-4 sm:p-5">
      <header className="border-b border-line/30 pb-3">
        <p className="break-words text-lg font-semibold">{q.title}</p>
        <p className="text-sm text-muted">{fillNum(t.aqRef, { ref: q.ref }, "en")}</p>
      </header>
      <div className="space-y-3" aria-live="polite">
        {thread.isPending && <p role="status" className="text-sm text-muted">{t.exLoading}</p>}
        {thread.isError && <p role="alert" className="text-sm">{t.askLoadError}</p>}
        {thread.data && (
          <>
            <ol className="space-y-3">
              {[{ author_kind: "citizen" as const, body: thread.data.body, created_at: thread.data.created_at }, ...thread.data.messages].map((m, i) => (
                <li key={i} className={cx("w-[92%] rounded-2xl p-3 sm:w-5/6", m.author_kind === "office" ? "jk-mint" : "jk-sand ml-auto")}>
                  <p className="text-sm font-semibold">{m.author_kind === "office" ? t.askFromOffice : t.askFromYou} · <span className="font-normal">{fmtDate(m.created_at, lang)}</span></p>
                  <p className="whitespace-pre-wrap break-words">{m.body}</p>
                  {m.author_kind === "office" && <ReadAloud text={m.body} what={t.raWhatMessage} />}
                </li>
              ))}
            </ol>
            {thread.data.messages.some((m) => m.author_kind === "office") && <AnswerCheck refId={q.ref} />}
            {canReply ? (
              <form onSubmit={(e) => { e.preventDefault(); if (text.trim()) reply.mutate(); }} className="space-y-2 border-t border-line/30 pt-3">
                <Textarea label={t.askReplyLabel} rows={2} maxLength={2000} value={text} onChange={(e) => setText(e.target.value)} />
                <Button type="submit" className="!rounded-full" loading={reply.isPending} disabled={!text.trim()}>{t.askReplySend}</Button>
              </form>
            ) : <p className="text-sm text-muted">{q.status === "pending_review" ? t.askWaitingReview : t.askThreadClosed}</p>}
          </>
        )}
      </div>
    </section>
  );
}
