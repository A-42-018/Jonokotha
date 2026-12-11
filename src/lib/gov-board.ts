/** The shapes of the public ministry pages (NT-M1). No server code. */
export interface BodyRow {
  slug: string; kind: string; level: string; parent_slug: string | null; name_bn: string; name_en: string; website_url: string | null;
  source_url: string | null; source_checked_at: string | null; is_demo: boolean;
}
export interface HolderRow {
  id: string; body_slug: string; name_bn: string; name_en: string; title: string; portfolio_note: string | null; representative_id: string | null;
  term_start: string; term_end: string | null; status: "published" | "ended"; source_url: string; source_checked_at: string; is_demo: boolean;
}
export interface BodyDetail {
  body: BodyRow;
  children: Pick<BodyRow, "slug" | "kind" | "name_bn" | "name_en">[];
  office_holders: { current: HolderRow[]; past: HolderRow[] };
  agencies: { key: string; name_bn: string; name_en: string; url: string | null }[];
}
/** A count of null means 1 to 4: the database does not give it. */
export interface GovStats {
  slug: string; as_of: string; months: number; is_demo: boolean;
  reports: { months: { month: string; reported: number | null; resolved: number | null }[]; hidden_cells: number; mapped_categories: number; median_days_to_resolve: number | null } | null;
  referrals: { stages: { stage: string; count: number | null }[]; hidden_cells: number; median_days_to_acknowledge: number | null };
  notices: { kind: string; count: number }[];
  projects: { by_status: { status: string; count: number }[]; delayed_milestones: number };
}
export interface DivisionStats { divisions: { division: string; reported: number }[]; hidden_cells: number }

export const BODY_TABS = ["feed", "stats", "structure", "people"] as const;
export type BodyTab = (typeof BODY_TABS)[number];
export const parseBodyTab = (v: string | string[] | undefined): BodyTab => {
  const s = Array.isArray(v) ? v[0] : v;
  return (BODY_TABS as readonly string[]).includes(s ?? "") ? (s as BodyTab) : "feed";
};
