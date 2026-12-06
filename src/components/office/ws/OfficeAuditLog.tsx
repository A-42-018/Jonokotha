"use client";
import { useInfiniteQuery } from "@tanstack/react-query";
import QueryProvider from "@/components/QueryProvider";
import Button from "@/components/ui/Button";
import Table from "@/components/ui/Table";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDate } from "@/lib/format";
import { fetchOfficeAudit } from "@/lib/office-screens-api";
import Boundary, { label } from "./Boundary";

/** (f) The audit trail of one office, read-only. Same table pattern as the admin page; no before or after values and no person's name or address. */
export default function OfficeAuditLog({ constituency }: { constituency: string }) {
  return <QueryProvider><Inner constituency={constituency} /></QueryProvider>;
}

function Inner({ constituency }: { constituency: string }) {
  const t = useT();
  const lang = useLang();
  const q = useInfiniteQuery({
    queryKey: ["office-audit", constituency],
    queryFn: ({ pageParam }) => fetchOfficeAudit(constituency, pageParam),
    initialPageParam: undefined as string | undefined,
    getNextPageParam: (l) => (l.has_more && l.items.length > 0 ? l.items[l.items.length - 1].created_at : undefined),
    retry: false,
  });
  const rows = q.data?.pages.flatMap((p) => p.items) ?? [];
  return (
    <div className="space-y-3">
      <p className="text-muted">{t.auLead}</p>
      <p className="text-sm text-muted">{t.auNoValues}</p>
      <Boundary q={q as never} isEmpty={() => rows.length === 0} emptyTitle={t.auNone}>
        {() => (
          <Table caption={t.auCaption} rows={rows} rowKey={(r) => r.id}
            columns={[
              { key: "at", header: t.auColTime, nowrap: true, cell: (r) => fmtDate(r.created_at, lang) },
              { key: "action", header: t.auColAction, primary: true, cell: (r) => label(t, "auAct_", r.action.replace(/[^a-z0-9]+/gi, "_")) },
              { key: "who", header: t.auColWho, cell: (r) => (r.actor_kind === "system" ? t.auWho_system : r.actor_office_role ? label(t, "owRole_", r.actor_office_role) : t.auWho_other) },
              { key: "what", header: t.auColWhat, cell: (r) => `${r.resource_type}${r.resource_id ? ` · ${r.resource_id}` : ""}` },
            ]} />
        )}
      </Boundary>
      {q.hasNextPage && <Button variant="secondary" loading={q.isFetchingNextPage} onClick={() => void q.fetchNextPage()}>{t.auMore}</Button>}
    </div>
  );
}
