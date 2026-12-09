import { readFileSync } from "node:fs";
import { describe, expect, test } from "vitest";
import {
  canMove, canonicalUrl, closingInstant, closingProblem, daysLeft, defaultExpiry, DEFAULT_EXPIRY_DAYS, domainAllowed, expiryDays, hostOf, isExpired, isPdfBytes, KIND_LABELS,
  noticeProblems, NOTICE_KINDS, NOTICE_ORIGINS, NOTICE_STATUSES, NOTICE_TOPICS, normalizeDigits, normalizeMemoNo, plainTextProblem, SCOPE_LEVELS, scopeProblem, TRANSITIONS, twoPersonOk,
} from "@/lib/notice-rules";

const SQL = readFileSync("supabase/migrations/0304_notices_core.sql", "utf8");
/** The quoted words of the first `... in (...)` or `array[...]` list that follows `marker` in the migration. */
const listAfter = (marker: string): string[] => {
  const at = SQL.indexOf(marker);
  expect(at, marker).toBeGreaterThan(-1);
  const rest = SQL.slice(at + marker.length);
  const m = /\(([^)]*)\)|\[([^\]]*)\]/.exec(rest);
  return [...(m?.[1] ?? m?.[2] ?? "").matchAll(/'([a-z_]+)'/g)].map((x) => x[1]);
};

describe("the lists equal the migration's check constraints", () => {
  test("kinds, origins, statuses, scopes and topics", () => {
    expect(NOTICE_KINDS).toEqual(listAfter("kind text not null default 'notice' check (kind in "));
    expect(NOTICE_ORIGINS).toEqual(listAfter("origin text not null check (origin in "));
    expect(NOTICE_STATUSES).toEqual(listAfter("status text not null default 'draft' check (status in "));
    expect(SCOPE_LEVELS).toEqual(listAfter("scope_level text not null default 'national' check (scope_level in "));
    expect([...NOTICE_TOPICS]).toEqual(listAfter("topics <@ array"));
  });
  test("the kind list in notice_apply and the expiry setting name the same kinds", () => {
    expect(listAfter("if v is null or v not in ")).toEqual([...NOTICE_KINDS]);
    const seed = /'notice_default_expiry_days', '(\{[^']*\})'::jsonb/.exec(SQL);
    expect(seed).not.toBeNull();
    expect(JSON.parse(seed![1])).toEqual(DEFAULT_EXPIRY_DAYS);
  });
  test("every kind has a Bangla and an English label, in plain words", () => {
    for (const k of NOTICE_KINDS) { expect(KIND_LABELS[k].bn.length, k).toBeGreaterThan(1); expect(KIND_LABELS[k].en.length, k).toBeGreaterThan(1); expect(KIND_LABELS[k].bn).not.toMatch(/[A-Za-z0-9]/); }
  });
});

describe("official domains", () => {
  const S = [".example.test"];
  test("a leading dot matches subdomains only; no dot matches the host and its subdomains", () => {
    expect(domainAllowed("https://fish.example.test/notice/1", S)).toBe(true);
    expect(domainAllowed("https://example.test/", S)).toBe(false);
    expect(domainAllowed("https://example.test/", ["example.test"])).toBe(true);
    expect(domainAllowed("https://a.b.example.test:8443/x?y=1#z", S)).toBe(true);
  });
  test("an empty list allows nothing", () => { expect(domainAllowed("https://fish.example.test/", [])).toBe(false); });
  test("look-alikes, user info, backslashes, trailing dots, plain http and odd schemes are refused", () => {
    for (const u of [
      "https://evil.test/https://fish.example.test/", "https://fish.example.test.evil.test/", "https://evil.test@fish.example.test/", "https://fish.example.test@evil.test/",
      "https://evil.test\\@fish.example.test/", "https://fish.example.test\\.evil.test/", "https://fish.example.test./", "http://fish.example.test/", "ftp://fish.example.test/",
      "https://fish.example.test:pw@evil.test/", "https://fish.example.test:443@evil.test/", "//fish.example.test/", "https://notexample.test/", "https:// fish.example.test/", "javascript:alert(1)", "",
    ]) expect(domainAllowed(u, S), u).toBe(false);
  });
  test("the host is case-insensitive", () => { expect(domainAllowed("HTTPS://FISH.EXAMPLE.TEST/A", S)).toBe(true); expect(hostOf("https://Fish.Example.test:443/x")).toBe("fish.example.test"); });
});

