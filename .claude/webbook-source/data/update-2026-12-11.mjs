// Changes of 11 December 2026, applied on top of the group files: corrections, entries that moved, and new entries.
// Import this file (for its side effect) anywhere the catalogue is read. It changes the group arrays in place.
import a from "./a.mjs"; import b from "./b.mjs"; import c from "./c.mjs"; import d from "./d.mjs";
import e from "./e.mjs"; import f from "./f.mjs"; import g from "./g.mjs";
import { E } from "./h.mjs";

const ALL = [a, b, c, d, e, f, g].flat();
const get = (id) => { const x = ALL.find((y) => y.id === id); if (!x) throw new Error("no entry " + id); return x; };
const set = (id, o) => Object.assign(get(id), o);
/** Replace one exact piece of text in `note` or `miss`, English and Bangla. Stops the build if the old text is gone. */
function swap(id, key, enOld, enNew, bnOld, bnNew) {
  const x = get(id), [en, bn] = x[key];
  if (!en.includes(enOld)) throw new Error(`${id}: English text not found: ${enOld}`);
  if (!bn.includes(bnOld)) throw new Error(`${id}: Bangla text not found: ${bnOld}`);
  x[key] = [en.replace(enOld, enNew), bn.replace(bnOld, bnNew)];
}

// 1. "Never run / never applied" is no longer true: the migrations are on the live database.
const EN = "Its database changes are applied to the live database, but it has not been tried there.";
const BN = "ডাটাবেসের বদলগুলো চালু ডাটাবেসে প্রয়োগ হয়েছে, কিন্তু সেখানে এটি পরখ করা হয়নি।";
swap("a-receipt", "note", "The database function has never been run, and no real QR scanner", EN + " No real QR scanner", "ডাটাবেসের ফাংশন কখনো চালানো হয়নি, আর কোনো আসল", BN + " কোনো আসল");
swap("a-similar", "note", "The matching function in the database has never been run (no database here); it is covered by a text check only.", EN, "ডাটাবেসের মেলানোর ফাংশন কখনো চালানো হয়নি (এখানে ডাটাবেস নেই); শুধু লেখা-পরীক্ষা আছে।", BN);
swap("a-expect", "note", "The database function has never been run here.", EN, "ডাটাবেসের ফাংশন এখানে কখনো চালানো হয়নি।", BN);
swap("b-whoopened", "note", "The migration has never been applied to a database.", EN, "মাইগ্রেশন কোনো ডাটাবেসে প্রয়োগ হয়নি।", BN);
for (const id of ["c-realanswer", "c-iask", "c-askproject", "d-gap", "d-recurring"]) swap(id, "note", "The database function has never been run.", EN, "ডাটাবেসের ফাংশন কখনো চালানো হয়নি।", BN);
swap("c-themes", "note", "The database part (tables, views, audited functions) has never been run.", EN, "ডাটাবেসের অংশ (টেবিল, ভিউ, নথিভুক্ত ফাংশন) কখনো চালানো হয়নি।", BN);
swap("d-sla", "note", "The queue-state database function (migration 0111) has never been run.", EN, "সারির অবস্থার ডাটাবেস-ফাংশন (মাইগ্রেশন ০১১১) কখনো চালানো হয়নি।", BN);
swap("d-team", "note", "The migration (0112) and its database test have never been run.", EN, "মাইগ্রেশন (০১১২) ও তার ডাটাবেস-পরীক্ষা কখনো চালানো হয়নি।", BN);
swap("d-shadow", "note", "The SQL and its database test have never been run.", EN, "SQL ও তার ডাটাবেস-পরীক্ষা কখনো চালানো হয়নি।", BN);
swap("d-map", "note", ", and the database part has never been run.", ". " + EN, ", আর ডাটাবেসের অংশ কখনো চালানো হয়নি।", "। " + BN);
swap("d-checklist", "note", "The database functions have never been run.", EN, "ডাটাবেসের ফাংশন কখনো চালানো হয়নি।", BN);
swap("d-photoflag", "note", "The migration has never been run.", EN, "মাইগ্রেশন কখনো চালানো হয়নি।", BN);
swap("e-audit", "note", "It has not been run against a database.", EN, "ডাটাবেসে এটি চালানো হয়নি।", BN);
swap("f-translit", "note", "The database part has never been run.", EN, "ডাটাবেসের অংশ কখনো চালানো হয়নি।", BN);
swap("d-liaison", "note", "The database test written for these screens has not been run.", "Database tests were reported as passing on a test database on 11 December; that run was not repeated for this book.", "এই পর্দাগুলোর জন্য লেখা ডাটাবেস-পরীক্ষা চালানো হয়নি।", "১১ ডিসেম্বর একটি পরীক্ষামূলক ডাটাবেসে ডাটাবেস-পরীক্ষাগুলো পাস করেছে বলে জানানো হয়েছে; এই বইয়ের জন্য তা আবার চালানো হয়নি।");
swap("d-batch", "note", "The database test has not been run.", "Database tests were reported as passing on a test database on 11 December; that run was not repeated for this book.", "ডাটাবেস-পরীক্ষা চালানো হয়নি।", "১১ ডিসেম্বর একটি পরীক্ষামূলক ডাটাবেসে ডাটাবেস-পরীক্ষাগুলো পাস করেছে বলে জানানো হয়েছে; এই বইয়ের জন্য তা আবার চালানো হয়নি।");

