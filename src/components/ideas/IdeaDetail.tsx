"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import ReportContent from "@/components/ReportContent";
import Button from "@/components/ui/Button";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import EmptyState from "@/components/ui/EmptyState";
import ReadAloud from "@/components/ui/ReadAloud";
import { Skeleton } from "@/components/ui/Skeleton";
import TranslatedText from "@/components/ui/TranslatedText";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { detectLang } from "@/lib/ai-helpers-api";
import { ApiError } from "@/lib/api-client";
import { fillNum, fmtDay } from "@/lib/format";
import type { Dict } from "@/lib/i18n";
import { ideaParts, type IdeaParts } from "@/lib/idea-parts";
import { fetchIdea } from "@/lib/ideas-api";
import type { Idea } from "@/lib/ideas";
import IdeaDiscussion from "./IdeaDiscussion";
import IdeaJourney from "./IdeaJourney";
import IdeaStatusChip from "./IdeaStatusChip";
import { ShareIdeaButton, SupportButton, useIdeaSupport } from "./IdeaSupport";
import IdeaThreshold from "./IdeaThreshold";

export default function IdeaDetail(props: { refId: string; signedIn: boolean }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

/** One idea at its own address, so a shared link opens the idea itself. */
function Inner({ refId, signedIn }: { refId: string; signedIn: boolean }) {
  const t = useT();
  const q = useQuery({ queryKey: ["idea", refId], queryFn: () => fetchIdea(refId), retry: (n, e) => !(e instanceof ApiError && e.status === 404) && n < 2 });
  const back = <Link href="/ideas" className="inline-flex min-h-11 items-center gap-2 font-semibold text-civic hover:underline"><span aria-hidden>←</span>{t.idBack}</Link>;
  const shell = (children: React.ReactNode) => <div className="mx-auto max-w-6xl space-y-3">{back}{children}</div>;
  if (q.isPending) return <div role="status" aria-label={t.idDetailLoading}>{shell(<Skeleton className="h-40 w-full" />)}</div>;
  if (q.isError) {
    if (q.error instanceof ApiError && q.error.status === 404) return shell(<EmptyState variant="empty" as="h1" title={t.idNotFoundTitle} body={t.idNotFoundBody} />);
    return <div role="alert">{shell(<><p>{t.idDetailError}</p><Button variant="secondary" onClick={() => void q.refetch()}>{t.exRetry}</Button></>)}</div>;
  }
  return shell(<View idea={q.data} signedIn={signedIn} />);
}

/** Wide screens: the idea and its discussion on the left, support and later steps on the right. Phones: idea, support, discussion. */
function View({ idea, signedIn }: { idea: Idea; signedIn: boolean }) {
  const t = useT();
  const lang = useLang();
  const support = useIdeaSupport(idea);
  const next = `/ideas/${encodeURIComponent(idea.id)}`;
  // Tiles only when the text is the form's own shape and already in the page language; otherwise the text as written, with translation offered.
  const parts = detectLang(idea.summary) === lang ? ideaParts(idea.summary) : null;
  const answered = idea.threshold?.respondedAt;

  return (
    <div className="grid items-start gap-4 lg:grid-cols-[minmax(0,1fr)_20rem] lg:grid-rows-[auto_1fr]">
      <article className="jk-card space-y-4 p-4 sm:p-6">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div className="flex flex-wrap items-center gap-2">
            <IdeaStatusChip status={idea.status} />
            <span className="jk-sand rounded-full px-3 py-1 text-sm font-medium">{t.cats[idea.category]}{idea.area && ` · ${idea.area}`}</span>
            {idea.sample && <CapabilityLabel status="sample" />}
          </div>
          <p className="text-sm text-muted">{fillNum(t.irPublished, { date: fmtDay(idea.createdAt, lang) }, lang)}</p>
        </div>
        <h1 className="jk-h1 break-words">{idea.title}</h1>
        {parts ? <Tiles parts={parts} /> : <TranslatedText text={idea.summary} className="whitespace-pre-line break-words" signedIn={signedIn} next={next} />}
        <ReadAloud text={idea.summary} what={t.raWhatIdea} />
        <p className="text-sm text-muted">{t[`idHelp_${idea.status}` as keyof Dict] as string}</p>
        {idea.reason && (
          <div className="jk-mint rounded-xl border-s-4 border-civic p-4">
            <div className="flex flex-wrap items-center justify-between gap-2">
              <h2 className="text-base font-semibold">{t.idReason}</h2>
              {answered && <span className="text-sm">{fmtDay(answered, lang)}</span>}
            </div>
            <p className="mt-1 break-words">{idea.reason}</p>
          </div>
        )}
        {!idea.sample && <ReportContent type="idea" refId={idea.id} signedIn={signedIn} next={next} />}
      </article>

      <aside className="space-y-4 lg:col-start-2 lg:row-span-2 lg:row-start-1">
        <section aria-label={t.irSupportTitle} className="jk-card space-y-3 p-4 sm:p-5">
          <p className="font-heading text-2xl font-bold">{fillNum(t.idSupportCount, { n: support.count }, lang)}</p>
          {idea.threshold && <IdeaThreshold threshold={idea.threshold} supports={support.count} />}
          <SupportButton support={support} signedIn={signedIn} next={next} full />
          <ShareIdeaButton idea={idea} full />
          <p className="text-sm text-muted">{t.idSupportNote}</p>
        </section>
        <IdeaJourney refId={idea.id} />
      </aside>

      {!idea.sample && idea.status !== "moderation" && (
        <div className="jk-card p-4 sm:p-6">
          <IdeaDiscussion refId={idea.id} signedIn={signedIn} defaultOpen />
        </div>
      )}
    </div>
  );
}

function Tiles({ parts }: { parts: IdeaParts }) {
  const t = useT();
  const tiles = [
    { title: t.irProblem, text: parts.problem, tint: "jk-sand" },
    { title: t.irSolution, text: parts.solution, tint: "jk-sand" },
    ...(parts.benefit ? [{ title: t.irBenefit, text: parts.benefit, tint: "jk-mint" }] : []),
  ];
  return (
    <>
      <dl className={`grid gap-3 ${tiles.length === 3 ? "sm:grid-cols-3" : "sm:grid-cols-2"}`}>
        {tiles.map((x) => (
          <div key={x.title} className={`${x.tint} rounded-xl p-3`}>
            <dt className="text-sm font-semibold">{x.title}</dt>
            <dd className="mt-1 whitespace-pre-line break-words">{x.text}</dd>
          </div>
        ))}
      </dl>
      {(parts.area || parts.cost) && (
        <p className="text-sm text-muted">
          {parts.area && <span className="block">{t.irArea}: {parts.area}</span>}
          {parts.cost && <span className="block">{t.irCost}: {parts.cost}</span>}
        </p>
      )}
    </>
  );
}