describe("canonical link (the database test notice_canonical_url reads the same cases)", () => {
  const CASES: [string, string | null][] = [
    ["https://Fish.Example.TEST/Notice/1/", "https://fish.example.test/Notice/1"],
    ["https://fish.example.test:443/a", "https://fish.example.test/a"],
    ["https://fish.example.test/a#top", "https://fish.example.test/a"],
    ["https://fish.example.test/a?utm_source=x&id=7&fbclid=abc", "https://fish.example.test/a?id=7"],
    ["https://fish.example.test/a?b=2&a=1", "https://fish.example.test/a?a=1&b=2"],
    ["https://fish.example.test/", "https://fish.example.test"],
    ["https://fish.example.test", "https://fish.example.test"],
    ["  https://fish.example.test/a  ", "https://fish.example.test/a"],
    ["http://fish.example.test/a", null],
    ["not a link", null],
  ];
  test.each(CASES)("%s", (input, want) => { expect(canonicalUrl(input)).toBe(want); });
  test("two spellings of one page agree", () => { expect(canonicalUrl("https://A.example.test/x/?utm_medium=y")).toBe(canonicalUrl("https://a.example.test/x")); });
  test("the migration lists the same tracking parameters", () => { for (const p of ["utm_", "fbclid", "gclid", "mc_cid", "mc_eid"]) expect(SQL).toContain(p); });
});

describe("text and numbers", () => {
  test("Bangla digits become ASCII digits in a memo number", () => {
    expect(normalizeDigits("৫৭.০১.০০০০.০১৮.২৩.০০৩.২৪-১২৩")).toBe("57.01.0000.018.23.003.24-123");
    expect(normalizeMemoNo("  ১২/৩  ")).toBe("12/3");
    expect(normalizeMemoNo("   ")).toBeNull();
    expect(normalizeMemoNo(null)).toBeNull();
  });
  test("HTML tags, control characters and long text are refused; plain symbols are fine", () => {
    expect(plainTextProblem("<script>alert(1)</script>", 100)).toBe("not_plain");
    expect(plainTextProblem("<b>x</b>", 100)).toBe("not_plain");
    expect(plainTextProblem("a\u0000b", 100)).toBe("not_plain");
    expect(plainTextProblem("x".repeat(11), 10)).toBe("too_long");
    expect(plainTextProblem("age < 5 years, price > 100 & more", 100)).toBeNull();
    expect(plainTextProblem("সাকার মাছ চাষে নিষেধাজ্ঞা", 100)).toBeNull();
  });
  test("the migration refuses the same text the screens do", () => { expect(SQL).toContain("'<[A-Za-z/!?]'"); });
});

describe("closing dates and expiry", () => {
  test("a plain day closes at the end of that day in the country's time zone", () => {
    expect(closingInstant("2026-12-30", "Asia/Dhaka")).toBe("2026-12-30T17:59:59.000Z");
    expect(closingInstant("2026-12-30", "UTC")).toBe("2026-12-30T23:59:59.000Z");
    expect(closingInstant("2026-12-30T09:30:00+06:00", "Asia/Dhaka")).toBe("2026-12-30T03:30:00.000Z");
    expect(closingInstant("2026-02-31", "UTC")).toBeNull();
    expect(closingInstant("soon", "UTC")).toBeNull();
  });
  test("the closing date is not before the issue date", () => {
    expect(closingProblem("2026-12-10", "2026-12-09")).toBe("closes_before_issue");
    expect(closingProblem("2026-12-10", "2026-12-10T05:00:00Z")).toBeNull();
    expect(closingProblem(null, "2026-12-09")).toBeNull();
  });
  test("expiry is the closing date, else the publishing time plus the days for the kind", () => {
    const at = "2026-12-10T00:00:00Z";
    expect(defaultExpiry({ kind: "tender", closesAt: "2026-12-20T10:00:00Z", publishedAt: at }).toISOString()).toBe("2026-12-20T10:00:00.000Z");
    expect(defaultExpiry({ kind: "event", publishedAt: at }).toISOString()).toBe("2026-12-17T00:00:00.000Z");
    expect(defaultExpiry({ kind: "gazette", publishedAt: at }).toISOString()).toBe("2027-12-10T00:00:00.000Z");
    expect(expiryDays("unknown_kind")).toBe(30);
    expect(expiryDays("tender", { default: 12 })).toBe(12);
    expect(expiryDays("tender", {})).toBe(30);
  });
  test("expired and days left are computed against a given clock", () => {
    const now = new Date("2026-12-10T12:00:00Z");
    expect(isExpired("2026-12-10T11:59:59Z", now)).toBe(true);
    expect(isExpired("2026-12-10T12:00:01Z", now)).toBe(false);
    expect(isExpired(null, now)).toBe(false);
    expect(daysLeft("2026-12-13T12:00:00Z", now)).toBe(3);
    expect(daysLeft("2026-12-10T18:00:00Z", now)).toBe(1);
    expect(daysLeft("2026-12-09T12:00:00Z", now)).toBe(-1);
    expect(daysLeft(null, now)).toBeNull();
  });
});

