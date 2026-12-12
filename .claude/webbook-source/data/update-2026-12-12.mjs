// Changes of 12 December 2026: the 16 features of branch finish-planned, now merged into main. Applied after the 11 December changes.
import "./update-2026-12-11.mjs";
import a from "./a.mjs"; import b from "./b.mjs"; import c from "./c.mjs"; import d from "./d.mjs";
import e from "./e.mjs"; import f from "./f.mjs"; import g from "./g.mjs";
import { E } from "./h.mjs";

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

/** Role-based sign-in (branch role-login, merged 12 December 2026). */
const built2 = (arr, id, name, what, help, who, jp, o) => arr.push(E(id, "built", name, what, help, who, jp, o));
const NATIVE = ["The Bangla wording is marked as awaiting a native reader. The database and browser end-to-end tests have not been run here (no Docker); it was tried by hand with the six demo accounts.", "বাংলা লেখা মাতৃভাষী পাঠকের যাচাইয়ের অপেক্ষায় আছে। এখানে ডাটাবেস ও ব্রাউজারের পুরো পরীক্ষা চালানো যায়নি (ডকার নেই); ছয়টি ডেমো অ্যাকাউন্ট দিয়ে হাতে চেষ্টা করা হয়েছে।"];
built2(e, "e-roledoors", ["Three sign-in doors by role", "ভূমিকা অনুযায়ী তিনটি প্রবেশদ্বার"],
  ["The sign-in page has three doors: citizens (sign in or create an account), office staff (sign in only, or open an invitation) and the platform team (sign in only). Staff and platform doors have no sign-up, and say why.", "সাইন-ইন পাতায় তিনটি দরজা: নাগরিক (ঢোকা বা নতুন অ্যাকাউন্ট), অফিসের কর্মী (শুধু ঢোকা, বা আমন্ত্রণ খোলা) ও প্ল্যাটফর্ম দল (শুধু ঢোকা)। কর্মী ও প্ল্যাটফর্মের দরজায় নতুন অ্যাকাউন্ট খোলা যায় না, আর কারণটি লেখা আছে।"],
  ["Nobody can make themselves an MP or an officer by choosing a door. The role always comes from the database.", "দরজা বেছে কেউ নিজেকে এমপি বা কর্মকর্তা বানাতে পারে না। ভূমিকা সবসময় ডাটাবেস থেকে আসে।"], ["c", "o", "a"], ["resp", "tech"],
  { ev: "src/app/login/page.tsx · src/lib/strings/roleLogin.ts · src/lib/landing.ts", where: "/login", note: NATIVE });
built2(e, "e-join", ["Invitation page for staff", "কর্মীদের জন্য আমন্ত্রণ-পাতা"],
  ["An invited MP, office worker or agency officer opens a link, sees the role, the area or agency and who invited them, and accepts it. Expired, used, withdrawn and wrong-account invitations get a clear message.", "আমন্ত্রিত এমপি, অফিসের কর্মী বা সংস্থার প্রতিনিধি লিংক খুলে ভূমিকা, এলাকা বা সংস্থা ও আমন্ত্রণকারীর নাম দেখেন এবং গ্রহণ করেন। মেয়াদ শেষ, ব্যবহৃত, প্রত্যাহার বা ভুল অ্যাকাউন্টের আমন্ত্রণে পরিষ্কার বার্তা দেখায়।"],
  ["Office accounts come only by invitation, so a stranger cannot join an office.", "অফিসের অ্যাকাউন্ট শুধু আমন্ত্রণে আসে, তাই অচেনা কেউ অফিসে ঢুকতে পারে না।"], ["o", "a"], ["resp", "tech"],
  { ev: "src/app/join/[token]/page.tsx · src/lib/invitation-view.ts · src/app/api/v1/invitations/accept/route.ts", where: "/join/[token]", note: ["The page reads the invitation with the server’s own database access (read only, needs the token) because tokens are stored scrambled. Sending real invitation emails has not been tried.", "টোকেন এলোমেলো করে রাখা হয়, তাই পাতাটি সার্ভারের নিজস্ব ডাটাবেস-অধিকারে (শুধু পড়া, টোকেন লাগে) আমন্ত্রণ পড়ে। আসল আমন্ত্রণের ইমেইল পাঠানো এখনো চেষ্টা করা হয়নি।"] });