// 2. Other corrections.
const addNote = (id, en, bn) => { const x = get(id); x.note = x.note ? [x.note[0] + " " + en, x.note[1] + " " + bn] : [en, bn]; };
addNote("a-draft", "A second run on 11 December 2026 scored 95.8% (113 of 118). The draft now also says what it was based on.", "১১ ডিসেম্বর ২০২৬-এর দ্বিতীয় পরীক্ষায় ফল ৯৫.৮% (১১৮টির মধ্যে ১১৩টি)। খসড়া এখন কিসের ভিত্তিতে তৈরি তাও বলে।");
addNote("e-eval", "A second run on 11 December 2026 picked the right category in 95.8% (113 of 118).", "১১ ডিসেম্বর ২০২৬-এর দ্বিতীয় পরীক্ষায় ঠিক ধরন বেছেছে ৯৫.৮% (১১৮টির মধ্যে ১১৩টি)।");
set("a-video", { miss: ["It has not been tried with real phone cameras. The database changes are applied and resumable upload is switched on, but that upload has never been tried from a phone. How long evidence video is kept is not decided (counsel, sign-off row 2.8), and the screen says so.",
  "আসল ফোনের ক্যামেরায় এটি পরীক্ষা হয়নি। ডেটাবেসের বদল প্রয়োগ হয়েছে এবং থেমে-থেমে আপলোড চালু আছে, কিন্তু ফোন থেকে সেই আপলোড কখনো পরখ হয়নি। প্রমাণের ভিডিও কত দিন রাখা হবে তা ঠিক হয়নি (আইনজীবী, সাইন-অফ সারি ২.৮), আর পর্দা তা স্পষ্ট বলে।"] });
for (const id of ["c-notices", "c-listings", "c-areaboard", "c-ministries", "c-publish", "c-works"]) set(id, { miss: ["The database changes are applied and the database switch is on, but it is empty: no real office or official page has been connected, and it has been seen only with sample data. The page switch is not yet set on the host.",
  "ডেটাবেসের বদল প্রয়োগ হয়েছে এবং ডেটাবেস-সুইচ চালু, কিন্তু ভেতরে কিছু নেই: কোনো আসল দপ্তর বা সরকারি পাতা যুক্ত হয়নি, শুধু নমুনা তথ্য দিয়ে দেখা হয়েছে। হোস্টে পাতার সুইচ এখনো বসানো হয়নি।"] });
