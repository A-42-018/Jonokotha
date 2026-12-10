import { HelpIcon, type HelpIconName } from "./HelpParts";

export type TocItem = { id: string; title: string; icon: HelpIconName };

/** The contents list beside a long reading page. Wide screens only; on a phone the page is one short column. */
export default function ArticleToc({ label, items }: { label: string; items: TocItem[] }) {
  return (
    <nav aria-label={label} className="jk-toc hidden lg:sticky lg:top-24 lg:block">
      <p aria-hidden className="mb-2 px-3 text-sm text-muted">{label}</p>
      <ul className="space-y-1">
        {items.map((s) => (
          <li key={s.id}>
            <a href={`#${s.id}`} className="flex min-h-11 items-center gap-2 rounded-xl px-3 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
              <HelpIcon name={s.icon} />
              {s.title}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