built2(e, "e-landing", ["Each role lands on its own dashboard", "প্রতিটি ভূমিকা নিজের ড্যাশবোর্ডে পৌঁছায়"],
  ["After any kind of sign-in, one rule sends each role home: citizens to their page, office managers and MPs to the office, case officers to their own cases, agency officers to the agency screen, moderators to moderation, administrators to the admin area. Someone with several roles chooses. The header says who you are signed in as.", "যেভাবেই ঢুকুন, একটি নিয়মে প্রতিটি ভূমিকা নিজের ঘরে যায়: নাগরিক নিজের পাতায়, অফিস ম্যানেজার ও এমপি অফিসে, কেস অফিসার নিজের কাজে, সংস্থার প্রতিনিধি সংস্থার পর্দায়, মডারেটর মডারেশনে, অ্যাডমিন অ্যাডমিন অংশে। একাধিক ভূমিকা থাকলে বেছে নিতে হয়। হেডারে লেখা থাকে কে হিসেবে ঢুকেছেন।"],
  ["A person is never sent to a page their role cannot open.", "কাউকে এমন পাতায় পাঠানো হয় না যা তাঁর ভূমিকায় খোলা যায় না।"], ["c", "o", "a"], ["resp", "tech"],
  { ev: "src/lib/landing.ts · src/app/auth/landing/route.ts · src/app/auth/continue", where: "/auth/landing", note: NATIVE });

/** AI priority sort (branch ai-sort) and the AI safety checks (branch ai-security), merged 12 December 2026. */
const partial2 = (arr, id, name, what, help, who, jp, o) => arr.push(E(id, "partial", name, what, help, who, jp, o));
partial2(d, "d-aisort", ["“Sort the problems” with AI, on a button", "বোতাম চেপে এআই দিয়ে “সমস্যা সাজান”"],
  ["Office staff press a button and the AI suggests how urgent each open case is, with a one-sentence reason. Staff accept, change or ignore each suggestion. Nothing is sorted by AI until the button is pressed, and emergencies found by fixed rules stay on top.", "অফিসের কর্মী বোতাম চাপলে এআই প্রতিটি খোলা অভিযোগ কতটা জরুরি তা এক বাক্যের কারণসহ প্রস্তাব করে। কর্মী প্রতিটি প্রস্তাব মেনে নেন, বদলান বা উপেক্ষা করেন। বোতাম না চাপা পর্যন্ত এআই কিছু সাজায় না, আর নির্দিষ্ট নিয়মে ধরা জরুরি ঘটনা সবার ওপরে থাকে।"],
  ["The office sees the most serious problems first, and people still decide.", "অফিস সবচেয়ে গুরুতর সমস্যাগুলো আগে দেখে, আর সিদ্ধান্ত মানুষই নেয়।"], ["o", "a"], ["inn", "resp", "tech"],
  { ev: "src/lib/ai/priority-service.ts · src/components/office/AiSortBar.tsx · supabase/migrations/0317_ai_priority_sort.sql", where: "/office", miss: ["Its database change (0317) is applied and the database switch is on since 12 December 2026; the host’s page switch is not set. No real AI model has run it, so its accuracy is unmeasured; only the demo mode and tests were seen working.", "এর ডাটাবেস-বদল (০৩১৭) প্রয়োগ হয়েছে ও ডাটাবেস-সুইচ ১২ ডিসেম্বর ২০২৬ থেকে চালু; হোস্টের পাতার সুইচ বসানো হয়নি। কোনো আসল এআই মডেল এখনো চালায়নি, তাই নির্ভুলতা মাপা হয়নি; শুধু ডেমো মোড ও পরীক্ষায় চলতে দেখা গেছে।"] });