for (const id of ["c-mprecords", "c-budgeting"]) addNote(id, "It is switched on in the database but holds no records yet.", "ডাটাবেসে এটি চালু, কিন্তু এখনো কোনো তথ্য নেই।");
addNote("c-projects", "Published budget lines now show on the project page.", "প্রকাশিত বাজেটের লাইন এখন প্রকল্পের পাতায় দেখা যায়।");
set("d-announce", { note: ["Approval is done on the office approvals page.", "অনুমোদন দেওয়া হয় অফিসের অনুমোদন-পাতায়।"] });
swap("d-receipt", "miss", "no key is set up, and the switch is off.", "and no key is set up.", "কোনো চাবি বসানো নেই, আর সুইচ বন্ধ।", "আর কোনো চাবি বসানো নেই।");
set("e-chain", { st: "partial",
  miss: ["The database changes are applied and the chain started on 6 December, but no daily fingerprint had been recorded when last checked. Until it is published outside the database, the claim is “tamper-evident except against the database owner”.",
    "ডাটাবেসের বদল প্রয়োগ হয়েছে এবং চেইন ৬ ডিসেম্বর শুরু হয়েছে, কিন্তু শেষ দেখার সময় প্রতিদিনের কোনো ফিঙ্গারপ্রিন্ট জমা হয়নি। তা ডাটাবেসের বাইরে প্রকাশ না হওয়া পর্যন্ত দাবিটি “ডাটাবেসের মালিক ছাড়া অন্যের বদল ধরা পড়ে”।"],
  note: ["The checker is unit-tested: a changed, removed, added or reordered entry all fail. Entries from before the chain started are marked as such.", "যাচাই-প্রোগ্রাম ইউনিট-পরীক্ষিত: বদল, সরানো, যোগ ও ক্রম-বদল সবই ধরা পড়ে। চেইন শুরুর আগের লেখাগুলো সেভাবেই চিহ্নিত।"] });
set("e-safeapi", { miss: ["A shared rate limit is built, but the host setting that turns it on is not set. There has been no independent security test (sign-off group 5).", "সব সার্ভার মিলিয়ে হারের সীমা বানানো আছে, কিন্তু তা চালুর হোস্ট-সেটিং বসানো হয়নি। কোনো স্বাধীন নিরাপত্তা-পরীক্ষা হয়নি (সাইন-অফ গুচ্ছ ৫)।"] });
set("e-realrun", { miss: ["Real-model numbers were recorded from a run by hand on 11 December, but the scheduled run has never happened. It needs the deployed app, a model key and a spend cap (sign-off row 1.7).", "১১ ডিসেম্বর হাতে চালিয়ে আসল মডেলের সংখ্যা নথিভুক্ত হয়েছে, কিন্তু সময়সূচি ধরে চালানো কখনো হয়নি। এজন্য চালু অ্যাপ, মডেলের চাবি ও খরচের সীমা লাগে (সাইন-অফ সারি ১.৭)।"] });
addNote("f-dadu", "It can now also answer which office deals with a problem.", "কোন সমস্যা কোন দপ্তর দেখে, সে উত্তরও এখন দিতে পারে।");
swap("f-readaloud", "miss", "Off by default. ", "", "ডিফল্টে বন্ধ। ", "");
swap("f-channels", "miss", "Off by default. It needs", "The switches are on, but it needs", "ডিফল্টে বন্ধ। এর জন্য", "সুইচ চালু, কিন্তু এর জন্য");
set("f-toolbar", { miss: ["The toolbar has no language switch; the language choice is elsewhere. It has not been checked with a screen reader.", "টুলবারে ভাষা বদলানোর বোতাম নেই; ভাষার পছন্দ অন্য জায়গায়। স্ক্রিন রিডারে এটি দেখা হয়নি।"] });
set("g-open311", { note: ["It is switched on in the database. No outside system has connected to it.", "ডাটাবেসে এটি চালু। বাইরের কোনো ব্যবস্থা এখনো যুক্ত হয়নি।"] });
addNote("g-mcp", "There are now also servers for checking the case history, the knowledge graph and the analysis figures.", "অভিযোগের ইতিহাস যাচাই, জ্ঞান-গ্রাফ ও বিশ্লেষণের সংখ্যার জন্যও এখন আলাদা সার্ভার আছে।");
{
  const x = get("g-country");
  x.what = ["The code keeps country settings (language, area levels, agencies, legal texts) as data, and an admin panel holds readiness reviews, each cleared only with a document reference and a named outside reviewer. A draft pack for West Bengal shows how a second place would look; it is not switched on.",
    "কোড দেশের সেটিং (ভাষা, এলাকার স্তর, সংস্থা, আইনি লেখা) ডাটা হিসেবে রাখে, আর একটি অ্যাডমিন-অংশে প্রস্তুতি-পর্যালোচনা আছে, প্রতিটি নথির উল্লেখ ও বাইরের নামধারী পর্যালোচক ছাড়া পূরণ হয় না। পশ্চিমবঙ্গের একটি খসড়া প্যাক দেখায় দ্বিতীয় জায়গা কেমন হবে; এটি চালু করা হয়নি।"];
  x.ev = "src/lib/country/west-bengal.ts · src/components/admin/console/SecondCountry.tsx · tests/unit/second-country.test.tsx · docs/global-readiness.md";
  x.miss = ["No second country or state is in use, and the draft pack has not been reviewed by anyone from there.", "কোনো দ্বিতীয় দেশ বা রাজ্যে এটি ব্যবহার হচ্ছে না, আর সেখানকার কেউ খসড়া প্যাকটি দেখেননি।"];
}
set("g-submission", { miss: ["The online submission form is filled and saved. The team file is still not filled in, the demo video and interview evidence are for the team to supply, the privacy and legal documents are drafts, and the sign-off rows are empty.",
  "অনলাইন জমা-ফর্ম পূরণ ও সংরক্ষণ করা হয়েছে। দলের নথি এখনো পূরণ হয়নি, ডেমো ভিডিও ও সাক্ষাৎকারের প্রমাণ দলকে দিতে হবে, গোপনীয়তা ও আইনি নথি খসড়া, আর সাইন-অফ সারিগুলো খালি।"] });
