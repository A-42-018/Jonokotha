"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Chip from "@/components/ui/Chip";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { featureStatus } from "@/lib/capability";
import { fillNum, fmtDay } from "@/lib/format";
import { fetchPublicThemes } from "@/lib/themes/api";
import SourceList from "./SourceList";
import AiSuggestionNote from "@/components/ui/AiSuggestionNote";

/** Public page body (WP 11): approved themes of the area, each with its source texts. Every theme says it is AI-assisted (or baseline) and was approved by staff. */
export default function ThemesPublic(props: { constituency: string }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const live = featureStatus("voiceThemes") === "live";
  const q = useQuery({ queryKey: ["themes", constituency], queryFn: () => fetchPublicThemes(constituency), enabled: live });
  if (!live) return <PlannedPanel title={t.vtPlannedTitle} body={t.vtPlannedBody} />;
  return (
    <div className="space-y-3">
    <AiSuggestionNote t={t} />
    <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {q.data && q.data.themes.length === 0 ? <EmptyState title={t.vtEmptyTitle} body={t.vtEmptyBody} /> : q.data && (
        <ul className="grid items-start gap-4 sm:grid-cols-2">
          {q.data.themes.map((th) => (
            <li key={th.ref}>
              <article className="jk-card space-y-3 rounded-2xl p-4">
                <div className="flex flex-wrap items-center gap-2">
                  <Chip tint="jk-chip-progress" icon="spark">{th.method === "ai" ? t.vtAiLabel : t.vtBaselineLabel}</Chip>
                  {q.data.is_sample && <CapabilityLabel status="sample" />}
                  {th.edited && <Chip tint="jk-chip-off">{t.vtEdited}</Chip>}
                </div>
                <h2 className="jk-h3 break-words">{th.title}</h2>
                <p className="break-words" lang={th.lang}>{th.summary}</p>
                <p className="border-t border-line pt-2 text-sm text-muted">
                  <strong>{th.source_count === null ? t.vtCountFew : fillNum(t.vtCount, { n: th.source_count }, lang)}</strong>
                  {" · "}{fillNum(t.vtMade, { date: fmtDay(th.generated_at, lang) }, lang)}
                  {th.reviewed_at && <>{" · "}{fillNum(t.vtApprovedOn, { date: fmtDay(th.reviewed_at, lang) }, lang)}</>}
                </p>
                <SourceList sources={th.sources} />
              </article>
            </li>
          ))}
        </ul>
      )}
    </AsyncBlock>
    </div>
  );
}
