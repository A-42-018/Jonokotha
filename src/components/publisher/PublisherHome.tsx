"use client";
import { useQuery } from "@tanstack/react-query";
import Link from "next/link";
import AsyncBlock from "@/components/ui/AsyncBlock";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { fmtDay } from "@/lib/format";
import { pickText } from "@/lib/notices-board";
import { fetchMine } from "@/lib/publisher";
import Membership from "./Membership";

export default function PublisherHome() {
  return <Membership>{() => <Lists />}</Membership>;
}

function Lists() {
  const t = useT();
  return (
    <div className="space-y-5">
      <Group status="draft" title={t.gpbDrafts} />
      <Group status="submitted" title={t.gpbWaiting} />
      <Group status="published" title={t.gpbPublished} />
    </div>
  );
}

function Group({ status, title }: { status: string; title: string }) {
  const t = useT();
  const lang = useLang();
  const list = useQuery({ queryKey: ["pub-notices", status], queryFn: () => fetchMine(status) });
  return (
    <section aria-label={title} className="space-y-2">
      <h2 className="jk-h2">{title}</h2>
      <AsyncBlock pending={list.isPending} error={list.error} onRetry={() => void list.refetch()} errorText={t.gpbError}>
        {!list.data?.items.length ? <p className="text-muted">{t.gpbEmpty}</p> : (
          <ul className="divide-y divide-line">
            {list.data.items.map((n) => (
              <li key={n.ref} className="py-1">
                <Link href={`/publish/${n.ref}`} className="inline-flex min-h-11 items-center font-medium text-civic underline">{pickText(lang, n.title_bn, n.title_en).text || t.gpbNoTitle}</Link>
                <span className="block text-sm text-muted">{n.ref} · {fmtDay(n.updated_at, lang)}</span>
              </li>
            ))}
          </ul>
        )}
      </AsyncBlock>
    </section>
  );
}