set("g-health", { miss: ["No schedule has run live, and the live site is currently switched off.", "কোনো সময়সূচি আসলে চলেনি, আর চালু ওয়েবসাইট এখন বন্ধ আছে।"] });

// 3. Planned entries that now exist in part.
const part = (id, ev, miss) => set(id, { st: "partial", wp: "", ev, miss });
part("a-ailabel", "src/components/ReportForm.tsx · tests/unit/draft-basis.test.ts", ["The draft says what it was based on and when word rules made it. The voice screen wording is not done, and the team has not confirmed how long voice and text are kept.", "খসড়া বলে কিসের ভিত্তিতে তৈরি, আর কখন শব্দ-মেলানো পদ্ধতিতে। কণ্ঠের পর্দার লেখা বাকি, আর কণ্ঠ ও লেখা কত দিন রাখা হয় তা দল নিশ্চিত করেনি।"]);
part("c-meetings", "src/app/office/events/page.tsx · supabase/migrations/0306_mp_works.sql · supabase/migrations/0162_event_questions.sql", ["An office can publish a meeting and take live questions. Publishing what was decided is not built, and no real meeting has been entered.", "অফিস সভার খবর দিতে ও সরাসরি প্রশ্ন নিতে পারে। সিদ্ধান্ত প্রকাশের অংশ বানানো হয়নি, কোনো আসল সভাও তোলা হয়নি।"]);
part("g-hardening", "docs/aibc/hardening-report.md", ["A first pass is written up. There has been no load test and no independent security test.", "প্রথম দফার কাজ লেখা আছে। চাপ-পরীক্ষা ও স্বাধীন নিরাপত্তা-পরীক্ষা হয়নি।"]);
part("g-rehearsal", "docs/aibc/rehearsal.md", ["The rehearsal plan is written. Nobody has rehearsed it yet.", "মহড়ার পরিকল্পনা লেখা আছে। এখনো কেউ মহড়া দেননি।"]);
part("f-helperall", "src/app/layout.tsx · src/lib/flags-dadu.ts", ["The helper button is on every page, but its page switch is not set on the host.", "সহায়কের বোতাম সব পাতায় আছে, কিন্তু হোস্টে তার পাতার সুইচ বসানো হয়নি।"]);

// 4. New entries.
const built = (arr, id, name, what, help, who, jp, o) => arr.push(E(id, "built", name, what, help, who, jp, o));
const partial = (arr, id, name, what, help, who, jp, o) => arr.push(E(id, "partial", name, what, help, who, jp, o));

