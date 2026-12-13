import Link from "next/link";
import DemoToggle from "@/components/DemoToggle";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { demoOn } from "@/lib/demo-mode-server";
import { DEMO_FEATURES } from "@/lib/demo/features";
import { bi } from "@/lib/demo/util";
import type { Lang } from "@/lib/i18n";

const T = {
  title: bi("ডেমো", "Demo"),
  lead: bi("প্রতিটি সুবিধা উদাহরণ তথ্য দিয়ে চেষ্টা করে দেখুন। ডেমো চালু থাকলে কিছুই ডাটাবেসে জমা হয় না। অ্যাকাউন্ট লাগে না।", "Try every feature with example data. While demo is on, nothing is saved to the database. No account needed."),
  start: bi("ডেমো চালু করুন", "Start the demo"), stop: bi("ডেমো বন্ধ করুন", "Stop the demo"),
  on: bi("ডেমো চালু আছে।", "Demo is on."),
  off: bi("ডেমো বন্ধ।", "Demo is off."),
  list: bi("ডেমো তালিকা", "Demo list"),
  listNote: bi("নিচের লিংকগুলো ডেমো চালু থাকলে উদাহরণ তথ্য দেখায়।", "The links below show example data while demo is on."),
  tour: bi("ধাপে ধাপে ডেমো ভ্রমণ", "Guided demo tour"),
};

/** The only place where demo mode is switched on and off and where the demo list is (owner's decision). Works signed out. */
export default async function DemoSettings({ lang }: { lang: Lang }) {
  const on = await demoOn();
  const t = (b: { bn: string; en: string }) => b[lang];
  return (
    <Card as="section" id="demo" className="scroll-mt-24" title={t(T.title)}>
      <div className="mt-2 space-y-3">
        <p className="text-muted">{t(T.lead)}</p>
        <DemoToggle serverOn={on} labels={{ start: t(T.start), stop: t(T.stop), on: t(T.on), off: t(T.off) }} />
        <details>
          <summary className="inline-flex min-h-11 cursor-pointer items-center font-medium text-civic">{t(T.list)}</summary>
          <p className="text-sm text-muted">{t(T.listNote)}</p>
          <ul className="mt-2 grid gap-3 md:grid-cols-2">
            {DEMO_FEATURES.map((f) => (
              <li key={f.id} className="space-y-1 rounded-xl border border-line/40 p-3">
                <h3 className="font-semibold">{t(f.title)}</h3>
                <p className="text-sm text-muted">{t(f.tryIt)}</p>
                <div className="flex flex-wrap gap-2">
                  {f.links.map((l) => <Link key={l.href} href={l.href} prefetch={false} className={buttonClass({ variant: "secondary" })}>{t(l.label)}</Link>)}
                </div>
              </li>
            ))}
          </ul>
          <p className="mt-3"><Link href="/demo" className="inline-flex min-h-11 items-center font-medium text-civic underline underline-offset-4">{t(T.tour)}</Link></p>
        </details>
      </div>
    </Card>
  );
}