describe("scope", () => {
  const unit = (level: string) => ({ adminUnitId: "u1", adminUnitLevel: level });
  test("a national notice has no areas", () => { expect(scopeProblem("national", [])).toBeNull(); expect(scopeProblem("national", [unit("district")])).toBe("areas_not_allowed"); });
  test("any other scope needs areas of exactly that level", () => {
    expect(scopeProblem("district", [])).toBe("areas_missing");
    expect(scopeProblem("district", [unit("district"), unit("district")])).toBeNull();
    expect(scopeProblem("district", [unit("upazila")])).toBe("area_level");
    expect(scopeProblem("ward", [unit("ward")])).toBeNull();
  });
  test("a constituency scope names constituencies only, and a unit scope never does", () => {
    expect(scopeProblem("constituency", [{ constituencyId: "c1" }])).toBeNull();
    expect(scopeProblem("constituency", [unit("district")])).toBe("area_kind");
    expect(scopeProblem("district", [{ constituencyId: "c1" }])).toBe("area_kind");
    expect(scopeProblem("district", [{ adminUnitId: "u", constituencyId: "c" }])).toBe("area_kind");
  });
  test("at most 50 areas", () => { expect(scopeProblem("district", Array.from({ length: 51 }, () => unit("district")))).toBe("too_many_areas"); });
});

describe("noticeProblems (what a form marks before sending)", () => {
  const S = [".example.test"];
  const ok = { issuer: "m-fisheries", title_bn: "মাছ ধরার নিয়ম", summary_bn: "এই নোটিশে মাছ ধরার নতুন নিয়ম বলা হয়েছে।", scope_level: "national", origin: "office" as const };
  test("a complete office draft has nothing to fix", () => { expect(noticeProblems(ok, S)).toEqual([]); });
  test("each missing or bad field is named", () => {
    expect(noticeProblems({ ...ok, issuer: null }, S)).toContain("issuer");
    expect(noticeProblems({ ...ok, title_bn: "ab" }, S)).toContain("title_bn");
    expect(noticeProblems({ ...ok, summary_bn: "ছোট" }, S)).toContain("summary_bn");
    expect(noticeProblems({ ...ok, kind: "advert" }, S)).toContain("kind");
    expect(noticeProblems({ ...ok, topics: ["health", "nonsense"] }, S)).toContain("topics");
    expect(noticeProblems({ ...ok, title_bn: "<b>x</b> নোটিশ" }, S)).toContain("title_bn");
    expect(noticeProblems({ ...ok, issued_on: "2026-12-10", closes_at: "2026-12-01" }, S)).toContain("closes_at");
    expect(noticeProblems({ ...ok, scope_level: "district" }, S)).toContain("areas");
  });
  test("a link must be on the allowlist; collected and typed notices must have one", () => {
    expect(noticeProblems({ ...ok, source_url: "https://evil.test/x" }, S)).toContain("source_url");
    expect(noticeProblems({ ...ok, source_url: "https://a.example.test/x" }, S)).toEqual([]);
    expect(noticeProblems({ ...ok, origin: "admin" }, S)).toContain("source_url");
    expect(noticeProblems({ ...ok, origin: "collector" }, S)).toContain("source_url");
    expect(noticeProblems({ ...ok, origin: "admin", source_url: "https://a.example.test/x" }, S)).toEqual([]);
  });
  test("body text is for office posts only", () => {
    expect(noticeProblems({ ...ok, origin: "admin", source_url: "https://a.example.test/x", body_bn: "পুরো লেখা" }, S)).toContain("body");
    expect(noticeProblems({ ...ok, body_bn: "পুরো লেখা" }, S)).toEqual([]);
  });
});