built(a, "a-paper", ["Photo of a written complaint", "হাতে লেখা অভিযোগের ছবি"], ["Take a photo of a complaint written on paper and the AI turns it into a draft to check.", "কাগজে লেখা অভিযোগের ছবি তুলুন; এআই তা থেকে খসড়া বানায়, আপনি দেখে নেন।"], ["Helps people who write on paper but do not type.", "যাঁরা কাগজে লেখেন কিন্তু ফোনে টাইপ করেন না, তাঁদের কাজে লাগে।"], ["c"], ["inn", "glob"],
  { ev: "src/components/report/PaperScan.tsx · src/app/api/v1/ai/read-paper/route.ts", where: "/report", note: ["The whole photo goes to an outside AI with nothing hidden, and the privacy notice says so. Tried once on printed Bangla, never on handwriting.", "পুরো ছবিটি কিছু না লুকিয়ে বাইরের এআই-র কাছে যায়, গোপনীয়তা-বিবরণে তা লেখা আছে। শুধু ছাপা বাংলায় একবার পরখ হয়েছে, হাতের লেখায় নয়।"] });
built(b, "b-results", ["Solved cases with before and after photos", "আগে-পরের ছবিসহ সমাধান হওয়া কাজ"], ["A public page counts solved problems and shows photos before and after the work.", "একটি প্রকাশ্য পাতা সমাধান হওয়া সমস্যার সংখ্যা ও কাজের আগে-পরের ছবি দেখায়।"], ["People can see that reporting leads to something.", "অভিযোগ করলে যে কাজ হয়, তা মানুষ দেখতে পান।"], ["c", "j"], ["biz", "resp"],
  { ev: "src/app/results/page.tsx · src/lib/results.ts", where: "/results", note: ["Sample items are labelled as samples.", "নমুনাগুলো নমুনা বলে চিহ্নিত।"] });
partial(b, "b-stillfixed", ["“Is it still fixed?” reminder", "“এখনো ঠিক আছে?” মনে করিয়ে দেওয়া"], ["Some time after a case is solved, the citizen is asked whether the fix has lasted.", "সমাধানের কিছুদিন পর নাগরিককে জিজ্ঞেস করা হয় কাজটি টিকেছে কি না।"], ["Catches repairs that fail early.", "যে মেরামত তাড়াতাড়ি নষ্ট হয়, তা ধরা পড়ে।"], ["c", "o"], ["resp"],
  { ev: "supabase/migrations/0160_fix_reminder.sql · src/lib/jobs.ts", miss: ["The daily job that sends it is not running.", "যে দৈনিক কাজটি এটি পাঠায়, তা চলছে না।"] });
built(c, "c-live", ["Live questions at a meeting", "সভায় সরাসরি প্রশ্ন"], ["People at a public meeting send questions from their phones to the meeting’s page.", "প্রকাশ্য সভায় উপস্থিত মানুষ ফোন থেকে সভার পাতায় প্রশ্ন পাঠান।"], ["Those who do not want to stand up can still ask.", "যাঁরা দাঁড়িয়ে বলতে চান না, তাঁরাও প্রশ্ন করতে পারেন।"], ["c", "o"], ["inn"],
  { ev: "src/app/live/[ref]/page.tsx · supabase/migrations/0162_event_questions.sql", note: ["Not used at a real meeting.", "কোনো আসল সভায় ব্যবহার হয়নি।"] });
built(c, "c-network", ["Who handles what", "কোন কাজ কে দেখে"], ["A picture of which public body deals with which kind of problem, with sources.", "কোন ধরনের সমস্যা কোন সরকারি দপ্তর দেখে, তার সূত্রসহ চিত্র।"], ["Shows where a problem should go.", "সমস্যা কোথায় যাওয়া উচিত, তা বোঝা যায়।"], ["c", "j"], ["inn", "glob"],
  { ev: "src/app/transparency/network/page.tsx · src/lib/network.ts", where: "/transparency/network", note: ["The office list covers Dhaka only.", "দপ্তরের তালিকায় শুধু ঢাকা আছে।"] });
