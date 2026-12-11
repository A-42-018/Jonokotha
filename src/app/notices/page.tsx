import type { Metadata } from "next";
import Link from "next/link";
import { BoardFilters, BoardTabs } from "@/components/notices/BoardControls";
import FollowButtons from "@/components/notices/FollowButtons";
import NoticeList from "@/components/notices/NoticeList";
import { buttonClass } from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { getConstituencyId } from "@/lib/constituency-server";
import { dict, getLang } from "@/lib/i18n";
import { KIND_LABELS } from "@/lib/notice-rules";
import { readBoard, readDistricts } from "@/lib/notices-api";
import { boardFilter, boardHref, parseBoardQuery } from "@/lib/notices-board";
import { currentUser } from "@/lib/supabase/server";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].ntcTitle };
}
/** Request time for the "days left" text: a server page renders once per request. */
const clock = () => new Date();

export default async function Notices({ searchParams }: PageProps<"/notices">) {
  const lang = await getLang(), t = dict[lang];
  const q = parseBoardQuery(await searchParams);
  const area = q.tab === "mine" ? await getConstituencyId() : null;
  const noArea = q.tab === "mine" && !area;
  const read = noArea ? null : await readBoard(boardFilter(q, area));
  const filtered = !!(q.q || q.kind || q.open || q.body || q.district || q.sort);
  const listing = q.tab === "listings";
  const districts = listing ? await readDistricts() : [];
  // following one kind of listing is offered once a listing kind is chosen
  const kind = listing ? boardFilter(q, null).kind : undefined;
  const user = kind ? await currentUser().then((c) => c.user).catch(() => null) : null;
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="jk-h1">{t.ntcTitle}</h1>
      <p className="text-muted">{t.ntcLead}</p>
      {read?.kind === "planned" ? <EmptyState title={t.ntcPlannedTitle} body={t.ntcPlannedBody} /> : (
        <>
          <BoardTabs q={q} t={t} />
          <BoardFilters q={q} t={t} lang={lang} districts={districts} />
          {listing && <p className="text-sm text-muted">{t.ntcListingsLead}</p>}
          {kind && <FollowButtons signedIn={!!user} kind={kind} next={boardHref(q)} />}
          {q.body && <p className="text-sm text-muted">{t.ntcBodyOnly}</p>}
          {noArea && <EmptyState title={t.ntcNoAreaTitle} body={t.ntcNoAreaBody} />}
          {q.tab === "mine" && area && <p><Link href={`/notices/area/${area}`} className="inline-flex min-h-11 items-center text-civic underline">{t.ntcAreaOpen}</Link></p>}
          {read?.kind === "error" && (
            <div role="alert" className="space-y-2">
              <p>{t.ntcError}</p>
              <a href={boardHref(q, { cursor: q.cursor })} className={buttonClass({ variant: "secondary" })}>{t.ntcRetry}</a>
            </div>
          )}
          {read?.kind === "ok" && (read.data.items.length === 0
            ? <EmptyState variant={filtered ? "noResults" : "empty"} title={filtered ? t.ntcNoMatchTitle : t.ntcEmptyTitle} body={filtered ? t.ntcNoMatchBody : t.ntcEmptyBody} />
            : <NoticeList items={read.data.items} now={clock()} t={t} lang={lang} label={t.ntcListAria} />)}
          <p className="flex flex-wrap gap-3">
            {q.cursor && <Link href={boardHref(q)} className="inline-flex min-h-11 items-center text-civic underline">{t.ntcNewest}</Link>}
            {read?.kind === "ok" && read.data.next && <Link href={boardHref(q, { cursor: read.data.next })} className={buttonClass({ variant: "secondary" })}>{t.ntcMore}</Link>}
          </p>
          <p>
            <a href={`/api/v1/notices/feed?lang=${lang}${kind ? `&kind=${kind}` : ""}`} className="inline-flex min-h-11 items-center text-sm text-civic underline">
              {t.ntcFeed}{kind ? ` (${KIND_LABELS[kind as keyof typeof KIND_LABELS][lang]})` : ""}
            </a>
          </p>
        </>
      )}
    </div>
  );
}
