/**
 * The plan catalogue shown on /pricing and /for-offices. The figures mirror docs/business/pricing.md and are
 * launch prices to test: change both together (tests/unit/sales-pages.test.tsx compares them).
 * Citizens never pay, and safety features are in every plan.
 */
export const BDT_PER_USD = 125;

/** What a plan can include. "core" is every office's work tools; the other two are paid modules. */
export const MODULES = ["core", "release11", "release2"] as const;
export type Module = (typeof MODULES)[number];

export const PLAN_KEYS = ["union", "municipal", "mp_office", "city", "utility"] as const;
export type PlanKey = (typeof PLAN_KEYS)[number];

export interface Plan {
  key: PlanKey;
  /** Monthly price in BDT: one figure, a range [from, to], or null while undecided. */
  bdt: readonly [number] | readonly [number, number] | null;
  modules: readonly Module[];
}

export const PLANS: readonly Plan[] = [
  { key: "union", bdt: [3000], modules: ["core"] },
  { key: "municipal", bdt: [15000], modules: ["core", "release11"] },
  { key: "mp_office", bdt: [20000], modules: ["core", "release11", "release2"] },
  { key: "city", bdt: [150000, 300000], modules: ["core", "release11", "release2"] },
  { key: "utility", bdt: null, modules: [] },
];

/** Extras sold on top of a plan. None has a price yet. */
export const ADDONS = ["setup", "training", "sms", "whatsapp", "survey", "print", "api", "dadu"] as const;
export type Addon = (typeof ADDONS)[number];

/** The paid features inside each module, named like the platform's feature flags (seeded into plan_features, migration 0140). */
export const MODULE_FEATURES = {
  release11: ["consultations", "priority_ranking", "surveys", "commitments"],
  release2: ["participatory_budgeting", "budget_transparency", "open_data", "rti_helper", "mp_records", "assisted_reporting", "regional_admin"],
} as const;
/** Add-ons that are a switch on a subscription. */
export const ADDON_FEATURES = ["helper", "open311_api"] as const;
export type PaidFeature = (typeof MODULE_FEATURES)[keyof typeof MODULE_FEATURES][number] | (typeof ADDON_FEATURES)[number];

export const toUsd = (bdt: number) => Math.round(bdt / BDT_PER_USD);
