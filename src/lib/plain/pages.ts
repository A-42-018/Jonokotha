/**
 * Simple-language versions of the pages that had none (WP 6). Each plain line lists the dictionary keys of the original lines it
 * summarises, so tests/unit/plain-language.test.ts can check every plain sentence against its originals in Bangla and English.
 */
export type PlainPage = "terms" | "about" | "accessibility" | "report" | "tracking" | "privacy";
export interface PlainLine { plain: string; from: string[] }

export const PLAIN_PAGES: Record<PlainPage, PlainLine[]> = {
  terms: [
    { plain: "plT1", from: ["tm1"] },
    { plain: "plT2", from: ["tm2"] },
    { plain: "plT3", from: ["tm3"] },
    { plain: "plT4", from: ["tm4"] },
    { plain: "plT5", from: ["tm5"] },
    { plain: "plT6", from: ["tm6"] },
    { plain: "plT7", from: ["tk1", "tk2"] },
  ],
  about: [
    { plain: "plA1", from: ["abLead"] },
    { plain: "plA2", from: ["abNot1"] },
    { plain: "plA3", from: ["abNot2", "abNot3"] },
    { plain: "plA4", from: ["abAi1", "abAi2"] },
    { plain: "plA5", from: ["abData1"] },
  ],
  accessibility: [
    { plain: "plX1", from: ["a11yStandard"] },
    { plain: "plX2", from: ["a11yDone2", "a11yDone7"] },
    { plain: "plX3", from: ["a11yOpen1"] },
    { plain: "plX4", from: ["a11yOpen5"] },
    { plain: "plX5", from: ["a11yTell"] },
  ],
  // Reporting, following a report and the privacy notice (webbook f-reader). Each line names the original lines it shortens, and the same test checks it.
  report: [
    { plain: "fpPlR1", from: ["hpHow1"] },
    { plain: "fpPlR2", from: ["hpSafety1"] },
    { plain: "fpPlR3", from: ["hpSafety3"] },
    { plain: "fpPlR4", from: ["pnSPaper"] },
    { plain: "fpPlR5", from: ["hpEmergencyBody"] },
  ],
  tracking: [
    { plain: "fpPlK1", from: ["hpHow3"] },
    { plain: "fpPlK2", from: ["ipNoReply"] },
    { plain: "fpPlK3", from: ["fpIsPrivacy"] },
    { plain: "fpPlK4", from: ["fpIsStepUntracked"] },
  ],
  privacy: [
    { plain: "fpPlP1", from: ["pnS1"] },
    { plain: "fpPlP2", from: ["pnS2"] },
    { plain: "fpPlP3", from: ["pnS3"] },
    { plain: "fpPlP4", from: ["pnSPaper"] },
    { plain: "fpPlP5", from: ["pnS4"] },
    { plain: "fpPlP6", from: ["pnS5"] },
    { plain: "fpPlP7", from: ["pnS6"] },
  ],
};
