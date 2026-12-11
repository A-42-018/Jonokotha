"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import MediaGallery from "@/components/issue/MediaGallery";
import Button from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { Skeleton } from "@/components/ui/Skeleton";
import { useT } from "@/components/ui/useT";
import { fetchIssueMedia, isVideo } from "@/lib/report-api";

/** Photos the office has approved for public display: the evidence of the work. Each one can be reported to a moderator. */
export default function ProgressEvidence(props: { refId: string; signedIn: boolean }) {
  return <QueryProvider><Inner {...props} /></QueryProvider>;
}

function Inner({ refId, signedIn }: { refId: string; signedIn: boolean }) {
  const t = useT();
  const q = useQuery({ queryKey: ["issue-media", refId], queryFn: () => fetchIssueMedia(refId), staleTime: 60_000 });
  const photos = (q.data ?? []).filter((p) => p.url || (isVideo(p) && p.poster_url));
  return (
    <Card title={t.rxEvTitle}>
      {q.isPending ? (
        <div role="status" aria-label={t.rxEvLoading}><Skeleton className="h-24 w-full" /></div>
      ) : q.isError ? (
        <div role="alert" className="space-y-2">
          <p>{t.rxEvError}</p>
          <Button variant="secondary" onClick={() => void q.refetch()}>{t.rxEvRetry}</Button>
        </div>
      ) : photos.length === 0 ? (
        <p className="text-muted">{t.rxEvEmpty}</p>
      ) : (
        <MediaGallery items={photos} refId={refId} signedIn={signedIn} />
      )}
      <p className="mt-2 text-xs text-muted">{t.rxEvNote}</p>
    </Card>
  );
}
