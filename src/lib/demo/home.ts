import { IN_PROGRESS, RESOLVED, type HomeIdea, type HomeRep, type Snapshot } from "../home-data";
import type { MyReport } from "../my-reports";
import type { CaseRecord } from "../types";
import { demoCaseRecord, DEMO_CASES } from "./cases";
import { DEMO_IDEAS } from "./civic";
import { DEMO_REP_ID, demoRepDetail } from "./people";
import { ago, tx, type Lang } from "./util";

/** The home page in demo mode: every block comes from the sample records, so nothing is read from the database. */
export function demoHome(lang: Lang, days = 30) {
  const rows = DEMO_CASES.filter((c) => c.days <= days);
  const snapshot: Snapshot = {
    reported: rows.length,
    inProgress: rows.filter((c) => IN_PROGRESS.includes(c.detail)).length,
    resolved: rows.filter((c) => RESOLVED.includes(c.detail)).length,
    from: ago(days), to: ago(0), days,
  };
  const cases = DEMO_CASES.map((c) => demoCaseRecord(c.ref, lang)).filter((c): c is CaseRecord => !!c)
    .sort((a, b) => b.createdAt.localeCompare(a.createdAt));
  const ideas: HomeIdea[] = [...DEMO_IDEAS].sort((a, b) => b.support - a.support).slice(0, 3)
    .map((i) => ({ ref: i.ref, title: tx(i.title, lang), support_count: i.support, is_demo: true }));
  const r = demoRepDetail(lang);
  const rep: HomeRep = { id: DEMO_REP_ID, full_name: r.full_name, full_name_bn: r.full_name_bn, office_title: r.office_title, photo_path: null, source_url: r.source_url, verified_at: r.verified_at, is_demo: true };
  return { cases: cases.slice(0, 5), snapshot, ideas, rep, solved: DEMO_CASES.filter((c) => RESOLVED.includes(c.detail)).length };
}

/** The "My reports" list of the sample account shown on /me in demo mode. */
export const demoMyReports = (lang: Lang): MyReport[] =>
  DEMO_CASES.slice(0, 3).map((c) => {
    const r = demoCaseRecord(c.ref, lang)!;
    return { ref: r.ref, title: r.title, category: r.category, area: r.area ?? "", status: r.status, createdAt: r.createdAt };
  }).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
