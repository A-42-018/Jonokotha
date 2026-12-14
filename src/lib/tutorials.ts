import type { Lang } from "./i18n";

/**
 * The "learn Jonokotha" videos. They are our own files (public/illustrations/tutorials: one .mp4 and one .webp cover per video), so they play on
 * this site and nothing is asked from another company. The films speak Bangla and carry their own Bangla subtitles.
 * `paths`: the pages that show the "watch the video" button for it (a page under that path counts too; the longest match wins).
 */
export interface Tutorial { id: string; for: "citizen" | "office"; seconds: number; title: Record<Lang, string>; paths: string[] }

const v = (id: string, seconds: number, bn: string, en: string, paths: string[] = [], who: Tutorial["for"] = "citizen"): Tutorial => ({ id, for: who, seconds, title: { bn, en }, paths });

export const TUTORIALS: Tutorial[] = [
  v("report", 90, "সমস্যা জানানো", "Report a problem", ["/report"]),
  v("track", 63, "সমস্যার খোঁজ রাখা", "Follow your report", ["/me", "/issue"]),
  v("idea", 66, "আইডিয়া দেওয়া", "Share an idea", ["/ideas"]),
  v("ask-mp", 64, "এমপিকে প্রশ্ন করা", "Ask your MP", ["/ask"]),
  v("notices", 62, "সরকারি নোটিশ পড়া", "Read public notices", ["/notices"]),
  v("mina", 53, "মিনার সাহায্য নেওয়া", "Get help from Mina"),
  v("account", 64, "অ্যাকাউন্ট খোলা", "Open an account", ["/login"]),
  v("speak", 69, "মুখে বলে জানানো", "Report by speaking"),
  v("opinion", 71, "মতামত দেওয়া", "Give your opinion", ["/polls", "/priorities"]),
  v("projects", 73, "প্রকল্প আর বাজেট দেখা", "See projects and budgets", ["/projects", "/commitments", "/budget"]),
  v("information", 76, "তথ্য চেয়ে আবেদন", "Ask for public information", ["/rti"]),
  v("reading", 62, "পড়া আর শোনা সহজ করা", "Make reading and listening easier", ["/settings"]),
  v("send-work", 75, "প্রকৌশল অফিসে কাজ পাঠানো", "Send work to the engineer office", [], "office"),
  v("engineer", 77, "ইঞ্জিনিয়ার: কাজ নেওয়া থেকে জমা", "Engineer: from taking the work to handing it in", [], "office"),
];

export const TUTORIAL_TEXT = {
  bn: { watch: "ভিডিও দেখুন", play: "ভিডিও চালান", title: "ভিডিওতে শিখুন", lead: "ছোট ছোট ভিডিওতে ধাপে ধাপে দেখুন। একটি ভিডিও দেখতে প্রায় ৫ এমবি ডেটা লাগে।", office: "ভিডিওতে কাজ শিখুন", all: "সব ভিডিও দেখুন", time: "{m} মিনিট {s} সেকেন্ড", fail: "ভিডিওটি চালানো গেল না। ইন্টারনেট দেখে আবার চেষ্টা করুন।" },
  en: { watch: "Watch the video", play: "Play the video", title: "Learn with videos", lead: "Short videos that show each step, in Bangla. One video uses about 5 MB of data.", office: "Learn the work with videos", all: "See all videos", time: "{m} min {s} sec", fail: "The video did not play. Check your internet and try again." },
} as const satisfies Record<Lang, Record<string, string>>;

const DIR = "/illustrations/tutorials";
export const tutorialFile = (id: string) => `${DIR}/${id}.mp4`;
export const tutorialCover = (id: string) => `${DIR}/${id}.webp`;
export const tutorialById = (id: string): Tutorial | undefined => TUTORIALS.find((x) => x.id === id);

/** The video for a page, or undefined. "/ideas/ID-1" belongs to "/ideas"; "/ideasx" does not. */
export function tutorialFor(path: string): Tutorial | undefined {
  let best: Tutorial | undefined, len = 0;
  for (const x of TUTORIALS) for (const p of x.paths) if ((path === p || path.startsWith(`${p}/`)) && p.length > len) { best = x; len = p.length; }
  return best;
}
