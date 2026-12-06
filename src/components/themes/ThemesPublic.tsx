"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import AsyncBlock from "@/components/ui/AsyncBlock";
import Badge from "@/components/ui/Badge";
import CapabilityLabel from "@/components/ui/CapabilityLabel";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import PlannedPanel from "@/components/ui/PlannedPanel";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { featureStatus } from "@/lib/capability";
import { fillNum, fmtDay } from "@/lib/format";
import { fetchPublicThemes } from "@/lib/themes/api";
import SourceList from "./SourceList";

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
    <AsyncBlock pending={q.isPending} error={q.error} onRetry={() => void q.refetch()}>
      {q.data && q.data.themes.length === 0 ? <EmptyState title={t.vtEmptyTitle} body={t.vtEmptyBody} /> : q.data && (
        <ul className="space-y-4">
          {q.data.themes.map((th) => (
            <li key={th.ref}>
              <Card as="article" title={th.title} headingAs="h2">
                <div className="mb-2 flex flex-wrap items-center gap-2">
                  <Badge tone="info" icon="◇">{th.method === "ai" ? t.vtAiLabel : t.vtBaselineLabel}</Badge>
                  {q.data.is_sample && <CapabilityLabel status="sample" />}
                  {th.edited && <Badge tone="neutral">{t.vtEdited}</Badge>}
                </div>
                <p className="mb-2 break-words" lang={th.lang}>{th.summary}</p>
                <p className="mb-3 text-sm text-muted">
                  {th.source_count === null ? t.vtCountFew : fillNum(t.vtCount, { n: th.source_count }, lang)}
                  {" · "}{fillNum(t.vtMade, { date: fmtDay(th.generated_at, lang) }, lang)}
                  {th.reviewed_at && <>{" · "}{fillNum(t.vtApprovedOn, { date: fmtDay(th.reviewed_at, lang) }, lang)}</>}
                </p>
                <SourceList sources={th.sources} />
              </Card>
            </li>
          ))}
        </ul>
      )}
    </AsyncBlock>
  );
}
