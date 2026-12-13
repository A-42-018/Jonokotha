"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import QueryProvider from "@/components/QueryProvider";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay } from "@/lib/format";
import { fetchWaitingWork } from "@/lib/work-orders-api";
import Boundary from "../ws/Boundary";

/** The office overview's "Waiting for my check" list: work an engineer office reported finished. */
export default function WaitingCheck() {
  return <QueryProvider><Inner /></QueryProvider>;
}

function Inner() {
  const t = useT();
  const lang = useLang();
  const q = useQuery({ queryKey: ["office-work-waiting"], queryFn: fetchWaitingWork, retry: false });
  return (
    <section aria-labelledby="wkow-h" className="space-y-2 jk-card p-4">
      <h2 id="wkow-h" className="font-semibold text-slate-700">{t.wkoWaitTitle}</h2>
      <Boundary q={q} emptyTitle={t.wkoWaitEmpty}>
        {(rows) => rows.length === 0 ? <p className="text-sm text-muted">{t.wkoWaitEmpty}</p> : (
          <ul className="divide-y divide-line">
            {rows.map((r) => (
              <li key={r.referral_id}>
                <Link href={`/office/${encodeURIComponent(r.issues?.ref ?? "")}`} className="flex min-h-11 flex-wrap items-center gap-x-3 py-2 underline-offset-2 hover:underline">
                  <span className="font-medium">{r.issues?.title}</span>
                  <span className="text-sm text-muted">{r.issue_agency_referrals?.agency_name}</span>
                  {r.completed_at && <span className="text-sm text-muted">{fmtDay(r.completed_at, lang)}</span>}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </Boundary>
    </section>
  );
}
