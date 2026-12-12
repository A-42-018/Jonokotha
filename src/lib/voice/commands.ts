import { FLAGS } from "../flags";
import { askedQuestion, contains, liveFlags, offered, type Flags, type Slug } from "../helper/navigate";
import { clean, normalize, tokens } from "../helper/normalize";
import type { Bi } from "../helper/types";

/**
 * Voice navigation on every page (the microphone button). Fixed rules, no model call, pure and testable.
 * It can only: open a page of a fixed table (the address is NEVER built from the person's words), go back, and scroll.
 * It can never submit, send, delete, approve, sign out or change anything: phrases that ask for that are refused, and there is no action that could do it.
 * Public and citizen pages only; staff, moderator, admin and developer pages are not in the table.
 */
export type VoiceSlug = Slug | "notices" | "login";
export type VoiceFlags = Flags & { notices: boolean };
export const liveVoiceFlags = (): VoiceFlags => ({ ...liveFlags(), notices: FLAGS.notices });

export interface VoicePage { slug: VoiceSlug; href: string; label: Bi; signedIn: boolean; aliases: string[] }
export type VoiceAction =
  | { kind: "open"; page: VoicePage }
  | { kind: "back" }
  | { kind: "scroll"; to: "up" | "down" | "top" }
  /** The words ask to send, delete, approve, sign out or change something. Nothing happens. */
  | { kind: "refused" }
  | { kind: "none" };

/** Extra ways to say each page of the helper table (English and Banglish). Both these and the person's words go through `canon`. */
const MORE: Partial<Record<VoiceSlug, string[]>> = {
  home: ["home", "home page", "homepage", "main page", "front page"],
  report: ["report a problem", "report problem", "new report", "সমস্যা জানান"],
  me: ["my reports", "my report", "my problems", "my complaints", "my account"],
  area: ["area", "my area"],
  ideaNew: ["new idea", "add idea", "add an idea", "share idea", "share an idea"],
  ask: ["ask mp", "ask my mp", "ask the mp", "ask a question", "mp ke proshno"],
  mp: ["my mp", "find my mp", "find the mp", "mp page"],
  settings: ["language", "change language", "dark mode"],
  help: ["help", "help me"],
  contact: ["contact us"],
  about: ["about", "about us", "about jonokotha"],
  privacy: ["privacy policy"],
  terms: ["terms and conditions"],
  accessibility: ["accessibility"],
  consultations: ["consultations", "consultation"],
  commitments: ["commitments", "promises"],
  priorities: ["priorities"],
  openData: ["open data"],
  mpRecords: ["mp records", "parliament records"],
  rti: ["right to information"],
  volunteer: ["volunteer", "volunteers"],
  transparency: ["transparency"],
  budgeting: ["participatory budgeting", "budget vote"],
};

/** Pages the voice button offers beyond the helper's table. */
const EXTRA: (VoicePage & { flag?: "notices" })[] = [
  { slug: "notices", href: "/notices", label: { bn: "নোটিশ", en: "notices" }, signedIn: false, flag: "notices", aliases: ["নোটিশ", "নোটিশ বোর্ড", "notice", "notices", "notice board"] },
  { slug: "login", href: "/login", label: { bn: "সাইন ইন পাতা", en: "the sign-in page" }, signedIn: false, aliases: ["লগইন", "সাইন ইন", "login", "log in", "sign in"] },
];

export function voicePages(flags: VoiceFlags): VoicePage[] {
  return [
    ...offered(flags).map((p) => ({ slug: p.slug, href: p.href, label: p.label, signedIn: !!p.signedIn, aliases: [...p.aliases, ...(MORE[p.slug] ?? [])] })),
    ...EXTRA.filter((p) => !p.flag || flags[p.flag]),
  ];
}

