"use client";
import { useMutation } from "@tanstack/react-query";
import Link from "next/link";
import { useState } from "react";
import { cx, focusRing } from "@/components/ui/cx";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { useShare } from "@/components/ui/useShare";
import { useT } from "@/components/ui/useT";
import { useToast } from "@/components/ui/Toast";
import { ApiError } from "@/lib/api-client";
import { setSupport } from "@/lib/ideas-api";
import type { Idea } from "@/lib/ideas";

const NONE: string[] = [];
export const SUPPORT_KEY = "jonokotha:idea-support:v1";

export const pill = cx("inline-flex min-h-11 items-center justify-center gap-2 rounded-full px-5 font-semibold disabled:cursor-not-allowed disabled:opacity-50", focusRing);

/** Support goes to the server (one per verified account, not your own) and the count shown is the server's. This device only remembers which ideas you supported, to label the button. */
export function useIdeaSupport(idea: Idea) {
  const t = useT();
  const toast = useToast();
  const [mine, setMine] = useLocalValue<string[]>(SUPPORT_KEY, NONE);
  const [count, setCount] = useState(idea.supports);
  const supported = mine.includes(idea.id);
  const m = useMutation({
    mutationFn: (on: boolean) => setSupport(idea.id, on),
    onSuccess: (n, on) => {
      if (typeof n === "number") setCount(n);
      setMine((x) => (on ? (x.includes(idea.id) ? x : [...x, idea.id]) : x.filter((y) => y !== idea.id)));
      toast("success", on ? t.idSupportThanks : t.idSupportRemoved);
    },
    onError: (e) => toast("error", e instanceof ApiError && e.status === 403 ? t.idSupportOwn : e instanceof ApiError && e.status === 401 ? t.idSupportNeedsSignIn : t.idSupportFail),
  });
  return { count, supported, pending: m.isPending, toggle: () => m.mutate(!supported) };
}

export function SupportButton({ support, signedIn, next, full }: { support: ReturnType<typeof useIdeaSupport>; signedIn: boolean; next: string; full?: boolean }) {
  const t = useT();
  if (!signedIn) {
    return <Link href={`/login?need=1&next=${encodeURIComponent(next)}`} className="inline-flex min-h-11 items-center text-civic underline">{t.idSupportNeedsSignIn}</Link>;
  }
  const { supported, pending, toggle } = support;
  return (
    <button type="button" aria-pressed={supported} aria-busy={pending || undefined} disabled={pending} onClick={toggle}
      className={cx(pill, full && "w-full", supported ? "bg-civic text-white hover:bg-civic-dark" : full ? "bg-civic text-white hover:bg-civic-dark" : "border-2 border-civic text-civic hover:bg-civic/5")}>
      {pending ? <span aria-hidden className="size-4 animate-spin rounded-full border-2 border-current border-t-transparent motion-reduce:animate-none" /> : (
        <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <path d="M7 11v9H4v-9h3zm0 0 4-7c1.5 0 2.5 1 2.5 2.5V10H19a2 2 0 0 1 2 2.3l-1.2 6A2 2 0 0 1 17.8 20H7" />
        </svg>
      )}
      {supported ? t.idSupported : t.idSupport}
    </button>
  );
}

export function ShareIdeaButton({ idea, full }: { idea: Idea; full?: boolean }) {
  const t = useT();
  const { share } = useShare(t, `/ideas/${encodeURIComponent(idea.id)}`, idea.title);
  return (
    <button type="button" onClick={() => void share()} className={cx(pill, "jk-sand", full && "w-full")}>
      <svg aria-hidden viewBox="0 0 24 24" className="size-5" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
        <circle cx="18" cy="5" r="2.5" /><circle cx="6" cy="12" r="2.5" /><circle cx="18" cy="19" r="2.5" /><path d="m8.2 10.8 7.6-4.6M8.2 13.2l7.6 4.6" />
      </svg>
      {t.shareLink}
    </button>
  );
}
