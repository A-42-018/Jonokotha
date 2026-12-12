// Changes of 12 December 2026: the 16 features of branch finish-planned, now merged into main. Applied after the 11 December changes.
import "./update-2026-12-11.mjs";
import a from "./a.mjs"; import b from "./b.mjs"; import c from "./c.mjs"; import d from "./d.mjs";
import e from "./e.mjs"; import f from "./f.mjs"; import g from "./g.mjs";

const ALL = [a, b, c, d, e, f, g].flat();
const get = (id) => { const x = ALL.find((y) => y.id === id); if (!x) throw new Error("no entry " + id); return x; };
const addEv = (x, more) => { x.ev = x.ev ? x.ev + " · " + more : more; };
const MIG = (n) => [`The database change (migration ${n}) was applied to the live database on 12 December 2026. It has not been tried with real data yet.`,
  `ডাটাবেসের বদল (মাইগ্রেশন ${n.replace(/\d/g, (d) => "০১২৩৪৫৬৭৮৯"[d])}) ১২ ডিসেম্বর ২০২৬ তারিখে চালু ডাটাবেসে প্রয়োগ করা হয়েছে। আসল তথ্য দিয়ে এখনো চেষ্টা করা হয়নি।`];

/** Planned -> Built. */
function nowBuilt(id, ev, where, note) {
  const x = get(id);
  Object.assign(x, { st: "built", wp: "", ev, miss: null, note: note || null });
  if (where) x.where = where;
}
nowBuilt("a-example", "src/components/report/TryExample.tsx · tests/unit/report-example.test.tsx", "/report",
  ["Samples only fill the box; they are never saved as real reports.", "নমুনা শুধু ঘরটি ভরে; আসল অভিযোগ হিসেবে কখনো জমা হয় না।"]);
nowBuilt("b-strip", "src/components/notices/NoticeStrip.tsx · src/components/notices/NoticeStripView.tsx", "/, /area",
  ["It follows the reduced-motion setting and has a pause button. It shows notices only where the notices pages are switched on, and they are empty until real notices are added.", "এটি কম-নড়াচড়ার সেটিং মানে এবং থামানোর বোতাম আছে। নোটিশের পাতা চালু থাকলেই দেখায়, আর আসল নোটিশ যোগ না হওয়া পর্যন্ত ফাঁকা থাকে।"]);
nowBuilt("b-headline", "src/lib/issue-steps.ts · src/components/issue/IssueProgress.tsx · src/components/issue/IssueView.tsx", "",
  ["Each step is shown as done, current, pending, skipped or “not tracked here yet”, with a privacy line.", "প্রতিটি ধাপ সম্পন্ন, চলমান, অপেক্ষমাণ, বাদ বা “এখানে এখনো নজরে নেই” হিসেবে দেখায়, সঙ্গে গোপনীয়তার লাইন।"]);
nowBuilt("e-trustchip", "src/components/ui/TrustChip.tsx · src/lib/trust.ts · src/components/ui/TopNav.tsx", "/trust",
  ["The chip says “intact” only when a real check supports it.", "বাস্তব যাচাই না থাকলে চিপটি কখনো “অক্ষত” বলে না।"]);
nowBuilt("e-reviewlist", "src/lib/review-list.ts · src/components/ReportForm.tsx · tests/unit/review-list.test.tsx", "/report",
  ["“Needs your check” rows come first, “not checked” is grey and never green, and nothing is called safe.", "“আপনার দেখা দরকার” সারিগুলো আগে আসে, “যাচাই হয়নি” ধূসর থাকে, কোনো কিছুকে “নিরাপদ” বলা হয় না।"]);
nowBuilt("f-failstates", "src/components/ui/FailureNote.tsx · src/components/ui/RouteError.tsx · src/lib/failure.ts · src/app/error.tsx", "",
  ["Used on the report form and on page errors. Not every screen uses it yet.", "রিপোর্ট ফর্ম ও পাতার ত্রুটিতে ব্যবহৃত। সব পর্দায় এখনো নেই।"]);

/** Partial -> Built. */
{
  const x = get("a-letter"); addEv(x, "src/components/receipt/ReceiptView.tsx");
  Object.assign(x, { st: "built", miss: null, note: ["The citizen’s own receipt now has a print button; the printed page has no QR code.", "নাগরিকের নিজের রসিদে এখন ছাপার বোতাম আছে; ছাপা পাতায় কিউআর কোড নেই।"] });
}
Object.assign(get("e-trustpage"), { st: "built", ev: "src/app/trust/page.tsx · src/lib/trust.ts · src/app/privacy/page.tsx", where: "/trust", miss: null,
  note: ["Every claim on the page names the code or setting that backs it. The privacy, terms and impact documents are still drafts that counsel has not reviewed.", "পাতার প্রতিটি দাবির পাশে লেখা আছে কোন কোড বা সেটিং তা সমর্থন করে। গোপনীয়তা, শর্ত ও প্রভাব-নথি এখনো খসড়া, আইনজীবী দেখেননি।"] });
