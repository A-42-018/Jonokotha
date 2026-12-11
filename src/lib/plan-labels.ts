import type { Dict } from "@/lib/i18n";
import type { PaidFeature } from "@/lib/plans";

const KEYS: Record<PaidFeature, keyof Dict> = {
  consultations: "sxR11a", priority_ranking: "sxR11b", surveys: "sxR11c", commitments: "sxR11d",
  participatory_budgeting: "sxR2a", budget_transparency: "sxR2b", open_data: "sxR2c", rti_helper: "sxR2d", mp_records: "sxR2e", assisted_reporting: "sxR2f", regional_admin: "sxR2g",
  helper: "sxAdd_dadu", open311_api: "sxAdd_api",
};
/** The everyday name of a paid feature. An unknown one (added in the database later) is shown as it is. */
export const featureName = (t: Dict, f: PaidFeature) => (KEYS[f] ? (t[KEYS[f]] as string) : f);
