import { describe, expect, it } from "vitest";
import { liveOrder } from "@/components/ask/LiveQuestions";
import { parseAbout } from "@/lib/question-about-api";

/** P5-9: the order questions appear in at a meeting. */
const q = (question_ref: string, answered = false, at = "2026-12-11T10:00:00Z") => ({ question_ref, title: question_ref, status: "open", created_at: at, last_office_reply: answered ? "Yes." : null, last_office_reply_at: answered ? at : null });

describe("live questions", () => {
  it("puts unanswered questions first, most supported on top", () => {
    const supports = new Map([["b", { ref: "b", support_count: 9, has_supporters: true, mine: false }], ["c", { ref: "c", support_count: null, has_supporters: true, mine: false }]]);
    expect(liveOrder([q("a"), q("done", true), q("c"), q("b")], supports).map((r) => r.question_ref)).toEqual(["b", "c", "a", "done"]);
  });

  it("lets the question form be opened for a meeting", () => {
    expect(parseAbout("event:EV-2026-12")).toEqual({ kind: "event", ref: "EV-2026-12" });
  });
});
