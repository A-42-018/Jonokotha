"use client";
import type { Dict } from "@/lib/i18n";
import { helpKeys } from "@/lib/report-help-client";
import Card from "../ui/Card";

/** "What helps the office", three short tips for the chosen type. Plain text, nothing to tick: the person writes it into the description. */
export default function HelpChecklist({ t, category }: { t: Dict; category?: string }) {
  if (!category) return null;
  return (
    <Card as="section" tone="info" className="space-y-1 text-sm" title={t.rfHelpTitle} headingAs="h3">
      <p className="text-muted">{t.rfHelpLead}</p>
      <ul className="list-disc space-y-1 ps-5">
        {helpKeys(category).map((k) => <li key={k}>{t[k] as string}</li>)}
      </ul>
    </Card>
  );
}