Object.assign(get("e-aiwording"), { st: "built", miss: null, note: ["Now on the themes, priority gauges, weekly brief and idea helper as well as the draft.", "এখন খসড়ার পাশাপাশি বিষয়বস্তু, অগ্রাধিকারের মিটার, সাপ্তাহিক সারাংশ ও প্রস্তাব-সহায়কেও আছে।"] });

/** Stays Partial, with a new reason. */
const part = (id, ev, miss, where) => { const x = get(id); if (ev) addEv(x, ev); x.miss = miss; if (where) x.where = where; };
{
  const x = get("a-ailabel"); Object.assign(x, { st: "partial", wp: "", ev: "src/components/ReportForm.tsx · src/lib/strings/finishPlanned.ts · tests/unit/draft-basis.test.ts",
    miss: ["The draft and voice screens say what the result is based on. How long voice and text are kept is not confirmed by the team, so the wording does not state it.", "খসড়া ও কণ্ঠের পর্দা বলে ফলটি কিসের ভিত্তিতে। কণ্ঠ ও লেখা কত দিন রাখা হয় তা দল নিশ্চিত করেনি, তাই লেখায় তা বলা হয়নি।"] });
}
part("c-journey", "src/components/office/ws/IdeaLinksOffice.tsx · supabase/migrations/0313_idea_links.sql", MIG("0313"));
part("c-meetings", "src/components/office/ws/EventOutcomeOffice.tsx · supabase/migrations/0314_event_outcomes.sql", [MIG("0314")[0] + " No real meeting has been entered.", MIG("0314")[1] + " কোনো আসল সভা তোলা হয়নি।"]);
part("d-nudge", "supabase/migrations/0315_office_nudges.sql · src/lib/jobs.ts", [MIG("0315")[0] + " It sends in-app reminders to office staff only: no email, push or SMS.", MIG("0315")[1] + " এটি শুধু অফিস-কর্মীদের অ্যাপের ভেতরে মনে করায়: ইমেইল, পুশ বা এসএমএস নেই।"]);
part("f-reader", "src/lib/plain/pages.ts · src/components/PlainSummary.tsx", ["Simple-words versions now exist for the report, tracking and privacy pages, and each says its Bangla wording awaits native review. No native Bangla reader or real readers have checked them yet (sign-off row 3.5).", "রিপোর্ট, অনুসরণ ও গোপনীয়তার পাতার সহজ-ভাষার সংস্করণ এখন আছে, আর প্রতিটিতে লেখা আছে বাংলা লেখা মাতৃভাষীর যাচাই বাকি। কোনো মাতৃভাষী বা আসল পাঠক এখনো দেখেননি (সাইন-অফ সারি ৩.৫)।"]);
part("f-toolbar", "", ["The toolbar now has a language switch. It has not been checked with a screen reader.", "টুলবারে এখন ভাষা বদলানোর বোতাম আছে। স্ক্রিন রিডারে এটি দেখা হয়নি।"]);
part("g-pilot", "src/lib/admin-pilot-api.ts", ["An administrator can now enter a hand-measured value as a draft; nothing is public until it is published. No real pilot has run, so there is no pilot data, no measured cost and no result.", "অ্যাডমিন এখন হাতে মাপা মান খসড়া হিসেবে লিখতে পারেন; প্রকাশ না করা পর্যন্ত কিছু প্রকাশ্য হয় না। কোনো আসল পাইলট চলেনি, তাই পাইলটের তথ্য, মাপা খরচ বা ফল নেই।"]);

/** Dadu's voice. */
{
  const x = get("f-dadu"); addEv(x, "src/lib/helper/azure-speech.ts · src/lib/tts.ts");
  x.note = [(x.note ? x.note[0] + " " : "") + "Its server voice now comes from ElevenLabs when configured (daily limit 1,000 characters), with Azure and then the browser voice as backups. No native Bangla speaker has listened to it yet.",
    (x.note ? x.note[1] + " " : "") + "এর সার্ভারের কণ্ঠ এখন সাজানো থাকলে ElevenLabs থেকে আসে (দিনে ১,০০০ অক্ষর সীমা), বিকল্প হিসেবে Azure ও পরে ব্রাউজারের কণ্ঠ। কোনো মাতৃভাষী বাংলা-ভাষী এখনো শোনেননি।"];
}
