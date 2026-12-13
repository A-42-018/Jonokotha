// Sample government offices for demo mode (NT-M1). Everything is invented and says so: a "Sample Ministry", a sample person, a reserved test address and
// made-up figures. Nothing is read from or written to a database.
import { dayOf } from "./util";

const SRC = { source_url: "https://example.test/sample-list", source_checked_at: dayOf(0), is_demo: true };

export const DEMO_BODIES = [
  { slug: "sample-ministry", kind: "ministry", level: "national", parent_slug: null, name_bn: "কল্পনগর সেবা মন্ত্রণালয়", name_en: "Kolponagar Services Ministry", website_url: null, ...SRC },
  { slug: "sample-department", kind: "department", level: "national", parent_slug: "sample-ministry", name_bn: "কল্পনগর সেবা অধিদপ্তর", name_en: "Kolponagar Services Department", website_url: null, ...SRC },
];

export const DEMO_HOLDERS = [
  { id: "00000000-0000-4000-8000-000000000801", body_slug: "sample-ministry", name_bn: "কল্পনগরের দায়িত্বপ্রাপ্ত ব্যক্তি", name_en: "Kolponagar office holder", title: "minister", portfolio_note: null,
    representative_id: null, term_start: dayOf(-200), term_end: null, status: "published", ...SRC },
];

export const demoStats = (slug: string) => {
  const month = (back: number) => dayOf(-30 * back).slice(0, 7);
  return {
    slug, as_of: new Date().toISOString(), months: 3, is_demo: true,
    reports: { months: [{ month: month(2), reported: 12, resolved: 7 }, { month: month(1), reported: 9, resolved: null }, { month: month(0), reported: null, resolved: 0 }], hidden_cells: 2, mapped_categories: 1, median_days_to_resolve: 11.5 },
    referrals: { stages: [{ stage: "forwarded", count: 8 }, { stage: "received", count: null }, { stage: "officially_registered", count: 0 }], hidden_cells: 1, median_days_to_acknowledge: null },
    notices: [{ kind: "awareness", count: 1 }, { kind: "job_circular", count: 1 }],
    projects: { by_status: [{ status: "in_progress", count: 2 }], delayed_milestones: 1 },
  };
};
export const demoDivisions = () => ({ divisions: [{ division: "Kolponagar", reported: 18 }], hidden_cells: 1 });
