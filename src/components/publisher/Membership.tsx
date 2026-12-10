"use client";
import { useQuery } from "@tanstack/react-query";
import type { ReactNode } from "react";
import AsyncBlock from "@/components/ui/AsyncBlock";
import EmptyState from "@/components/ui/EmptyState";
import { useT } from "@/components/ui/useT";
import type { GovMembershipView } from "@/lib/gov-members";
import { fetchGovMe } from "@/lib/publisher";

/** Every workspace page starts from the person's own memberships; without an active one there is nothing to show. */
export default function Membership({ all = false, children }: { all?: boolean; children: (m: GovMembershipView[]) => ReactNode }) {
  const t = useT();
  const me = useQuery({ queryKey: ["gov-me"], queryFn: fetchGovMe });
  const list = (me.data?.memberships ?? []).filter((m) => all || m.status === "active");
  return (
    <AsyncBlock pending={me.isPending} error={me.error} onRetry={() => void me.refetch()} errorText={t.gpbError}>
      {list.length === 0 ? <EmptyState title={t.gpbNone} body={t.gpbNoneBody} /> : children(list)}
    </AsyncBlock>
  );
}
