/**
 * "Who funds us" (improvement plan row 12). TEAM: fill in the real facts here. Every `null` or empty list is shown on
 * /funding as "not published yet". Never put a guess here: only facts you can show a document for.
 *
 * Checklist before publishing:
 *  - org: legal name, registration type and number (e.g. RJSC / NGO Affairs Bureau), registered address.
 *  - sources: every grant, contract, donation or own-funds source, with amount, period and any conditions attached.
 *    Amounts as written in the agreement (e.g. "BDT 15,00,000"). Use `conditions` for strings attached, or "None".
 *  - accountsUrl: an https link to the latest yearly accounts (PDF), once there are any.
 *  - updated: the date this file was last checked (YYYY-MM-DD). Bump it on every change.
 */

export type FundingType = "grant" | "contract" | "donation" | "own" | "other";

/** One line of text in both languages. */
export interface Bi { bn: string; en: string }

export interface FundingSource {
  name: Bi;
  type: FundingType;
  /** As written in the agreement, e.g. "BDT 15,00,000" or "USD 20,000". null is shown as "not published". */
  amount: string | null;
  /** e.g. { bn: "২০২৭-২০২৮", en: "2027-2028" } */
  period: Bi;
  /** Strings attached, or "None". */
  conditions: Bi;
  /** Optional public https link to the agreement or announcement. */
  url?: string;
}

export interface Funding {
  org: { name: Bi; registration: Bi; address: Bi } | null;
  sources: FundingSource[];
  accountsUrl: string | null;
  /** YYYY-MM-DD, or null while nothing has been published. */
  updated: string | null;
}

export const FUNDING: Funding = {
  org: null,      // TEAM: e.g. { name: { bn: "…", en: "…" }, registration: { bn: "…", en: "RJSC C-12345" }, address: { bn: "…", en: "…" } }
  // The team's own answer, 11 December 2026: self-funded, no grants or sponsors. TEAM: add the amount if you want it shown.
  sources: [{
    name: { bn: "জনকথা দল", en: "The Jonokotha team" },
    type: "own",
    amount: null,
    period: { bn: "এখন", en: "Today" },
    conditions: { bn: "কোনো অনুদান বা স্পনসর নেই", en: "No grants, no sponsors" },
  }],
  accountsUrl: null,
  updated: "2026-12-11",
};

/** Only https links are printed (a typo must not become a javascript: or http link on a trust page). */
export const safeHttps = (u: string | null | undefined): string | null => {
  if (!u) return null;
  try { return new URL(u).protocol === "https:" ? u : null; } catch { return null; }
};
