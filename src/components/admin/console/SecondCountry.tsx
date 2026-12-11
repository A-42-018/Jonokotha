"use client";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";
import { WEST_BENGAL as C } from "@/lib/country/west-bengal";

/** The draft second-country pack as the adapter holds it, read from the adapter itself (nothing typed twice). Labelled as a draft; no control. */
export default function SecondCountry() {
  const t = useT();
  const lang = useLang();
  const rows: [string, string][] = [
    [t.scLocale, C.locales.join(", ")], [t.scCurrency, C.currency], [t.scDate, C.dateFormat], [t.scTz, C.timezone],
    [t.scLevels, C.adminLevels.map((l) => (lang === "bn" ? l.name_bn ?? l.name_en : l.name_en)).join(" > ")], [t.scChannels, C.notificationChannels.join(", ")],
    [t.scEmergency, Object.keys(C.emergencyNumbers).length ? JSON.stringify(C.emergencyNumbers) : t.scNone],
  ];
  return (
    <Card title={<span className="inline-flex flex-wrap items-center gap-2">{t.scTitle} <Badge tone="warning" icon="◇">{t.capPlanned}</Badge></span>} headingAs="h2">
      <p className="mb-3 text-muted">{t.scNote}</p>
      <dl className="grid gap-x-4 gap-y-1 md:grid-cols-[max-content_1fr]">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="font-medium">{k}</dt><dd>{v}</dd></div>)}
      </dl>
      <p className="mt-3 text-sm">{t.scNoActivate}</p>
    </Card>
  );
}
