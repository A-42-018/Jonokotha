"use client";
import { useQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { deliveryLabelKey } from "@/lib/delivery-label";
import { fetchOutbox } from "@/lib/office-api";

/** Staff outbox for one case: channel, time and one honest state per message (sent, test, sample). Never shows message text. */
export default function Outbox({ cref }: { cref: string }) {
  return <QueryProvider><OutboxInner cref={cref} /></QueryProvider>;
}

function OutboxInner({ cref }: { cref: string }) {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["outbox", cref], queryFn: () => fetchOutbox(cref), staleTime: 30_000 });
  const when = (iso: string) => new Date(iso).toLocaleString(lang === "bn" ? "bn-BD" : "en-GB", { dateStyle: "medium", timeStyle: "short" });
  return (
    <section aria-labelledby="ob-h" className="space-y-2 jk-card p-4">
      <h2 id="ob-h" className="font-medium">{t.dlOutboxTitle}</h2>
      {q.isLoading ? <p className="text-sm text-muted" aria-busy="true">…</p>
        : q.isError || !q.data?.available ? <p className="text-sm text-muted">{t.dlOutboxNone}</p>
        : q.data.rows.length === 0 ? <p className="text-sm text-muted">{t.dlOutboxNone}</p>
        : (
          <ul className="space-y-2">{q.data.rows.map((r, i) => {
            const key = deliveryLabelKey(r);
            const tone = key === "dlLive" ? "success" : key === "dlFailed" ? "danger" : "warning";
            const reason = r.state === "skipped" && r.reason ? (t[`dlReason_${r.reason}` as keyof typeof t] as string | undefined) : undefined;
            return (
              <li key={i} className="flex flex-wrap items-center gap-2 text-sm">
                <span className="font-medium">{r.channel}</span>
                <Badge tone={tone}>{t[key]}</Badge>
                {reason && <span className="text-xs text-muted">{reason}</span>}
                <time className="text-xs text-muted" dateTime={r.at}>{when(r.at)}</time>
              </li>
            );
          })}</ul>
        )}
      <p className="text-xs text-muted">{t.dlOutboxNote}</p>
    </section>
  );
}
