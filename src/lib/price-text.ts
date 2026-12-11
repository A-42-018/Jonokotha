import type { Dict, Lang } from "@/lib/i18n";
import { toUsd, type Plan } from "@/lib/plans";

/** Money with grouping: lakh grouping in Bangla (১,৫০,০০০), thousands in English (150,000). */
export const money = (n: number, lang: Lang) => n.toLocaleString(lang === "bn" ? "bn-BD" : "en-US", { maximumFractionDigits: 0 });

/** The price of a plan as shown to people: BDT first, the USD equivalent beside it. */
export function priceText(plan: Plan, t: Pick<Dict, "sxPrAmount" | "sxPrRange" | "sxPrUsd" | "sxPrUsdRange" | "sxPrTbd">, lang: Lang): { bdt: string; usd: string | null } {
  if (!plan.bdt) return { bdt: t.sxPrTbd, usd: null };
  const [from, to] = plan.bdt;
  if (to === undefined) return { bdt: t.sxPrAmount.replace("{bdt}", money(from, lang)), usd: t.sxPrUsd.replace("{usd}", money(toUsd(from), lang)) };
  return {
    bdt: t.sxPrRange.replace("{from}", money(from, lang)).replace("{to}", money(to, lang)),
    usd: t.sxPrUsdRange.replace("{from}", money(toUsd(from), lang)).replace("{to}", money(toUsd(to), lang)),
  };
}
