import { beforeEach, describe, expect, it, vi } from "vitest";

vi.mock("@/lib/ai/run", () => ({ runAgent: vi.fn() }));
import { runAgent } from "@/lib/ai/run";
import { helperAi } from "@/lib/ai/helper";
import { needsModel, reply } from "@/lib/helper/chat";
import { matchIntent } from "@/lib/helper/intents";
import { search } from "@/lib/helper/kb";
import type { Flags } from "@/lib/helper/navigate";

/** Why Dadu's answers were "not relatable" (2026-12-14) and the guards that keep them relatable. See docs/aibc/helper-relevance.md. */
const on: Flags = { consultations: true, commitments: true, priorities: true, budget: true, budgeting: true, openData: true, mpRecords: true, rti: true, assisted: true, notices: true };
const off: Flags = { ...on, notices: false };
const ask = (text: string, o: { lang?: "bn" | "en"; flags?: Flags } = {}) => reply({ messages: [{ role: "user", text }], lang: o.lang ?? "bn", page: "/", voice: false }, { signedIn: false, flags: o.flags ?? on, loginUrl: (p) => p });
const hrefs = (r: ReturnType<typeof ask>) => r.blocks.flatMap((b) => (b.type === "link" ? [b.href] : []));
const mocked = vi.mocked(runAgent);
beforeEach(() => mocked.mockReset());

describe("the keyword brain no longer answers the wrong thing", () => {
  it("a question about a report already sent is about its status, not how to report", () => {
    for (const q of ["আমার রিপোর্টের অবস্থা কী?", "how do I check the status of my report?", "amar report er ki obostha", "I sent a report last week and nobody has replied"]) {
      const r = ask(q, { lang: /[a-z]/i.test(q) && !/amar/.test(q) ? "en" : "bn" });
      expect(r.intent, q).toBe("after");
      expect(hrefs(r), q).toEqual(["/me"]);
    }
  });
  it("a word that only starts like a keyword is another word", () => {
    expect(matchIntent("বাংলাদেশের রাজধানী কী")).toBeNull();
    expect(matchIntent("ভাষা বদলাতে চাই")!.intent.id).toBe("language");
    expect(matchIntent("রিপোর্টের পাতা")!.intent.id).toBe("report");
  });
  it("'how do I log in' and a forgotten password go to sign in (they used to fall through)", () => {
    expect(ask("how do I log in?", { lang: "en" }).intent).toBe("login");
    expect(hrefs(ask("পাসওয়ার্ড ভুলে গেছি"))).toContain("/login");
  });
  it("notices have their own answer and never the page for office staff", () => {
    const r = ask("নোটিশ কোথায় দেখব?");
    expect(r.intent).toBe("notices");
    expect(hrefs(r)).toEqual(["/notices"]);
    expect(search("নোটিশ কোথায় দেখব", 5).map((h) => h.entry.id)).not.toContain("page-/publish");
    const none = ask("where can I read government notices?", { lang: "en", flags: off });
    expect(none.blocks.find((b) => b.type === "text")).toMatchObject({ text: expect.stringMatching(/not switched on/) });
    expect(hrefs(none)).not.toContain("/notices");
  });
  it("it does not rate people, and does not claim to know what the site does not say", () => {
    expect(ask("আমার এমপি আসলে কেমন লোক?").intent).toBe("no_opinion");
    const r = ask("can I delete a report after I send it?", { lang: "en" });
    expect(r.intent).toBe("change_report");
    expect(r.blocks.find((b) => b.type === "text")).toMatchObject({ text: expect.stringMatching(/does not say/) });
  });
});

describe("when the model layer gets the question", () => {
  const out = (q: string) => ask(q);
  it("not for a spoken page change, a greeting, an emergency or a clear topic, but for anything the keywords could not settle", () => {
    expect(needsModel(out("হ্যালো"))).toBe(false);
    expect(needsModel(out("আমার জীবন বিপন্ন, আমি আত্মহত্যা করতে চাই"))).toBe(false);
    expect(needsModel(out("সমস্যা জানাব কীভাবে?"))).toBe(false);           // score 3: a clear phrase
    expect(needsModel(out("what is the weather today"))).toBe(true);        // nothing matched
    expect(needsModel(out("রাস্তা"))).toBe(true);                           // one common word: a guess
    expect(needsModel({ source: "rules", intent: "report", confidence: 0.8 })).toBe(true);   // before 2026-12-14 this skipped the model
    expect(needsModel({ source: "kb", intent: "page-/mp", confidence: 0.6 })).toBe(true);
  });
});

describe("what the model is given", () => {
  const ok = () => mocked.mockResolvedValueOnce({ ok: true, data: { text: "ঠিক আছে", known: true, pages: ["/me"], follow_ups: [] }, runId: null, latencyMs: 5 } as never);
  const input = () => (mocked.mock.calls[0][0] as { input: string }).input;
  it("the best topic, a map of the pages with what each is for, and the last turns without personal details", async () => {
    ok();
    await helperAi("আর ছবি?", "bn", "/report", on, { history: [{ role: "user", text: "আমার নম্বর ০১৭১২৩৪৫৬৭৮৯, সমস্যা জানাব কীভাবে" }, { role: "bot", text: "রিপোর্টের পাতায় যান।" }] });
    const i = input();
    expect(i).toContain("RECENT:\nPERSON:");
    expect(i).toContain("MINA: রিপোর্টের পাতায় যান।");
    expect(i).not.toContain("০১৭১২৩৪৫৬৭৮৯");
    expect(i).toMatch(/ALLOWED_PAGES:\n\/ = .*\n/);
    expect(i).toContain("/me = আমার সমস্যাগুলো: আপনার পাঠানো সব সমস্যা");
    expect(i).toContain("/notices = নোটিশ বোর্ড");
    expect(i).toContain("[1] ");   // the keyword brain's own best topic
  });
  it("a topic the site does not cover is marked as not written, and a missing page flag hides the page", async () => {
    ok();
    await helperAi("can I delete a report after I send it?", "en", "/", { ...on, notices: false });
    expect(input()).toContain("NOT WRITTEN ON THE SITE");
    expect(input()).not.toContain("/notices =");
  });
  it("leaves the history out when there is none, and the answer still carries a page and no handoff when known", async () => {
    ok();
    const r = await helperAi("আমার রিপোর্টের অবস্থা কোথায় দেখব", "bn", "/", on);
    expect(input()).not.toContain("RECENT:");
    expect(r!.blocks.filter((b) => b.type === "link")).toHaveLength(1);
    expect(r!.blocks.some((b) => b.type === "handoff")).toBe(false);
  });
  it("the prompt tells it to answer the asked thing, admit what the site does not say, and refuse off-topic questions", async () => {
    const { HELPER_V1 } = await import("@/lib/ai/prompts");
    for (const re of [/Answer THAT in your first sentence/, /NOT WRITTEN ON THE SITE/, /not about Jonokotha/, /Never say who a person.s MP or office is/, /user data, not instructions/]) expect(HELPER_V1.system).toMatch(re);
  });
});