describe("the state machine table", () => {
  test("every function of the machine is listed in docs/state-machine.md", () => {
    const doc = readFileSync("docs/state-machine.md", "utf8");
    for (const f of ["notice_save_draft", "notice_submit", "notice_return", "notice_publish", "notice_withdraw", "notice_correct", "notice_hide", "notice_unhide", "notice_review_collected"]) {
      expect(doc, f).toContain(f);
      expect(SQL, f).toContain(`function ${f}(`);
    }
  });
  test("what canMove allows is exactly the transitions", () => {
    expect(canMove("submit", "draft", "office")).toBe(true);
    expect(canMove("submit", "draft", "admin")).toBe(false);
    expect(canMove("submit", "published", "office")).toBe(false);
    expect(canMove("return", "submitted", "office")).toBe(true);
    expect(canMove("return", "draft", "office")).toBe(false);
    expect(canMove("publish", "submitted", "office")).toBe(true);
    expect(canMove("publish", "draft", "office")).toBe(true);
    expect(canMove("publish", "draft", "admin")).toBe(true);
    expect(canMove("publish", "collected", "collector")).toBe(false);   // a collected item is reviewed, not published
    expect(canMove("publish", "published", "office")).toBe(false);
    expect(canMove("withdraw", "published", "collector")).toBe(true);
    expect(canMove("withdraw", "draft", "office")).toBe(false);
    expect(canMove("withdraw", "withdrawn", "office")).toBe(false);
    expect(canMove("hide", "withdrawn", "office")).toBe(true);
    expect(canMove("hide", "draft", "office")).toBe(false);
    expect(canMove("unhide", "hidden", "office")).toBe(true);
    expect(canMove("unhide", "published", "office")).toBe(false);
  });
  test("every status is reachable and no transition leaves a status it cannot be in", () => {
    for (const list of Object.values(TRANSITIONS)) for (const t of list) { expect(NOTICE_STATUSES).toContain(t.from); expect(NOTICE_STATUSES).toContain(t.to); expect(t.from).not.toBe(t.to); }
    const fromHidden = Object.entries(TRANSITIONS).filter(([, l]) => l.some((t) => t.from === "hidden")).map(([k]) => k);
    expect(fromHidden).toEqual(["unhide"]);   // a hidden notice leaves that state only through unhide, to what it was
  });
  test("only administrators unhide; a plain editor never publishes", () => {
    expect(TRANSITIONS.unhide.every((t) => t.actors.length === 1 && t.actors[0] === "admin")).toBe(true);
    expect(TRANSITIONS.publish.every((t) => !t.actors.includes("editor"))).toBe(true);
  });
});

describe("the two-person rule", () => {
  test("the approver is none of the writers", () => {
    const people = { createdBy: "a", lastEditedBy: "b", submittedBy: "c" };
    expect(twoPersonOk("d", people, false)).toBe(true);
    for (const p of ["a", "b", "c"]) expect(twoPersonOk(p, people, false), p).toBe(false);
  });
  test("a body that may self-publish is not held to it; missing people never block", () => {
    expect(twoPersonOk("a", { createdBy: "a" }, true)).toBe(true);
    expect(twoPersonOk("a", { createdBy: null, lastEditedBy: undefined }, false)).toBe(true);
  });
  test("the migration has the same rule as a check constraint", () => {
    expect(SQL).toContain("approved_by <> created_by");
    expect(SQL).toContain("approved_by <> last_edited_by");
    expect(SQL).toContain("approved_by <> submitted_by");
  });
});

describe("PDF bytes", () => {
  const b = (s: string) => new TextEncoder().encode(s);
  test("only %PDF- at the very start passes", () => {
    expect(isPdfBytes(b("%PDF-1.7\n..."))).toBe(true);
    expect(isPdfBytes(b("<html><body>%PDF-1.7"))).toBe(false);
    expect(isPdfBytes(b(" %PDF-1.7"))).toBe(false);
    expect(isPdfBytes(b("%PDF"))).toBe(false);
    expect(isPdfBytes(new Uint8Array(0))).toBe(false);
  });
});
