"use client";
import { useQuery } from "@tanstack/react-query";
import { useState } from "react";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Button, { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import StatusChip from "@/components/ui/StatusChip";
import { cx, focusRing } from "@/components/ui/cx";
import { useFollows } from "@/components/ui/useFollows";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { useToast } from "@/components/ui/Toast";
import { useLocalValue } from "@/components/ui/useLocalValue";
import { CATEGORIES } from "@/lib/categories";
import { fetchFeed } from "@/lib/feed-api";
import { fillNum, fmtAgo } from "@/lib/format";
import { FEED_PERSONAL_KEY } from "@/lib/personalize";
import { savePrefs } from "@/lib/push";


export default function FollowedFeed({ signedIn }: { signedIn: boolean }) {
  return <QueryProvider><FeedInner signedIn={signedIn} /></QueryProvider>;
}

/** Home feed from GET /me/feed: what you follow first, then newest; never by popularity. "Why am I seeing this" on every item; the ordering can be switched off. */
function FeedInner({ signedIn }: { signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const [now] = useState(() => Date.now());
  const [personalized, setPersonalized] = useLocalValue<boolean>(FEED_PERSONAL_KEY, true);
  const { isFollowing, toggle } = useFollows(signedIn);
  // Topics whose request is still on its way: only that button waits, the others stay tappable (the tick itself shows at once).
  const [busy, setBusy] = useState<ReadonlySet<string>>(new Set());
  const flip = (c: string, on: boolean) => setBusy((s) => { const n = new Set(s); if (on) n.add(c); else n.delete(c); return n; });
  const feed = useQuery({ queryKey: ["feed", personalized], queryFn: () => fetchFeed(personalized), enabled: signedIn });
  const why = (w: "issue" | "area" | "category" | null) => (w ? (t[`fdWhy_${w}` as keyof typeof t] as string) : t.fdWhy_none);

  if (!signedIn) {
    return (
      <section aria-labelledby="home-feed" className="space-y-3">
        <h2 id="home-feed" className="jk-h2">{t.fdTitle}</h2>
        <Card tone="info"><p className="mb-3">{t.fdNeedsSignIn}</p><Link href={`/login?need=1&next=${encodeURIComponent("/")}`} className={buttonClass()}>{t.signIn}</Link></Card>
      </section>
    );
  }
  const rows = feed.data ?? [];
  const picked = CATEGORIES.filter((c) => isFollowing("category", c)).length;
  return (
    <section aria-labelledby="home-feed" className="space-y-3">
      <h2 id="home-feed" className="jk-h2">{t.fdTitle}</h2>
      {/* Twelve topics are a lot of buttons above the news, so they open from one. */}
      <details className="group">
        <summary className={cx("inline-flex min-h-11 cursor-pointer list-none items-center gap-2 rounded-full border border-line bg-white px-4 text-sm font-medium text-foreground hover:bg-slate-50 [&::-webkit-details-marker]:hidden", focusRing)}>
          {t.fdPickCats}
          {picked > 0 && <span className="rounded-full bg-civic/10 px-2 py-0.5 text-civic">{fillNum(t.fdPicked, { n: picked }, lang)}</span>}
          <span aria-hidden className="transition-transform group-open:rotate-180 motion-reduce:transition-none">▾</span>
        </summary>
        <fieldset className="mt-2">
        <legend className="sr-only">{t.fdPickCats}</legend>
        <div className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => {
            const on = isFollowing("category", c);
            return (
              <button key={c} type="button" aria-pressed={on} disabled={busy.has(c)}
                onClick={() => { flip(c, true); toggle.mutate({ type: "category", target: c }, { onError: () => toast("error", t.enActionFail), onSettled: () => flip(c, false) }); }}
                className={cx("min-h-11 rounded-full border px-4 text-sm font-medium", on ? "border-civic bg-civic/10 text-civic ring-1 ring-civic" : "border-line bg-white text-foreground hover:bg-slate-50", focusRing)}>
                {on ? "✓ " : ""}{t.cats[c]}
              </button>
            );
          })}
        </div>
        </fieldset>
      </details>
      <div className="flex flex-wrap items-center gap-3">
        <Button variant="ghost" aria-pressed={personalized} onClick={() => { const on = !personalized; setPersonalized(on); void savePrefs({ personalization_enabled: on }).catch(() => toast("error", t.pzFeedFail)); }}>{personalized ? t.fdPersonalOff : t.fdPersonalOn}</Button>
        <span className="text-sm text-muted">{personalized ? t.fdOrderFollowed : t.fdOrderNewest}</span>
      </div>
      {feed.isPending && <p role="status" className="text-sm text-muted">{t.exLoading}</p>}
      {feed.isError && (
        <div role="alert" className="flex flex-wrap items-center gap-3 rounded-xl border border-amber/60 bg-amber/10 p-3 text-sm">
          <p>{t.fdLoadError}</p>
          <Button variant="secondary" onClick={() => void feed.refetch()}>{t.exRetry}</Button>
        </div>
      )}
      {feed.isSuccess && rows.length === 0 && <Card tone="info"><p className="font-medium">{t.fdEmptyTitle}</p><p className="text-sm">{t.fdEmptyBody}</p></Card>}
      {rows.length > 0 && (
        <ul className="space-y-2">
          {rows.map((i) => (
            <li key={i.ref}>
              <Card as="article" padded={false} className="flex items-center gap-3 p-3">
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img loading="lazy" decoding="async" src={`/illustrations/home/cat-${i.category}.webp`} alt="" className="size-12 shrink-0" />
                <div className="min-w-0 flex-1 space-y-1">
                  <h3 className="font-medium"><Link href={`/issue/${i.ref}`} className="underline-offset-2 hover:underline">{i.title}</Link></h3>
                  <p className="text-sm text-muted">{t.cats[i.category]}{i.area && ` · ${i.area}`} · {fmtAgo(i.createdAt, now, lang)}</p>
                  <div className="flex flex-wrap items-center gap-2">
                    <StatusChip status={i.status} label={t.statuses[i.status]} />
                    {i.sample && <CapabilityLabel status="sample" />}
                    <span className="text-xs text-muted">{why(i.why)}</span>
                  </div>
                </div>
              </Card>
            </li>
          ))}
        </ul>
      )}
      <Link href="/area" className="inline-flex min-h-11 items-center text-civic underline">{t.fdSeeAll}</Link>
    </section>
  );
}