built(c, "c-vision", ["The neighbourhood we want (3D)", "যে পাড়া আমরা চাই (ত্রিমাত্রিক)"], ["A 3D scene a visitor can look around, showing what a well-kept neighbourhood could be.", "ঘুরে দেখার মতো একটি ত্রিমাত্রিক দৃশ্য: যত্নে রাখা পাড়া কেমন হতে পারে।"], ["Explains the goal without long text.", "লম্বা লেখা ছাড়াই লক্ষ্যটি বোঝায়।"], ["c", "j"], ["inn"],
  { ev: "src/app/vision/page.tsx · src/components/vision/Neighbourhood.tsx", where: "/vision", note: ["An imagined scene, not a real place. Outside 3D models are credited.", "এটি কল্পিত দৃশ্য, আসল জায়গা নয়। বাইরের ত্রিমাত্রিক মডেলের কৃতিত্ব লেখা আছে।"] });
built(d, "d-disaster", ["Flood and cyclone mode", "বন্যা ও ঘূর্ণিঝড় মোড"], ["Staff can switch on an emergency mode for an area, which changes what citizens see.", "কর্মীরা কোনো এলাকার জন্য জরুরি মোড চালু করতে পারেন, তখন নাগরিকের পর্দা বদলায়।"], ["Puts urgent information first during a disaster.", "দুর্যোগের সময় জরুরি তথ্য আগে আসে।"], ["c", "o"], ["glob", "resp"],
  { ev: "src/lib/disaster.ts · supabase/migrations/0161_disaster_mode.sql", note: ["Switched on by hand; there are no automatic hazard alerts, and it has never been used.", "হাতে চালু করতে হয়; স্বয়ংক্রিয় দুর্যোগ-সতর্কতা নেই, আর কখনো ব্যবহার হয়নি।"] });
built(d, "d-reportcard", ["Area report card and QR poster", "এলাকার রিপোর্ট-কার্ড ও কিউআর পোস্টার"], ["A printable page of an area’s figures, and a poster with a QR code that opens the site.", "এলাকার হিসাবের ছাপার মতো পাতা, আর সাইট খোলার কিউআর কোডসহ পোস্টার।"], ["Reaches people who see paper, not websites.", "যাঁরা ওয়েবসাইট দেখেন না, কাগজ দেখেন, তাঁদের কাছে পৌঁছায়।"], ["c", "o"], ["biz", "glob"],
  { ev: "src/app/print/report-card/[key]/page.tsx · src/app/print/poster/[key]/page.tsx" });
built(d, "d-plans", ["Plans for each office", "প্রতিটি অফিসের প্যাকেজ"], ["Each office can be given a plan that says which tools it has.", "প্রতিটি অফিসকে একটি প্যাকেজ দেওয়া যায়, যাতে কোন সরঞ্জাম থাকবে তা ঠিক হয়।"], ["Shows how the service could pay for itself.", "সেবাটি কীভাবে নিজের খরচ তুলতে পারে তা দেখায়।"], ["o", "a"], ["biz"],
  { ev: "src/app/office/plan/page.tsx · src/app/admin/plans/page.tsx · supabase/migrations/0140_plans.sql", where: "/office/plan, /admin/plans", note: ["An office with no plan is not limited, and no office is charged.", "প্যাকেজ না থাকলে কোনো সীমা নেই, আর কোনো অফিসের কাছ থেকে টাকা নেওয়া হয় না।"] });
built(d, "d-usage", ["Monthly usage statement", "মাসিক ব্যবহারের হিসাব"], ["An office can see and print what it used in a month.", "অফিস মাসে কতটা ব্যবহার করল তা দেখতে ও ছাপতে পারে।"], ["Makes cost clear before any money is asked.", "টাকা চাওয়ার আগেই খরচ পরিষ্কার হয়।"], ["o"], ["biz"],
  { ev: "src/app/office/plan/statement/page.tsx · supabase/migrations/0143_office_usage.sql", note: ["It is a pro-forma; no payment is collected.", "এটি শুধু আনুমানিক হিসাব; কোনো টাকা নেওয়া হয় না।"] });
partial(d, "d-announcesms", ["Office announcements by SMS and WhatsApp", "এসএমএস ও হোয়াটসঅ্যাপে অফিসের ঘোষণা"], ["An office announcement can also go out as a message.", "অফিসের ঘোষণা বার্তা হিসেবেও পাঠানোর ব্যবস্থা।"], ["Reaches people without the app.", "যাঁদের অ্যাপ নেই, তাঁদের কাছে পৌঁছায়।"], ["c", "o"], ["glob"],
  { ev: "supabase/migrations/0147_announcement_channels.sql", miss: ["No provider account, so nothing has ever been sent.", "কোনো সেবাদাতার অ্যাকাউন্ট নেই, তাই কখনো কিছু পাঠানো হয়নি।"] });
