"use client";
import MetricNote from "@/components/ui/MetricNote";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import Button from "@/components/ui/Button";
import { useToast } from "@/components/ui/Toast";
import { useShare } from "@/components/ui/useShare";
import { useT } from "@/components/ui/useT";
import { useLang } from "@/components/ui/useLang";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { fillNum, fmtNum } from "@/lib/format";
import { ApiError } from "@/lib/api-client";
import { fetchAffectedCount, setAffected } from "@/lib/engagement-api";
import ReportContent from "@/components/ReportContent";
import { FOLLOWS_KEY, isFollowing, NO_FOLLOWS } from "@/lib/follows";
import { useFollows } from "@/components/ui/useFollows";
import QueryProvider from "@/components/QueryProvider";
import Link from "next/link";
import { useOrigin } from "@/components/ui/useOrigin";
import { shareLinks } from "@/lib/share";

type Props = { refId: string; title: string; signedIn?: boolean; meTooBase?: number };
export default function IssueActions(props: Props) {
  return <QueryProvider><IssueActionsInner {...props} /></QueryProvider>;
}

/** Citizen actions on an issue, all through /api/v1: "me too" (count from the server), follow, report content (moderation). */
function IssueActionsInner({ refId, title, signedIn = false, meTooBase = 0 }: Props) {
  const t = useT();
  const toast = useToast();
  const { copyLink, share } = useShare(t, `/issue/${refId}`, title);
  const lang = useLang();
  // This device only remembers that you pressed "me too" (the API does not say who), to label the button.
  const [hint, setHint] = useLocalValue(FOLLOWS_KEY, NO_FOLLOWS);
  const meToo = isFollowing(hint, "meToo", refId);
  const { isFollowing: followed, toggle: toggleFollow_ } = useFollows(signedIn);
  const following = followed("issue", refId);
  const qc = useQueryClient();
  const count = useQuery({ queryKey: ["affected", refId], queryFn: () => fetchAffectedCount(refId), placeholderData: meTooBase, staleTime: 15_000 });
  const affect = useMutation({
    mutationFn: (on: boolean) => setAffected(refId, on),
    onSuccess: (n, on) => {
      qc.setQueryData(["affected", refId], n);
      setHint(on ? { ...hint, meToo: [...new Set([...hint.meToo, refId])] } : { ...hint, meToo: hint.meToo.filter((x) => x !== refId) });
      toast("success", on ? t.enMeTooAdded : t.enMeTooRemoved);
    },
    onError: (e) => toast("error", e instanceof ApiError && e.code === "rule_not_met" ? t.enMeTooOwn : t.enActionFail),
  });
  const follow = () => toggleFollow_.mutate({ type: "issue", target: refId }, {
    onSuccess: (now) => toast("info", now ? t.isFollowToast : t.isUnfollowToast),
    onError: (e) => toast("error", e instanceof ApiError && e.code === "rule_not_met" ? t.enFollowLimit : t.enActionFail),
  });

  const origin = useOrigin();
  const links = origin ? shareLinks(origin, `/issue/${refId}`, `${t.shText} ${title}`) : null;
  const n = count.data ?? meTooBase;
  const signIn = `/login?need=1&next=${encodeURIComponent(`/issue/${refId}`)}`;
  const pill = "inline-flex min-h-11 w-full items-center justify-center gap-2 rounded-full px-4 font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";
  const round = "jk-ip-icon grid size-11 place-items-center rounded-full border border-line/40 bg-[#fff] text-ink-2 hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic";

  return (
    <section aria-labelledby="ip-actions" className="jk-card overflow-hidden">
      <div className="space-y-3 p-4 sm:p-5">
        <h2 id="ip-actions" className="text-center font-heading text-xl font-bold text-brand-deep">{t.isShareTitle}</h2>
        {signedIn ? (
          <Button
            full
            aria-pressed={meToo}
            loading={affect.isPending}
            onClick={() => affect.mutate(!meToo)}
            icon={<span aria-hidden>👍</span>}
            className={meToo ? "rounded-full bg-leaf-strong text-white hover:bg-leaf-strong" : "rounded-full bg-brand-deep text-white hover:bg-civic-dark"}
          >
            {meToo ? t.enMeTooDone : t.enMeToo}<span aria-hidden> ({fmtNum(n, lang)})</span>
          </Button>
        ) : (
          <Link href={signIn} className={`${pill} bg-brand-deep text-white hover:bg-civic-dark`}><span aria-hidden>👍</span>{t.enMeToo} · {t.enSignIn}</Link>
        )}
        <p className="sr-only" aria-live="polite">{fillNum(t.enMeTooCount, { n }, lang)}</p>
        {!signedIn ? (
          <Link href={signIn} className={`${pill} jk-ip-outline border border-ink-2/60 text-foreground hover:bg-slate-50`}>{t.isFollow} · {t.enSignIn}</Link>
        ) : (
          <Button
            full
            variant="secondary"
            aria-pressed={following}
            loading={toggleFollow_.isPending}
            onClick={follow}
            className="rounded-full"
            icon={<svg aria-hidden viewBox="0 0 24 24" className="size-5" fill={following ? "currentColor" : "none"} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><path d="M12 3a5 5 0 0 0-5 5v3.5L5.5 15h13L17 11.5V8a5 5 0 0 0-5-5Zm-2 15a2 2 0 0 0 4 0" /></svg>}
          >
            {following ? t.isFollowing : t.isFollow}
          </Button>
        )}
        <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
          <span className="font-semibold">{t.ipShare}</span>
          <div className="flex items-center gap-2">
            <button type="button" className={round} aria-label={t.copyLink} title={t.copyLink} onClick={() => void copyLink()}>
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="8" y="8" width="12" height="12" rx="2" /><path d="M16 8V6a2 2 0 0 0-2-2H6a2 2 0 0 0-2 2v8a2 2 0 0 0 2 2h2" /></svg>
            </button>
            <button type="button" className={round} aria-label={t.shareLink} title={t.shareLink} onClick={() => void share()}>
              <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="18" cy="5" r="3" /><circle cx="6" cy="12" r="3" /><circle cx="18" cy="19" r="3" /><path d="m8.6 13.5 6.8 4M15.4 6.5l-6.8 4" /></svg>
            </button>
            {links && (
              <>
                <a href={links.whatsapp} target="_blank" rel="noopener noreferrer" aria-label={`${t.shWhatsApp} (${t.shNewTab})`} title={t.shWhatsApp} className="grid size-11 place-items-center rounded-full bg-[#1a7f45] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
                  <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="currentColor"><path d="M12 2a10 10 0 0 0-8.6 15.1L2 22l5-1.3A10 10 0 1 0 12 2Zm0 18.2a8.2 8.2 0 0 1-4.2-1.2l-.3-.2-3 .8.8-2.9-.2-.3A8.2 8.2 0 1 1 12 20.2Zm4.5-6.1c-.2-.1-1.5-.7-1.7-.8-.2-.1-.4-.1-.6.1l-.8 1c-.1.2-.3.2-.5.1a6.7 6.7 0 0 1-3.3-2.9c-.3-.4.3-.4.7-1.3.1-.2 0-.3 0-.4l-.8-1.8c-.2-.5-.4-.4-.6-.4h-.5a1 1 0 0 0-.7.3 3 3 0 0 0-.9 2.2 5.2 5.2 0 0 0 1.1 2.7 11.8 11.8 0 0 0 4.5 4c1.7.7 2.3.8 3.2.6.5-.1 1.5-.6 1.7-1.2.2-.6.2-1.1.2-1.2-.1-.1-.3-.2-.5-.3Z" /></svg>
                </a>
                <a href={links.facebook} target="_blank" rel="noopener noreferrer" aria-label={`${t.shFacebook} (${t.shNewTab})`} title={t.shFacebook} className="grid size-11 place-items-center rounded-full bg-[#1559c7] text-white focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
                  <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="currentColor"><path d="M13.5 21v-7.5H16l.4-3h-2.9V8.6c0-.9.3-1.5 1.5-1.5h1.5V4.4a20 20 0 0 0-2.2-.1c-2.2 0-3.7 1.3-3.7 3.8v2.4H8.1v3h2.5V21h2.9Z" /></svg>
                </a>
              </>
            )}
          </div>
        </div>
        <MetricNote id="affected" period={t.mxWinSince} updated={count.dataUpdatedAt ? new Date(count.dataUpdatedAt).toISOString() : undefined} />
      </div>
      <div className="jk-ip-foot flex flex-wrap items-center justify-between gap-x-3 gap-y-1 border-t border-line/20 bg-[#f4f2ea] px-4 py-1.5 text-sm text-ink-2 sm:px-5">
        <span className="inline-flex items-center gap-1.5">
          <svg aria-hidden viewBox="0 0 24 24" className="size-4" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V7a4 4 0 0 1 8 0v4" /></svg>
          {t.ipPrivate}
        </span>
        <ReportContent type="issue" refId={refId} signedIn={signedIn} next={`/issue/${refId}`} />
      </div>
    </section>
  );
}
