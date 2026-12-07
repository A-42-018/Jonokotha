import Link from "next/link";
import { CATEGORIES, type Category } from "@/lib/categories";
import type { Dict } from "@/lib/i18n";

/** Pastel disc per category behind its picture (decoration only). */
export const TINT: Record<Category, string> = {
  roads: "bg-[#fde3cf]", drainage: "bg-[#f9d5cc]", water: "bg-[#d6ecf8]", electricity: "bg-[#fce9b8]", waste: "bg-[#d5edd9]", flooding: "bg-[#cfe3f5]",
  health: "bg-[#cdebe6]", education: "bg-[#fbefc2]", safety: "bg-[#e3daf3]", environment: "bg-[#dcefc9]", facilities: "bg-[#d3eef0]", other: "bg-[#eceae6]",
};

/**
 * "সমস্যার ধরন বাছুন" (owner's design sheet, option 2): the 12 report categories as clean white tiles, each with its picture on a
 * pastel disc, the name and an arrow. Each one opens the report page with that category already chosen. Plain links, so the home
 * page gains no client JavaScript. The disc keeps its pastel tint in the dark theme (the pictures are drawn for light).
 */
export default function CategoryGrid({ t }: { t: Dict }) {
  return (
    <section aria-labelledby="home-cats" className="space-y-3 lg:space-y-4">
      <div className="space-y-1">
        <h2 id="home-cats" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{t.hmCatsTitle}</h2>
        <p className="text-[0.9375rem] text-muted">{t.hmCatsHint}</p>
      </div>
      <ul className="grid grid-cols-2 gap-2.5 sm:grid-cols-3 lg:grid-cols-4 lg:gap-4 2xl:gap-5">
        {CATEGORIES.map((c) => (
          <li key={c}>
            <Link
              href={`/report?category=${c}`}
              className="jk-card group flex h-full min-h-[4.5rem] items-center gap-2.5 px-3 py-2.5 transition-[transform,box-shadow] hover:-translate-y-0.5 hover:shadow-[0_0_0_2px_var(--color-civic)] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:gap-3 sm:px-4 lg:min-h-24 lg:px-5"
            >
              <span aria-hidden className={`flex size-11 shrink-0 items-center justify-center rounded-full lg:size-14 ${TINT[c]}`}>
                {/* eslint-disable-next-line @next/next/no-img-element */}
                <img src={`/illustrations/home/cat-${c}.webp`} alt="" width={192} height={192} loading="lazy" decoding="async" className="jk-cat-pic size-8 lg:size-10" />
              </span>
              <span className="min-w-0 flex-1 text-[0.9375rem] font-semibold leading-snug text-foreground lg:text-[1.0625rem]">{t.cats[c]}</span>
              <span aria-hidden className="hidden text-lg leading-none text-civic transition-transform group-hover:translate-x-1 motion-reduce:transition-none sm:block rtl:rotate-180 rtl:group-hover:-translate-x-1">→</span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}
