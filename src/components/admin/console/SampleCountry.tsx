"use client";
import Badge from "@/components/ui/Badge";
import Card from "@/components/ui/Card";
import { useT } from "@/components/ui/useT";
import { SAMPLE_COUNTRY as C } from "@/lib/country/sample";

/** The sample country as the adapter holds it, read from the adapter itself (nothing typed twice). Labelled as a sample; no control. */
export default function SampleCountry() {
  const t = useT();
  const rows: [string, string][] = [
    [t.scLocale, C.locales.join(", ")], [t.scCurrency, C.currency], [t.scDate, C.dateFormat], [t.scTz, C.timezone],
    [t.scLevels, C.adminLevels.map((l) => l.name_en).join(" > ")], [t.scChannels, C.notificationChannels.join(", ")],
    [t.scEmergency, Object.keys(C.emergencyNumbers).length ? JSON.stringify(C.emergencyNumbers) : t.scNone],
  ];
  return (
    <Card title={<span className="inline-flex flex-wrap items-center gap-2">{t.scTitle} <Badge tone="warning" icon="◇">{t.capSample}</Badge></span>} headingAs="h2">
      <p className="mb-3 text-muted">{t.scNote}</p>
      <dl className="grid gap-x-4 gap-y-1 md:grid-cols-[max-content_1fr]">
        {rows.map(([k, v]) => <div key={k} className="contents"><dt className="font-medium">{k}</dt><dd dir="ltr" className="text-start">{v}</dd></div>)}
      </dl>
      <p className="mt-3 text-sm">{t.scNoActivate}</p>
    </Card>
  );
}
