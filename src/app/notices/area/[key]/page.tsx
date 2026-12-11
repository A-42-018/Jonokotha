import type { Metadata } from "next";
import Link from "next/link";
import { notFound } from "next/navigation";
import { cache } from "react";
import AreaBoard from "@/components/notices/AreaBoard";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import EmptyState from "@/components/ui/EmptyState";
import { composeBoard } from "@/lib/area-board";
import { readAreaBoard } from "@/lib/area-board-api";
import { KEY_RE } from "@/lib/constituency";
import { fillNum } from "@/lib/format";
import { dict, getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";
const load = cache(readAreaBoard);
const clock = () => new Date();

export async function generateMetadata({ params }: PageProps<"/notices/area/[key]">): Promise<Metadata> {
  const lang = await getLang(), t = dict[lang];
  const { key } = await params;
  const r = KEY_RE.test(key) ? await load(key) : null;
  const name = r?.kind === "ok" && r.data ? (lang === "en" ? r.data.name_en : r.data.name_bn) : "";
  return { title: name ? `${t.ntcAreaTitle}: ${name}` : t.ntcAreaTitle };
}

export default async function AreaNoticeBoard({ params, searchParams }: PageProps<"/notices/area/[key]">) {
  const { key } = await params;
  if (!KEY_RE.test(key)) notFound();
  const lang = await getLang(), t = dict[lang];
  const national = (await searchParams).national !== "0";
  const r = await load(key);
  if (r.kind === "planned") return <EmptyState as="h1" title={t.ntcPlannedTitle} body={t.ntcPlannedBody} />;
  if (r.kind === "error") {
    return (
      <div role="alert" className="space-y-2">
        <h1 className="jk-h1">{t.ntcAreaTitle}</h1>
        <p>{t.ntcError}</p>
        <a href={`/notices/area/${key}`} className={buttonClass({ variant: "secondary" })}>{t.ntcRetry}</a>
      </div>
    );
  }
  if (!r.data) notFound();
  const name = lang === "en" ? r.data.name_en : r.data.name_bn;
  const link = "inline-flex min-h-11 items-center text-civic underline";
  return (
    <div className="mx-auto max-w-3xl space-y-5">
      <p><Link href="/notices" className={link}>{t.ntcBack}</Link></p>
      <h1 className="jk-h1">{fillNum(t.ntcAreaHeading, { area: name }, lang)}</h1>
      {r.data.unitsLoaded === false && <Card tone="warning"><p>{t.ntcAreaPartial}</p></Card>}
      <p className="flex flex-wrap gap-4">
        <Link href={national ? `/notices/area/${key}?national=0` : `/notices/area/${key}`} className={link}>{national ? t.ntcAreaHideNational : t.ntcAreaShowNational}</Link>
        <Link href={`/print/board/${key}`} className={link}>{t.ntcPrint}</Link>
      </p>
      <AreaBoard s={composeBoard(r.data.items, clock(), national)} t={t} lang={lang} />
      <Card title={t.ntcAreaWorks}>
        <p>{t.ntcAreaWorksBody}</p>
        <p><Link href="/projects" className={link}>{t.ntcAreaWorksLink}</Link></p>
      </Card>
    </div>
  );
}