/** Banglish words the helper's table does not know, needed for spoken commands typed or heard in Latin letters. */
const VOICE_BANGLISH: Record<string, string> = {
  pol: "পোল", amar: "আমার", notun: "নতুন", prothom: "প্রথম", pata: "পাতা", patay: "পাতায়", proshno: "প্রশ্ন", empike: "এমপিকে", empir: "এমপির", janate: "জানাতে", janan: "জানান",
  niti: "নীতি", somporke: "সম্পর্কে", motamot: "মতামত", jonomot: "জনমত", ogradhikar: "অগ্রাধিকার", protisruti: "প্রতিশ্রুতি", sechasebok: "স্বেচ্ছাসেবক", shorto: "শর্ত", notis: "নোটিশ",
};

const FILLER = ["please", "pls", "plz", "the", "a", "an", "দয়া", "করে", "প্লিজ", "একটু", "ektu", "ekto", "now", "এখন"];
const canon = (text: string): string[] => {
  const ws = tokens(normalize(clean(text).replace(/[a-z]+/g, (w) => VOICE_BANGLISH[w] ?? w)));
  return ws.filter((w) => !FILLER_SET.has(w));
};
const FILLER_SET = new Set(FILLER.flatMap((w) => tokens(w)));
const set = (words: string) => new Set(words.split(" ").flatMap((w) => canon(w)));

/** Words that ask to go somewhere ("open …") or wish to do something ("… করতে চাই"): with one of these a page name may sit inside a longer sentence. */
const GO = set("ওপেন নিয়ে যাও যান চলো চলুন খোলো খুলো খুলুন দেখাও দেখান যেতে যাব যাই গিয়ে go open take show navigate visit view goto jao jan jabo kholo khulo khulun dekhao dekhan niye cholo cholun");
const WISH = set("চাই চাইছি করতে দিতে জানাতে করব want need wanna chai korte dite janate");
/** Words that may stand next to a bare page name ("polls page", "এমপির পাতা"). */
const BESIDE = set("page পাতা পাতায় পাতাটা পেজ পেজে টা টি এ e te ta my me i আমি আমাকে us to on in of");

