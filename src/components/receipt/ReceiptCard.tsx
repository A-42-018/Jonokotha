"use client";
import { useEffect, useState } from "react";
import ReceiptView, { type ReceiptData } from "./ReceiptView";
import { useT } from "@/components/ui/useT";
import { api } from "@/lib/api-client";

/**
 * Hand-over for WP 5 (ReportSuccess.tsx): `<ReceiptCard reportRef={ref} />`. Fetches the signed receipt of the signed-in citizen's own report
 * (GET /api/v1/issues/{ref}/receipt) and shows it. Nothing is shown to anyone else; a failed fetch shows a short message, never a made-up receipt.
 */
export default function ReceiptCard({ reportRef: issueRef, panel = false }: { reportRef: string; panel?: boolean }) {
  const t = useT();
  const [data, setData] = useState<ReceiptData | null>(null);
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    let live = true;
    api<{ ref: string; filed_on: string; verify_url: string | null }>(`/issues/${encodeURIComponent(issueRef)}/receipt`)
      .then((r) => { if (live) setData({ ref: r.data.ref, filed_on: r.data.filed_on, verify_url: r.data.verify_url }); })
      .catch(() => { if (live) setFailed(true); });
    return () => { live = false; };
  }, [issueRef]);
  if (failed) return <p className="text-sm text-muted">{t.rcOwnOnly}</p>;
  if (!data) return <p className="text-sm text-muted" role="status">{t.rcLoading}</p>;
  return <ReceiptView data={data} panel={panel} />;
}
