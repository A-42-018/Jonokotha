import type { ReactNode } from "react";
import type { Dict } from "@/lib/i18n";

/**
 * Layout of one office case: the heading and the actions across the top, the work (report, replies, notes, history) on the left,
 * the AI help at the side. On phones the AI help follows the work, and jump links lead to the parts that must not be mixed up.
 */
export default function CaseFrame({ t, back, header, actions, aside, children }: {
  t: Dict;
  back?: ReactNode;
  header: ReactNode;
  actions: ReactNode;
  aside: ReactNode;
  children: ReactNode;
}) {
  const jump = "jk-sand flex min-h-11 items-center rounded-full px-4 text-sm font-semibold focus-visible:outline-2 focus-visible:outline-civic";
  return (
    <div className="space-y-4">
      {back}
      {header}
      <section aria-labelledby="act-h" className="jk-card space-y-2 rounded-2xl p-4">
        <h2 id="act-h" className="font-semibold">{t.ofActions}</h2>
        <p className="text-sm text-muted">{t.humanOnly}</p>
        {actions}
      </section>
      <nav aria-label={t.b6Jump} className="flex flex-wrap gap-2 lg:hidden">
        <a href="#case-reply" className={jump}>{t.b6JumpReply}</a>
        <a href="#case-notes" className={jump}>{t.b6JumpNote}</a>
        <a href="#case-ai" className={jump}>{t.b6JumpAi}</a>
      </nav>
      <div className="grid grid-cols-[minmax(0,1fr)] items-start gap-4 lg:grid-cols-[minmax(0,3fr)_minmax(0,2fr)] lg:gap-6">
        <div className="min-w-0 space-y-4">{children}</div>
        <div id="case-ai" className="min-w-0 scroll-mt-20 space-y-4">{aside}</div>
      </div>
    </div>
  );
}
