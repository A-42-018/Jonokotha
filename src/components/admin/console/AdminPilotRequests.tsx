"use client";
import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Badge from "@/components/ui/Badge";
import Button from "@/components/ui/Button";
import ConfirmAction from "@/components/ui/ConfirmAction";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { ApiError } from "@/lib/api-client";
import { fmtDate } from "@/lib/format";
import { fetchPilotRequests, removeRequest, setRequestStatus, type BuyerType, type RequestStatus } from "@/lib/pilot-request";

/** What offices sent from /for-offices (BM-4). Administrators only; the database records each read and change. */
export function PilotRequestsPanel() {
  return <QueryProvider><Inner /></QueryProvider>;
}

function Inner() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const qc = useQueryClient();
  const q = useQuery({ queryKey: ["admin", "pilot-requests"], queryFn: fetchPilotRequests });
  const done = () => { toast("success", t.acDone); void qc.invalidateQueries({ queryKey: ["admin", "pilot-requests"] }); };
  const failed = () => toast("error", t.acFailed);
  const mark = useMutation({ mutationFn: (a: { id: string; status: RequestStatus }) => setRequestStatus(a.id, a.status), onSuccess: done, onError: failed });
  const drop = useMutation({ mutationFn: removeRequest, onSuccess: done, onError: failed });
  const type = (b: BuyerType) => (b === "ngo" ? t.sxRqNgo : b === "other" ? t.sxRqOther : t[`sxPlan_${b}`]);

  if (q.isPending) return <p role="status" className="text-muted">{t.apLoading}</p>;
  if (q.isError) {
    const gone = q.error instanceof ApiError && q.error.code === "unavailable";
    return (
      <div role="alert" className="space-y-2 rounded-xl border border-danger bg-white p-3">
        <p>{gone ? t.prqUnavailable : t.acFailed}</p>
        <Button variant="secondary" onClick={() => void q.refetch()}>{t.apRetry}</Button>
      </div>
    );
  }
  if (!q.data.length) return <p className="rounded-xl border border-line bg-white p-3 text-muted">{t.prqEmpty}</p>;
  return (
    <ul className="space-y-3">
      {q.data.map((r) => (
        <li key={r.id} className="jk-card space-y-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h2 className="text-lg font-bold">{r.organisation}</h2>
            <Badge>{t[`prqStatus_${r.status}`]}</Badge>
          </div>
          <p className="text-sm text-muted">{[type(r.buyer_type), r.area, fmtDate(r.created_at, lang)].filter(Boolean).join(" · ")}</p>
          <p className="break-words">{r.contact_name} · {r.contact}</p>
          {r.message && <p className="whitespace-pre-wrap break-words">{r.message}</p>}
          <div className="flex flex-wrap gap-2">
            {r.status === "new" && <Button variant="secondary" onClick={() => mark.mutate({ id: r.id, status: "contacted" })}>{t.prqMarkContacted}</Button>}
            {r.status !== "closed" && <Button variant="secondary" onClick={() => mark.mutate({ id: r.id, status: "closed" })}>{t.prqMarkClosed}</Button>}
            <ConfirmAction label={t.prqDelete} body={t.prqDeleteAsk} variant="danger" loading={drop.isPending} onConfirm={() => drop.mutateAsync(r.id)} />
          </div>
        </li>
      ))}
    </ul>
  );
}