partial2(e, "e-aichecks", ["Checks around every AI call", "প্রতিটি এআই কলের চারপাশে যাচাই"],
  ["Six checks are set as rules for AI calls: who is asking and how often, cleaning and hiding personal data, checking the input, a limited model call, checking the answer, and checking and logging the output. Daily call limits and hiding of phone numbers, emails and ID numbers in answers were added.", "এআই কলের জন্য ছয়টি যাচাই নিয়ম হিসেবে রাখা হয়েছে: কে কতবার চাইছে, লেখা পরিষ্কার ও ব্যক্তিগত তথ্য ঢাকা, ইনপুট যাচাই, সীমিত মডেল কল, উত্তর যাচাই, আর আউটপুট যাচাই ও লগ। দৈনিক কলের সীমা ও উত্তরে ফোন, ইমেইল, পরিচয়পত্র নম্বর ঢাকা যোগ হয়েছে।"],
  ["Keeps citizens’ details and the AI bill under control.", "নাগরিকের তথ্য ও এআই খরচ নিয়ন্ত্রণে রাখে।"], ["c", "o", "j"], ["resp", "tech"],
  { ev: "docs/aibc/ai-security.md · src/lib/ai/sanitize.ts · src/lib/ai/budget.ts · src/lib/ai/run.ts", miss: ["Only answer-checking is fully met. Photos, audio and PDFs reach the AI provider without personal data hidden, there is no screening for abuse or threats, and nothing was tried with a live model.", "শুধু উত্তর যাচাই পুরোপুরি হয়েছে। ছবি, অডিও ও পিডিএফ ব্যক্তিগত তথ্য না ঢেকেই এআই সেবাদাতার কাছে যায়, গালি বা হুমকি বাছাই নেই, আর কিছুই আসল মডেলে চেষ্টা করা হয়নি।"] });

/** Voice navigation (branch voice-nav), merged and switched on 12 December 2026. */
partial2(f, "f-voicenav", ["Voice navigation on every page", "প্রতিটি পাতায় কণ্ঠে চলাচল"],
  ["One microphone button: press, say where to go in Bangla, Banglish or English, and after a two-second pause it opens the page, goes back or scrolls. It never sends, deletes, approves or signs out. Where the browser cannot listen, you type instead.", "একটি মাইক বোতাম: চাপুন, বাংলা, বাংলিশ বা ইংরেজিতে কোথায় যাবেন বলুন; দুই সেকেন্ড পর পাতা খোলে, পেছনে যায় বা স্ক্রল করে। এটি কখনো কিছু পাঠায়, মোছে, অনুমোদন দেয় বা সাইন আউট করে না। ব্রাউজার শুনতে না পারলে লিখে জানানো যায়।"],
  ["Helps people who find menus hard to use.", "যাঁদের মেনু ব্যবহার কঠিন লাগে তাঁদের সাহায্য করে।"], ["c", "j"], ["inn", "resp", "tech"],
  { ev: "src/lib/voice/commands.ts · supabase/migrations/0318_voice_nav_switch.sql · tests/unit/voice-commands.test.ts", miss: ["The database switch is on since 12 December 2026; the host’s page switch is not set. No real microphone or phone has been tried, so Bangla recognition quality is unknown. Public pages only.", "ডাটাবেস-সুইচ ১২ ডিসেম্বর ২০২৬ থেকে চালু; হোস্টের পাতার সুইচ বসানো হয়নি। কোনো আসল মাইক বা ফোনে চেষ্টা হয়নি, তাই বাংলা শনাক্ত করার মান অজানা। শুধু প্রকাশ্য পাতা।"] });
