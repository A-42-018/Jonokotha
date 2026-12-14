import type { Metadata } from "next";
import Link from "next/link";
import { cache } from "react";
import DocsTools from "@/components/docs/DocsTools";
import Markup from "@/components/docs/Markup";
import { buttonClass } from "@/components/ui/Button";
import { stamp } from "@/lib/docs/present";
import { DOC_GROUPS, GROUP_LABEL } from "@/lib/docs/sections";
import type { DocsState, DocsView } from "@/lib/docs/types";
import { loadDocs } from "@/lib/docs/view";
import { sessionUser } from "@/lib/supabase/server";

/**
 * The live /docs page: pitch deck, technical whitepaper and live figures in one place, for judges and investors. The words come from
 * lib/docs/defaults.ts until an administrator publishes something else (/admin/docs); the figures and feature states are read from
 * the database on every visit. An administrator can close it or give it an opening period, and the database enforces that
 * (migration 0321). Written in English for the reviewers; the product itself is Bangla first.
 */
const load = cache(async (drafts: boolean): Promise<DocsView> => {
  const sb = process.env.NEXT_PUBLIC_SUPABASE_URL ? (await sessionUser()).sb : null;
  return loadDocs(sb, { drafts });
});

const DESCRIPTION = "Jonokotha (জনকথা): the pitch, the technical whitepaper and live figures on one page, for judges and investors.";

export async function generateMetadata(): Promise<Metadata> {
  const { state } = await load(false);
  return { title: "Jonokotha live docs", description: DESCRIPTION, ...(state.open ? {} : { robots: { index: false } }) };
}

const CLOSED: Record<Exclude<DocsState["reason"], "open">, (s: DocsState) => string> = {
  off: () => "The page is switched off at the moment.",
  not_yet: (s) => (s.opens_at ? `The page opens on ${stamp(s.opens_at)}.` : "The page has not opened yet."),
  ended: () => "The period for viewing this page has ended.",
  unavailable: () => "The page cannot be loaded right now. Please try again in a few minutes.",
};
const why = (s: DocsState) => (s.reason === "open" ? "" : CLOSED[s.reason](s));

const LINK = "inline-flex min-h-11 items-center text-civic underline";
const More = () => (
  <nav aria-label="More" className="jk-no-print flex flex-wrap gap-x-4">
    <Link href="/about" className={LINK}>About</Link>
    <Link href="/privacy" className={LINK}>Privacy</Link>
    <Link href="/accessibility" className={LINK}>Accessibility</Link>
  </nav>
);

export default async function DocsPage({ searchParams }: PageProps<"/docs">) {
  const drafts = (await searchParams).preview === "draft";
  const view = await load(drafts);
  const { state, sections } = view;

  if (!state.open && !view.admin) {
    return (
      <div lang="en" className="space-y-4">
        <h1 className="jk-h1">This page is not available</h1>
        <p>{why(state)}</p>
        <p><Link href="/" className={`${buttonClass()} !rounded-full`}>Go to the home page</Link></p>
        <More />
      </div>
    );
  }

  const groups = DOC_GROUPS.map((g) => ({ g, items: sections.filter((s) => s.group === g) })).filter((x) => x.items.length);
  const links = groups.map(({ g, items }) => (
    <div key={g} className="space-y-1">
      <p className="px-2 pt-2 text-xs font-bold uppercase tracking-wide text-muted">{GROUP_LABEL[g]}</p>
      <ol>
        {items.map((s) => (
          <li key={s.key} data-doc-nav={s.key} className="[@media_screen]:data-[miss]:hidden">
            <a href={`#${s.key}`} className="flex min-h-11 items-center rounded-xl px-2 text-sm font-medium text-civic hover:underline focus-visible:outline-2 focus-visible:outline-civic lg:min-h-9">{s.title}</a>
          </li>
        ))}
      </ol>
    </div>
  ));

  return (
    <div lang="en" className="jk-print-page space-y-4">
      {view.admin && (!state.open || drafts) && (
        <p role="status" className="jk-no-print rounded-2xl border border-amber bg-amber/10 p-3 text-sm">
          {!state.open && <><strong>Closed to the public.</strong> {why(state)} You see it because you are an administrator. </>}
          {drafts && <><strong>Preview:</strong> saved drafts are shown where there are any. </>}
          <Link href="/admin/docs" className="font-semibold text-civic underline">Manage this page</Link>
        </p>
      )}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <h1 className="jk-h1">Jonokotha live docs</h1>
        <a href="/api/health" className={`${buttonClass({ variant: "secondary" })} jk-no-print !rounded-full`}>Health check</a>
      </div>
      <p className="text-muted">
        Jonokotha (জনকথা) lets a citizen describe a local problem in Bangla and follow it to an outcome. AI drafts, people decide. This
        page is the pitch, the technical whitepaper and the live figures in one. It says what is built, what is switched off and what is
        only planned, and gives the numbers we measured together with their limits.
      </p>
      <DocsTools />

      <div className="grid grid-cols-[minmax(0,1fr)] gap-4 lg:grid-cols-[15rem_minmax(0,1fr)] lg:items-start">
        {/* Phones: a closed list that opens on a tap. Wide screens: a column that stays in view and scrolls on its own. */}
        <nav aria-label="Sections" className="jk-no-print lg:sticky lg:top-20">
          <details className="jk-card rounded-2xl p-3 lg:hidden">
            <summary className="flex min-h-11 cursor-pointer items-center px-2 font-semibold">Sections</summary>
            {links}
          </details>
          <div className="jk-card hidden max-h-[calc(100svh-6rem)] overflow-y-auto rounded-2xl p-3 lg:block">{links}</div>
        </nav>

        <div className="min-w-0 space-y-4">
          {groups.map(({ g, items }) => (
            <div key={g} className="space-y-4">
              <h2 className="jk-h2 pt-2">{GROUP_LABEL[g]}</h2>
              {items.map((s) => (
                <section key={s.key} id={s.key} data-doc-section={s.key} aria-labelledby={`${s.key}-h`}
                  className="jk-card scroll-mt-20 space-y-3 rounded-2xl p-4 sm:p-5 [@media_screen]:data-[miss]:hidden print:p-0 print:shadow-none">
                  <div className="flex items-start justify-between gap-2">
                    <h3 id={`${s.key}-h`} className="jk-h3">{s.title}{s.draft && <span className="jk-chip jk-chip-progress ms-2 rounded-full px-2 py-0.5 align-middle text-xs">Draft</span>}</h3>
                    <a href={`#${s.key}`} aria-label={`Link to ${s.title}`} className="jk-no-print grid h-11 w-11 shrink-0 place-items-center rounded-full text-muted hover:text-civic focus-visible:outline-2 focus-visible:outline-civic">#</a>
                  </div>
                  <Markup source={s.body} data={view} />
                  {s.updatedAt && !s.draft && <p className="text-xs text-muted">Updated {stamp(s.updatedAt)}</p>}
                </section>
              ))}
            </div>
          ))}
          <More />
        </div>
      </div>
    </div>
  );
}
