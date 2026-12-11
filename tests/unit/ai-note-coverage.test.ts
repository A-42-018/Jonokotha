import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";

/** e-aiwording: every screen that shows AI output to a person carries "a suggestion, not an official decision". */
const SCREENS = [
  "src/components/ReportForm.tsx",
  "src/components/office/Copilot.tsx",
  "src/components/office/TriagePanel.tsx",
  "src/components/themes/ThemesPublic.tsx",
  "src/components/themes/ThemesOffice.tsx",
  "src/components/office/ws/OfficeR11.tsx",
  "src/components/ideas/ClarityHelper.tsx",
];

describe("AI suggestion note", () => {
  it.each(SCREENS)("%s shows the note", (file) => {
    expect(readFileSync(file, "utf8")).toMatch(/<AiSuggestionNote\b/);
  });
});
