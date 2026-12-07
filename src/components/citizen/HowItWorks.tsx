import Link from "next/link";
import type { ReactNode } from "react";
import { fmtNum } from "@/lib/format";
import type { Dict, Lang } from "@/lib/i18n";

const svg = (d: ReactNode) => <svg aria-hidden viewBox="0 0 24 24" className="size-6" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">{d}</svg>;

/**
 * "কীভাবে কাজ করে" (owner's design sheet, option 2): three steps on a stepper line inside one soft panel, with a "learn more" button.
 * Desktop: the steps run left to right on a line, the button sits at the end. Phones: the steps run down a vertical line.
 * It says what happens in general terms and promises no response time or outcome. The panel stays light in the dark theme,
 * so its text uses fixed dark colours rather than the theme-switched ones.
 */
export default function HowItWorks({ t, lang }: { t: Dict; lang: Lang }) {
  const steps = [
    [t.hmHow1, t.hmHow1Body, svg(<><path d="M3 11v2a1 1 0 0 0 1 1h2l5 4V6L6 10H4a1 1 0 0 0-1 1Z" /><path d="M15 9a4 4 0 0 1 0 6" /></>)],
    [t.hmHow2, t.hmHow2Body, svg(<><path d="m22 2-11 11" /><path d="M22 2 15 22l-4-9-9-4Z" /></>)],
    [t.hmHow3, t.hmHow3Body, svg(<><circle cx="12" cy="12" r="9" /><path d="m8 12 3 3 5-6" /></>)],
  ] as const;
  return (
    <section aria-labelledby="home-how" className="space-y-3 lg:space-y-4">
      <h2 id="home-how" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{t.hmHowTitle}</h2>
      <div className="flex flex-col gap-5 rounded-3xl bg-[#f1e7d4] p-5 sm:p-7 lg:flex-row lg:items-center lg:gap-8 lg:px-8 lg:py-7">
        <ol className="flex-1 lg:grid lg:grid-cols-3">
          {steps.map(([title, body, icon], i) => {
            const last = i === steps.length - 1;
            return (
              <li key={title} className="relative flex gap-4 pb-5 last:pb-0 lg:block lg:pb-0 lg:pe-6">
                {/* The connecting line: down to the next step on phones, across to it on desktop. */}
                {!last && <span aria-hidden className="absolute start-[1.1875rem] top-11 bottom-0 w-0.5 bg-[#006a4e]/40 lg:start-11 lg:end-0 lg:top-[1.1875rem] lg:bottom-auto lg:h-0.5 lg:w-auto" />}
                <span className="relative z-10 flex size-10 shrink-0 items-center justify-center rounded-full bg-[#006a4e] text-white ring-4 ring-[#f1e7d4]">{icon}</span>
                <span className="block space-y-0.5 lg:mt-3">
                  <span className="block text-[1.0625rem] font-semibold text-ink lg:text-lg">{fmtNum(i + 1, lang)}. {title}</span>
                  <span className="block text-[0.9375rem] leading-relaxed text-[#3b4a41]">{body}</span>
                </span>
              </li>
            );
          })}
        </ol>
        <Link href="/welcome" className="inline-flex min-h-12 w-fit shrink-0 items-center gap-2 self-start rounded-xl bg-[#006a4e] px-5 font-semibold text-white transition-colors hover:bg-[#005a42] focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-[#006a4e] lg:self-center">
          {t.hmHowCta}<span aria-hidden className="rtl:rotate-180">→</span>
        </Link>
      </div>
    </section>
  );
}
