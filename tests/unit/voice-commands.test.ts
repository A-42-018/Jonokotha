import { readdirSync, existsSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { hrefFor, parseCommand, voicePages, type VoiceFlags } from "@/lib/voice/commands";

const off: VoiceFlags = { consultations: false, commitments: false, priorities: false, budget: false, budgeting: false, openData: false, mpRecords: false, rti: false, assisted: false, notices: false };
const on: VoiceFlags = { consultations: true, commitments: true, priorities: true, budget: true, budgeting: true, openData: true, mpRecords: true, rti: true, assisted: true, notices: true };
/** The action as one short word: the page slug, "back", "up"/"down"/"top", "refused" or "none". */
const run = (t: string, f: VoiceFlags = on) => {
  const a = parseCommand(t, f);
  return a.kind === "open" ? a.page.slug : a.kind === "scroll" ? a.to : a.kind;
};

describe("opens a page from the fixed table", () => {
  it.each([
    // Bangla
    ["রিপোর্ট করতে চাই", "report"], ["সমস্যা জানাতে চাই", "report"], ["রিপোর্টের পাতায় নিয়ে যাও", "report"], ["পোল", "polls"], ["পোলের পাতা খোলো", "polls"], ["পোল দেখাও", "polls"],
    ["আমার রিপোর্ট", "me"], ["আমার সমস্যাগুলো দেখাও", "me"], ["এমপিকে প্রশ্ন করতে চাই", "ask"], ["আমার এমপি", "mp"], ["নতুন আইডিয়া দিতে চাই", "ideaNew"], ["আইডিয়া", "ideas"],
    ["প্রকল্প দেখাও", "projects"], ["প্রথম পাতায় যাও", "home"], ["সাহায্য", "help"], ["যোগাযোগের পাতা খোলো", "contact"], ["গোপনীয়তা নীতি খোলো", "privacy"], ["সেটিংস খোলো", "settings"],
    ["নোটিফিকেশন দেখাও", "notifications"], ["নোটিশ বোর্ড", "notices"], ["দয়া করে বাজেট দেখাও", "budget"], ["আমার এলাকা", "area"], ["স্বচ্ছতার পাতা", "transparency"],
    // Banglish
    ["ripor korte chai", "report"], ["somossa janate chai", "report"], ["amar report dekhao", "me"], ["pol kholo", "polls"], ["prokolpo dekhao", "projects"], ["amar elaka", "area"],
    ["notun idea dite chai", "ideaNew"], ["mp ke proshno korte chai", "ask"], ["setting e jao", "settings"], ["jogajog page e niye jao", "contact"],
    // English
    ["polls", "polls"], ["open polls", "polls"], ["take me to the report page", "report"], ["I want to report a problem", "report"], ["go home", "home"], ["home page", "home"],
    ["show my reports", "me"], ["find my mp", "mp"], ["ask my mp", "ask"], ["open the privacy policy", "privacy"], ["privacy", "privacy"], ["terms and conditions", "terms"],
    ["open settings", "settings"], ["change language", "settings"], ["help", "help"], ["open help", "help"], ["contact us", "contact"], ["about us", "about"],
    ["open mp records", "mpRecords"], ["show me open data", "openData"], ["right to information", "rti"], ["notice board", "notices"], ["please open projects", "projects"], ["sign in", "login"],
    ["ওপেন পোল", "polls"], ["Open polls.", "polls"], ["new idea", "ideaNew"], ["ideas page", "ideas"], ["show consultations", "consultations"], ["commitments", "commitments"], ["volunteer", "volunteer"], ["participatory budgeting", "budgeting"],
  ])("%s -> %s", (t, want) => expect(run(t)).toBe(want));
});

describe("page commands", () => {
  it.each([
    ["go back", "back"], ["গো ব্যাক", "back"], ["back", "back"], ["previous page", "back"], ["ফিরে যাও", "back"], ["পিছনে যাও", "back"], ["আগের পাতায় যাও", "back"], ["pichone jao", "back"], ["ager page e jao", "back"],
    ["scroll down", "down"], ["page down", "down"], ["নিচে যাও", "down"], ["নিচে নামো", "down"], ["niche jao", "down"], ["please scroll down", "down"],
    ["scroll up", "up"], ["উপরে যাও", "up"], ["ওপরে যাও", "up"], ["upore jao", "up"],
    ["go to top", "top"], ["scroll to the top", "top"], ["একদম উপরে যাও", "top"], ["shurute jao", "top"],
  ])("%s -> %s", (t, want) => expect(run(t)).toBe(want));
});

describe("never does anything that changes something", () => {
  it.each([
    "submit", "submit my report", "send report", "send it", "delete my account", "delete this report", "remove the photo", "approve", "approve this case", "reject it", "sign out", "log out", "logout", "sign me off please",
    "close the case", "mark it as resolved", "publish", "confirm", "post my idea", "vote for this", "pay now", "open settings and delete my account",
    "রিপোর্ট পাঠাও", "রিপোর্ট জমা দাও", "সাবমিট করো", "আমার অ্যাকাউন্ট মুছে ফেলো", "ডিলিট করো", "অনুমোদন দাও", "প্রত্যাখ্যান করো", "সাইন আউট", "লগ আউট করো", "লগআউট", "বের হয়ে যাও", "কেসটা বন্ধ করো", "ভোট দাও", "সমাধান হয়েছে",
    "report pathao", "joma dao", "account muche felo",
  ])("%s -> refused", (t) => expect(run(t)).toBe("refused"));
});

describe("does nothing when it is not sure", () => {
  it.each([
    "", "   ", "hello", "আজ আবহাওয়া ভালো", "the drain water goes down the road", "our road is broken near the school", "কাল রিপোর্টের কথা শুনলাম ভাই",
    "how do I report a problem", "what is the polls page", "রিপোর্ট কীভাবে করব?", "পোল কী?", "এমপি কে?", "where is the report page", "report kivabe korbo",
    "don't open polls", "do not go back", "পোলে যেও না", "রিপোর্ট করতে চাই না", "cancel", "stop", "থামো",
    "open the admin page", "office queue খোলো", "go to moderation", "open https://example.com", "open /admin", "take me to google", "javascript alert",
  ])("%s -> none", (t) => expect(run(t)).toBe("none"));

  it("very long input is ignored", () => expect(run(`open polls ${"x".repeat(300)}`)).toBe("none"));
});

describe("flags, sign-in and the table itself", () => {
  it("never offers a page whose flag is off", () => {
    for (const t of ["open notices", "বাজেট দেখাও", "তথ্য অধিকারের পাতায় যাও", "open data", "show consultations", "volunteer"]) expect(run(t, off)).toBe("none");
  });
  it("goes through sign-in first only when the page needs it", () => {
    const report = voicePages(off).find((p) => p.slug === "report")!;
    expect(hrefFor(report, false)).toBe("/login?need=1&next=%2Freport");
    expect(hrefFor(report, true)).toBe("/report");
    expect(hrefFor(voicePages(off).find((p) => p.slug === "polls")!, false)).toBe("/polls");
  });
  it("holds only fixed public paths that exist in the app", () => {
    for (const p of voicePages(on)) {
      expect(p.href).toMatch(/^\/[a-z0-9/-]*$/);
      expect(p.href).not.toMatch(/^\/(office|admin|dev|api|gov|publish|mfa)(\/|$)/);
      const dir = `src/app${p.href === "/" ? "" : p.href}`;
      expect(existsSync(dir) && readdirSync(dir).includes("page.tsx"), p.href).toBe(true);
    }
  });
});
