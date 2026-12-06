/**
 * Simple-language versions of the pages that had none (WP 6). Each plain line lists the dictionary keys of the original lines it
 * summarises, so tests/unit/plain-language.test.ts can check every plain sentence against its originals in Bangla and English.
 */
export type PlainPage = "terms" | "about" | "accessibility";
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
};
