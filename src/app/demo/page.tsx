import Link from "next/link";
import DemoReplay from "@/components/demo/DemoReplay";
import DemoRoleEntry from "@/components/demo/DemoRoleEntry";
import DemoTour from "@/components/demo/DemoTour";
import { buttonClass } from "@/components/ui/Button";
import Card from "@/components/ui/Card";
import { demoEnabled } from "@/lib/demo";
import { bi } from "@/lib/demo/util";
import { dict, getLang } from "@/lib/i18n";

export const dynamic = "force-dynamic";

const T = {
  title: bi("ডেমো উদাহরণ", "Demo examples"),
  lead: bi("প্রতিটি সুবিধার জন্য নমুনা তথ্যসহ চেষ্টা করে দেখুন। সব উদাহরণ কোডে তৈরি; ডাটাবেস থেকে কিছু পড়া হয় না, ডাটাবেসে কিছু লেখাও হয় না।", "Try every feature with example data. Everything is made in code: nothing is read from the database and nothing is written to it."),
  settings: bi("সেটিংসে ডেমো চালু বা বন্ধ করুন", "Turn demo on or off in Settings"),
};

export default async function Demo() {
  const lang = await getLang();
  const d = dict[lang];
  const t = (b: { bn: string; en: string }) => b[lang];
  return (
    <div className="space-y-5">
      <div className="space-y-2">
        <h1 className="jk-h1">{t(T.title)}</h1>
        <p className="text-muted">{t(T.lead)}</p>
        <p><Link href="/settings#demo" className={buttonClass()}>{t(T.settings)}</Link></p>
      </div>
      <DemoTour t={d} lang={lang} />
      <DemoRoleEntry t={d} enabled={demoEnabled()} />
      <DemoReplay />
      <Card tone="info" title={d.dkKitTitle}>
        <p>{d.dkKitLead} <code>docs/aibc/demo-kit/</code></p>
        <p className="mt-1 text-sm text-muted">{d.dkKitNoVideo}</p>
      </Card>
    </div>
  );
}