partial(e, "e-malware", ["Malware scan of uploads", "আপলোড করা ফাইলে ক্ষতিকর কিছু আছে কি না দেখা"], ["Uploaded files can be checked by a virus scanner before others open them.", "অন্যরা খোলার আগে আপলোড করা ফাইল ভাইরাস-স্ক্যানারে পরীক্ষা করার ব্যবস্থা।"], ["Protects office staff.", "অফিসের কর্মীদের সুরক্ষা দেয়।"], ["o", "a"], ["tech", "resp"],
  { ev: "scripts/malware-scanner.mjs · docs/runbooks/malware-scanner.md", miss: ["No scanner is set up, so nothing is scanned.", "কোনো স্ক্যানার বসানো নেই, তাই কিছুই পরীক্ষা হয় না।"] });
built(e, "e-cheapfirst", ["Small model first, to save cost", "খরচ বাঁচাতে আগে ছোট মডেল"], ["A cheaper AI model drafts first; the stronger one is asked only when the draft looks doubtful.", "আগে সস্তা এআই-মডেল খসড়া করে; সন্দেহ হলে তবেই শক্তিশালী মডেল।"], ["Lowers the running cost.", "চালানোর খরচ কমায়।"], ["o", "j"], ["tech", "biz"],
  { ev: "src/lib/ai/cheap-first.ts · docs/aibc/token-savings.md", note: ["Switched off. On the test set it scored 94.9% against 95.8%, at about 44% of the cost.", "বন্ধ রাখা আছে। পরীক্ষায় ফল ৯৪.৯% বনাম ৯৫.৮%, খরচ প্রায় ৪৪%।"] });
built(e, "e-local", ["Local AI models compared", "নিজের কম্পিউটারে চলা মডেলের তুলনা"], ["Four small open models were run on the team’s own computer and scored on the same cases.", "চারটি ছোট উন্মুক্ত মডেল দলের নিজের কম্পিউটারে চালিয়ে একই নমুনায় মাপা হয়েছে।"], ["Shows what it would take to keep all text on an office’s own machine.", "সব লেখা অফিসের নিজের যন্ত্রে রাখতে কী লাগবে, তা বোঝা যায়।"], ["o", "j"], ["tech", "resp"],
  { ev: "docs/aibc/local-llm.md · src/lib/ai/ollama.ts", note: ["They scored 36% to 58%, below simple word rules (61%). The live site uses none of them.", "ফল ৩৬% থেকে ৫৮%, সহজ শব্দ-মেলানোর (৬১%) নিচে। চালু সাইটে এগুলোর কোনোটি নেই।"] });
built(e, "e-finetune", ["A small fine-tuned model", "ছোট একটি নিজে-শেখানো মডেল"], ["A small open model was further trained on invented examples to sort reports.", "অভিযোগ বাছাইয়ের জন্য বানানো উদাহরণ দিয়ে একটি ছোট উন্মুক্ত মডেলকে আরও শেখানো হয়েছে।"], ["Tells the team honestly that more real data is needed.", "আরও আসল তথ্য লাগবে, দল তা সৎভাবে জানতে পারে।"], ["j"], ["tech", "resp"],
  { ev: "docs/aibc/fine-tuning.md", note: ["67 of 118 right against 64 before; word rules get 72. It is not used.", "১১৮টির মধ্যে ৬৭টি ঠিক, আগে ছিল ৬৪; শব্দ-মেলানোয় ৭২। এটি ব্যবহার করা হয় না।"] });
built(f, "f-graphhelp", ["The helper names the office for a problem", "সহায়ক বলে দেয় কোন দপ্তরে যাবে"], ["Ask the helper who deals with a problem; it looks the office up in a small map of problems and offices.", "কোন সমস্যা কে দেখে জিজ্ঞেস করলে সহায়ক সমস্যা ও দপ্তরের ছোট মানচিত্র থেকে খুঁজে বলে।"], ["People learn where to go in one question.", "এক প্রশ্নেই জানা যায় কোথায় যেতে হবে।"], ["c"], ["inn"],
  { ev: "src/lib/helper/offices.ts · docs/aibc/graph-rag.md", note: ["Right office in 16 of 24 test questions. Dhaka only.", "২৪টি পরীক্ষার প্রশ্নের ১৬টিতে ঠিক দপ্তর। শুধু ঢাকা।"] });
