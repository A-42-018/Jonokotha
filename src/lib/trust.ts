/**
 * The "Responsible AI and your data" page (e-trustpage) and the header trust chip (e-trustchip).
 * Every claim names where it can be checked: a file in the code, a database view, or a document in the repository. The tests open each file,
 * so a claim whose evidence has moved or gone fails the build instead of staying on the page.
 */
export interface TrustClaim {
  id: string;
  /** Key of the claim text in the strings (`fpTr_<id>`). */
  key: `fpTr_${string}`;
  /** Paths from the project root. Each must exist (tests/unit/trust.test.ts). */
  evidence: readonly string[];
}

export const TRUST_CLAIMS: readonly TrustClaim[] = [
  { id: "provider", key: "fpTr_provider", evidence: ["docs/aibc/data-sovereignty.md", "src/lib/ai/run.ts"] },
  { id: "redact", key: "fpTr_redact", evidence: ["src/lib/pii.ts", "tests/unit/pii.test.ts"] },
  { id: "photo", key: "fpTr_photo", evidence: ["docs/aibc/data-sovereignty.md", "src/lib/strings/legal.ts"] },
  { id: "decide", key: "fpTr_decide", evidence: ["src/components/ReportForm.tsx"] },
  { id: "approve", key: "fpTr_approve", evidence: ["supabase/migrations/0107_voice_theme_views.sql", "src/components/office/ws/OfficeR11.tsx"] },
  { id: "record", key: "fpTr_record", evidence: ["src/lib/ai/log.ts", "supabase/migrations/0004_schema_completion.sql"] },
  { id: "scores", key: "fpTr_scores", evidence: ["src/components/office/TriagePanel.tsx"] },
  { id: "training", key: "fpTr_training", evidence: ["docs/aibc/ai-usage.md"] },
  { id: "voice", key: "fpTr_voice", evidence: ["src/lib/speech.ts"] },
  { id: "rights", key: "fpTr_rights", evidence: ["src/components/me/DataRights.tsx"] },
  { id: "keep", key: "fpTr_keep", evidence: ["src/lib/strings/legal.ts"] },
];

/** A check of the report history that someone really ran: when, and whether every link matched. */
export interface HistoryCheck { at: string; matched: boolean }
export type HistoryState = "none" | "matched" | "mismatch";

/**
 * What the site may say about the history of reports. Only a real check gives a state other than "none", and only a check that matched may use
 * the word "intact". The daily fingerprints alone are not a check: they are what a checker compares against.
 */
export function historyState(check: HistoryCheck | null | undefined): HistoryState {
  if (!check || !check.at || Number.isNaN(Date.parse(check.at))) return "none";
  return check.matched ? "matched" : "mismatch";
}