/** Verbs that would change something. Matched on the words as heard and after the Banglish table. */
const DOES_EN = /\b(submit\w*|send|sending|delete\w*|remove|removing|erase|approve\w*|reject\w*|publish\w*|confirm\w*|withdraw|resolve\w*|reopen|assign|escalate|accept|decline|suspend|ban|pay|upvote|save|post)\b|\b(sign|log)(\s|-)?(me\s)?(out|off)\b|\b(close|mark)\b.{0,20}\b(case|report|issue|done|solved|resolved|fixed)\b|\bvote for\b|\bcast\b|\b(pathao|pathan|pathiye|joma|muche|muchun|mucho|batil|onumodon)\b/;
const DOES_BN = ["পাঠা", "পাঠি", "জমা", "সাবমিট", "মুছ", "মোছ", "ডিলিট", "ডিলেট", "বাতিল", "অনুমোদন", "প্রত্যাখ্যান", "লগআউট", "বেরিয়ে", "বেরিয়ে", "নিশ্চিত", "প্রকাশ", "পোস্ট", "সেভ", "সংরক্ষণ", "গ্রহণ"];
const DOES_BN_PHRASE = /(সাইন|লগ)\s*আউট|বের\s*হ|সরি?য়ে\s|সরাও|সরান|বন্ধ\s*কর|ভোট\s*(দাও|দিন)|সমাধান\s*(হয়েছে|কর|হলো)/;
/** "Don't …", "… না": the person said no, so nothing happens. */
const NOT = /\b(don['’]?t|do not|never|not|no|stop|cancel|nah|na|nai)\b/;
const NOT_BN = new Set(["না", "নাই", "নয়", "থাক", "থামো", "থামুন"].flatMap((w) => tokens(w.normalize("NFC"))));

/** Page commands. The whole sentence must be one of these (after politeness words), so "the drain goes down" never scrolls. */
const COMMANDS: [VoiceAction, string[]][] = [
  [{ kind: "back" }, ["back", "go back", "previous page", "go to previous page", "ব্যাক", "গো ব্যাক", "ফিরে যাও", "ফিরে যান", "ফিরে চলো", "পিছনে", "পেছনে", "পিছনে যাও", "পিছনে যান", "পেছনে যাও", "আগের পাতা", "আগের পাতায়", "আগের পাতায় যাও", "আগের পাতায় ফিরে যাও", "fire jao", "phire jao", "pichone jao", "pechone jao", "ager pata", "ager page", "ager patay jao", "ager page e jao", "back jao", "back koro"]],
  [{ kind: "scroll", to: "top" }, ["top", "go to top", "go top", "scroll to top", "back to top", "go back to top", "একদম উপরে", "একদম উপরে যাও", "সবার উপরে", "সবার উপরে যাও", "পাতার শুরুতে", "পাতার শুরুতে যাও", "শুরুতে যাও", "ekdom upore", "ekdom upore jao", "shurute jao", "top e jao"]],
  [{ kind: "scroll", to: "down" }, ["scroll down", "down", "page down", "go down", "move down", "নিচে", "নিচে যাও", "নিচে যান", "আরও নিচে", "আরও নিচে যাও", "নিচে নামো", "নিচে নামুন", "নিচে স্ক্রল", "নিচে স্ক্রল করো", "স্ক্রল ডাউন", "niche", "niche jao", "niche namo", "niche scroll koro"]],
  [{ kind: "scroll", to: "up" }, ["scroll up", "up", "page up", "go up", "move up", "উপরে", "ওপরে", "উপরে যাও", "ওপরে যাও", "উপরে যান", "উপরে উঠো", "উপরে ওঠো", "উপরে স্ক্রল করো", "স্ক্রল আপ", "upore", "upore jao", "opore jao", "upore scroll koro"]],
];
const COMMAND_BY_WORDS = new Map(COMMANDS.flatMap(([action, phrases]) => phrases.map((p) => [canon(p).join(" "), action] as const)));

export const MAX_HEARD = 200;

/** What the words ask for. Anything unsure is `none`: doing nothing is always safe. */
export function parseCommand(heard: string, flags: VoiceFlags): VoiceAction {
  const raw = clean(heard);
  if (!raw || raw.length > MAX_HEARD) return { kind: "none" };
  const ws = canon(raw);
  const joined = ws.join(" ");
  if (DOES_EN.test(raw) || DOES_BN_PHRASE.test(joined) || ws.some((w) => DOES_BN.some((d) => w.startsWith(tokens(d)[0])))) return { kind: "refused" };
  if (NOT.test(raw) || ws.some((w) => NOT_BN.has(w) || /(ওনা|বনা)$/.test(w))) return { kind: "none" };
  const command = COMMAND_BY_WORDS.get(joined);
  if (command) return command;
  if (askedQuestion(raw)) return { kind: "none" };

  let best: { page: VoicePage; alias: string[] }[] = [];
  for (const page of voicePages(flags)) {
    for (const a of page.aliases) {
      const alias = canon(a);
      if (!contains(ws, alias)) continue;
      const n = best[0]?.alias.length ?? 0;
      if (alias.length > n) best = [{ page, alias }];
      else if (alias.length === n && !best.some((b) => b.page.slug === page.slug)) best.push({ page, alias });
    }
  }
  if (best.length !== 1) return { kind: "none" };   // nothing, or two pages fit equally well
  const { page, alias } = best[0];
  const asked = ws.some((w) => GO.has(w) || WISH.has(w));
  const bare = ws.filter((w) => !BESIDE.has(w)).length <= alias.filter((w) => !BESIDE.has(w)).length;
  return asked || bare ? { kind: "open", page } : { kind: "none" };
}

/** Where an `open` action goes: the table's own path, through sign-in first when the page needs it. */
export function hrefFor(page: VoicePage, signedIn: boolean): string {
  return page.signedIn && !signedIn ? `/login?need=1&next=${encodeURIComponent(page.href)}` : page.href;
}