built(g, "g-widget", ["Area box for other websites", "অন্য ওয়েবসাইটে বসানোর এলাকা-বাক্স"], ["Another website can show an area’s figures in a small box.", "অন্য ওয়েবসাইট একটি ছোট বাক্সে এলাকার হিসাব দেখাতে পারে।"], ["News sites and local groups can share the figures.", "সংবাদ-সাইট ও স্থানীয় দল হিসাবটি ছড়াতে পারে।"], ["j"], ["glob"],
  { ev: "src/app/embed/[key]/route.ts · docs/widget.md" });
built(g, "g-pricing", ["Pricing, For offices and pilot request", "মূল্য, অফিসের জন্য পাতা ও পাইলটের আবেদন"], ["Pages that explain what an office would pay and let it ask for a pilot. Citizens pay nothing.", "অফিস কত দেবে তা বোঝানো ও পাইলট চাওয়ার পাতা। নাগরিকের কোনো খরচ নেই।"], ["Shows the path to a first customer.", "প্রথম গ্রাহক পাওয়ার পথ দেখায়।"], ["o", "j"], ["biz"],
  { ev: "src/app/pricing/page.tsx · src/app/for-offices/page.tsx", where: "/pricing, /for-offices", note: ["The prices are still to be tested; no office pays today.", "দামগুলো এখনো যাচাই হয়নি; আজ কোনো অফিস টাকা দেয় না।"] });
built(g, "g-funding", ["Who funds us", "আমাদের টাকা কোথা থেকে আসে"], ["A public page says where the money comes from and what is not accepted.", "টাকা কোথা থেকে আসে ও কী নেওয়া হয় না, তা প্রকাশ্য পাতায় লেখা।"], ["Builds trust that no party pays for it.", "কোনো দল যে টাকা দেয় না, সেই আস্থা তৈরি করে।"], ["c", "j"], ["biz", "resp"],
  { ev: "src/app/funding/page.tsx · src/lib/funding.ts", where: "/funding", note: ["The team funds the work itself. No accounts are published.", "দল নিজের টাকায় চালায়। কোনো হিসাব প্রকাশ হয়নি।"] });
built(g, "g-agents", ["The office assistant built four ways", "অফিস-সহকারী চারভাবে বানিয়ে তুলনা"], ["The same case assistant was built with four agent toolkits and compared.", "একই সহকারী চারটি এজেন্ট-সরঞ্জামে বানিয়ে তুলনা করা হয়েছে।"], ["Shows the choice was measured, not guessed.", "বাছাইটি আন্দাজে নয়, মেপে করা।"], ["j"], ["tech"],
  { ev: "docs/aibc/agent-frameworks.md · agents/ts/langgraph.ts", note: ["On invented cases the four came out about equal. They are experiments, not part of the site.", "বানানো নমুনায় চারটি প্রায় সমান। এগুলো পরীক্ষা, সাইটের অংশ নয়।"] });
built(g, "g-lakehouse", ["Analysis store of public counts", "প্রকাশ্য সংখ্যার বিশ্লেষণ-ভান্ডার"], ["Public counts are copied into a separate store that keeps earlier versions for study.", "প্রকাশ্য সংখ্যা আলাদা ভান্ডারে তোলা হয়, আগের সংস্করণও থাকে।"], ["Trends can be studied without touching the live data.", "চালু তথ্যে হাত না দিয়েই ধারা দেখা যায়।"], ["j"], ["tech"],
  { ev: "docs/aibc/warehouse.md · scripts/warehouse.mjs · scripts/lakehouse.mjs", note: ["Runs on a developer’s computer with invented rows; the site does not depend on it.", "ডেভেলপারের কম্পিউটারে বানানো তথ্যে চলে; সাইট এর ওপর নির্ভর করে না।"] });
