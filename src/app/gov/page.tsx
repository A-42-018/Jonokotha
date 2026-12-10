import type { Metadata } from "next";
import { BodyCard, LoadError } from "@/components/gov/parts";
import { buttonClass } from "@/components/ui/Button";
import EmptyState from "@/components/ui/EmptyState";
import { readBodies } from "@/lib/gov-public-api";
import { dict, getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";
export async function generateMetadata(): Promise<Metadata> {
  return { title: dict[await getLang()].gvpTitle };
}

export default async function GovDirectory({ searchParams }: PageProps<"/gov">) {
  const lang = await getLang(), t = dict[lang];
  const sp = await searchParams;
  const q = (typeof sp.q === "string" ? sp.q.trim().slice(0, 80) : "") || undefined;
  const read = await readBodies(q);
  return (
    <div className="mx-auto max-w-3xl space-y-4">
      <h1 className="jk-h1">{t.gvpTitle}</h1>
      <p className="text-muted">{t.gvpLead}</p>
      {read.kind === "planned" ? <EmptyState title={t.gvpPlannedTitle} body={t.gvpPlannedBody} /> : (
        <>
          <form action="/gov" method="get" className="flex flex-wrap items-end gap-2">
            <label className="min-w-0 flex-1"><span className="mb-1 block text-sm font-medium">{t.gvpSearch}</span>
              <input type="search" name="q" defaultValue={q ?? ""} maxLength={80} className="min-h-11 w-full rounded-xl border border-line bg-white px-3" />
            </label>
            <button type="submit" className={buttonClass({ variant: "secondary" })}>{t.gvpFind}</button>
          </form>
          {read.kind === "error" && <LoadError href="/gov" t={t} />}
          {read.kind === "ok" && (read.data.length === 0
            ? <EmptyState variant={q ? "noResults" : "empty"} title={q ? t.gvpNoMatch : t.gvpEmptyTitle} body={q ? undefined : t.gvpEmptyBody} />
            : <ul aria-label={t.gvpListAria} className="grid grid-cols-[minmax(0,1fr)] gap-3 sm:grid-cols-2">{read.data.map((b) => <BodyCard key={b.slug} b={b} t={t} lang={lang} />)}</ul>)}
        </>
      )}
    </div>
  );
}
