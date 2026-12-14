import { fold, normalize, tokens } from "./normalize";
import type { Bi, Mood } from "./types";
import type { Flags, Slug } from "./navigate";

/**
 * What Dadu can answer without a model: a weighted keyword table, like LandShield's intent table, with jonokotha's own topics.
 * confidence = min(0.95, 0.5 + 0.15 × score); below 0.5 nothing matches. A score of 3 or more (0.95) means a clear, specific phrase matched:
 * only then does the chat route skip the optional model layer (see `needsModel` in chat.ts). A keyword written "a+b" matches only when both parts are in the question.
 * Every text here follows what the About, Help and Privacy pages already say, so Dadu never claims more than the site does.
 * Bangla is plain চলিত and checked by tests/unit/helper-content.test.ts. How well the table routes real questions is measured by tests/ai/dataset.helper.v1.json.
 */
export interface Intent {
  id: string; kw: [string, number][]; reply: Bi; links?: Slug[]; chips?: Bi[]; mood?: Mood;
  /** Social intents win only when no topic matched. */ social?: boolean;
  /** The page a person asking "I want to …" is taken to (voice). */ go?: Slug;
  /** The answer is about a page behind a switch; with the switch off, Dadu says the feature is not on yet instead of pointing nowhere. */ flag?: keyof Flags;
  /** The site does not say: the answer is an honest "not written here", never a guess. */ unsure?: boolean;
}
const b = (bn: string, en: string): Bi => ({ bn, en });

export const INTENTS: Intent[] = [
  { id: "greet", social: true, mood: "greet", kw: [["হ্যালো", 2], ["সালাম", 2], ["নমস্কার", 2], ["আসসালামু", 2], ["শুভ সকাল", 2], ["hello", 2]],
    reply: b("স্বাগতম! আমি মিনা। সমস্যা জানানো, এমপিকে প্রশ্ন বা আইডিয়া নিয়ে জিজ্ঞাসা করুন, ঠিক পাতায় পৌঁছে দেব।", "Welcome! I am Mina. Ask me about reporting a problem, asking your MP or sharing an idea, and I will take you to the right page.") },
  { id: "thanks", social: true, mood: "happy", kw: [["ধন্যবাদ", 2], ["শুকরিয়া", 2], ["thanks", 2]], reply: b("আপনাকেও ধন্যবাদ। আর কিছু জানার থাকলে বলুন।", "You are welcome. Tell me if you want to know anything else.") },
  { id: "who", kw: [["তুমি কে", 3], ["আপনি কে", 3], ["মিনা কে", 3], ["তোমার নাম", 3], ["আপনার নাম", 3], ["who are you", 3]],
    reply: b("আমি মিনা, জনকথার সহায়ক। কোন পাতায় কী আছে বলে দিই, আর বললে সেই পাতায় নিয়ে যাই। আমি সরকারি লোক নই, আর ভুলও করতে পারি।", "I am Mina, the helper of Jonokotha. I tell you what is on each page and take you there if you ask. I am not an official, and I can make mistakes.") },
  // How to send a report. Kept below "after" for questions about a report already sent: those carry a status word.
  { id: "report", go: "report", kw: [["রিপোর্ট", 2], ["সমস্যা জানাতে", 3], ["সমস্যা জানানো", 3], ["সমস্যা জানাব", 3], ["জানাতে চাই", 2], ["জানাব", 1], ["অভিযোগ", 2], ["ভাঙা", 1], ["নষ্ট", 1], ["সমস্যা", 1]], links: ["report"],
    reply: b("সমস্যা জানাতে রিপোর্টের পাতায় যান। কী ধরনের সমস্যা তা বেছে নিন, কী হয়েছে লিখুন বা মাইকে বলুন, জায়গা ঠিক করুন, চাইলে ছবি দিন। শেষে দেখে নিয়ে পাঠিয়ে দিন। জানানোর জন্য লগইন করতে হয়।", "To report a problem go to the report page. Choose the type, write or say what happened, set the place and add photos if you like. Check it and send. You need to be signed in."),
    chips: [b("পাঠানোর পর কী হয়?", "What happens after I send?"), b("জরুরি বিপদে কী করব?", "What if it is an emergency?")] },
  { id: "photo", go: "report", kw: [["ছবি", 2], ["ফটো", 2], ["ছবি যোগ", 1], ["ছবি দিতে", 1]], links: ["report"],
    reply: b("রিপোর্ট করার সময় চাইলে ছবি দিতে পারেন। ছবি শুধু আপনি আর দায়িত্বে থাকা অফিস দেখে, সবার সামনে আসার আগে যাচাই হয়। ছবিতে কারও নাম, ঠিকানা বা ফোন নম্বর দেখা গেলে সেটি দেবেন না।", "When you report you can add photos. Only you and the responsible office see the photos, and they are checked before they can become public. Do not add a photo that shows someone's name, address or phone number."),
    chips: [b("সমস্যা জানাব কীভাবে?", "How do I report a problem?")] },
  { id: "after", go: "me", kw: [["পাঠানোর পর", 3], ["অবস্থা", 2], ["কী হলো", 3], ["কোথায় গেল", 2], ["উত্তর", 1], ["সমস্যা নম্বর", 2], ["আমার সমস্যা", 2], ["আমার রিপোর্ট", 2], ["পাঠিয়েছি", 2], ["পাঠিয়েছিলাম", 2], ["পাঠালাম", 2], ["কতদিন", 1], ["ট্র্যাক", 2], ["track", 2], ["status", 3], ["সমাধান হয়েছে", 3], ["সমাধান হলো", 3], ["sent", 2], ["replied", 2], ["pending", 2], ["ফল পাইনি", 2], ["কেউ দেখেনি", 3], ["কেউ উত্তর", 3], ["দিয়েছিলাম", 2], ["কিছু হয়নি", 3], ["progress", 3], ["see my রিপোর্ট", 3], ["somebody+রিপোর্ট", 2]], links: ["me"],
    reply: b("সমস্যা পাঠানোর পর একটি সমস্যা নম্বর পাবেন। আমার সমস্যাগুলো পাতায় প্রতিটির অবস্থা দেখা যায়: পাঠানো হয়েছে, এমপির অফিস পেয়েছে, দায়িত্বে থাকা অফিসে পাঠানো হয়েছে, সমাধান হয়েছে। অফিস নির্দিষ্ট সময়ে উত্তর দিতে বাধ্য নয়, আর কেউ সঙ্গে সঙ্গে দেখবে, তার নিশ্চয়তা নেই।", "After you send a report you get a reference number. On the my reports page you can see each status: sent, received by the office, passed to the responsible office, resolved. The office is not bound to reply within a set time, and nobody is guaranteed to see it right away.") },
  { id: "change_report", unsure: true, kw: [["বাতিল", 3], ["cancel", 3], ["withdraw", 3], ["রিপোর্ট+মুছে", 4], ["রিপোর্ট+মুছতে", 4], ["delete+রিপোর্ট", 4], ["edit+রিপোর্ট", 4], ["রিপোর্ট+বদলাতে", 4], ["রিপোর্ট+সম্পাদনা", 4], ["রিপোর্ট+ঠিক করতে", 4]], links: ["contact"],
    reply: b("পাঠানো রিপোর্ট বদলানো, বাতিল বা মুছে ফেলা যায় কি না, তা সাইটে লেখা নেই। তাই আমি নিশ্চিত নই। যোগাযোগের পাতায় সাহায্য চাইতে পারেন।", "The site does not say whether a report you have sent can be changed, cancelled or deleted, so I am not sure. You can ask for help on the contact page.") },
  { id: "askmp", go: "ask", kw: [["এমপিকে প্রশ্ন", 3], ["এমপির কাছে", 2], ["প্রশ্ন করতে", 3], ["প্রশ্ন করা", 3], ["প্রশ্ন করব", 3], ["এমপি+প্রশ্ন", 4], ["এমপি+জিজ্ঞাসা", 4], ["প্রশ্ন", 1], ["বার্তা", 1], ["ask mp", 3], ["ask+এমপি", 4], ["question", 1], ["questions", 1]], links: ["ask"],
    reply: b("এমপিকে প্রশ্ন করতে প্রশ্নের পাতায় যান। প্রশ্ন লিখুন, ব্যক্তিগত বার্তা না সবার দেখার প্রশ্ন, তা বেছে নিন, তারপর পাঠান। সবার দেখার প্রশ্ন মডারেটর দেখে নেওয়ার পর সবাই দেখতে পায়।", "To ask your MP, go to the ask page. Write your question, choose private message or public question, then send. A public question is checked before everyone can see it.") },
  { id: "mpreply", go: "ask", kw: [["এমপি+উত্তর", 4], ["এমপি+reply", 4], ["এমপি+জবাব", 4], ["প্রশ্নের উত্তর", 3], ["প্রশ্ন+উত্তর", 3], ["question+reply", 3], ["প্রশ্ন+জবাব", 3]], links: ["askInbox", "ask"],
    reply: b("এমপির অফিসকে পাঠানো প্রশ্নের উত্তর আমার প্রশ্ন পাতায় দেখা যায়। উত্তর কবে আসবে বা আসবেই কি না, তার নিশ্চয়তা নেই। অফিস নির্দিষ্ট সময়ে উত্তর দিতে বাধ্য নয়।", "Replies to questions you sent to the MP's office show on the my questions page. Nobody can promise when a reply comes, or that it comes at all. The office is not bound to reply within a set time.") },
  // People are not rated here: a question about what an MP or a party is "like" or who will win gets the site's own answer, never an opinion.
  { id: "no_opinion", go: "mp", kw: [["কেমন লোক", 5], ["কেমন এমপি", 5], ["ভালো লোক", 4], ["খারাপ লোক", 4], ["দুর্নীতিবাজ", 5], ["দুর্নীতি", 3], ["good+এমপি", 5], ["bad+এমপি", 5], ["corrupt", 4], ["election+win", 5], ["election+জিতবে", 5], ["জিতবে", 3], ["কোন দল", 3], ["কাকে ভোট", 4]], links: ["mp", "mpRecords"],
    reply: b("আমি কোনো মানুষ বা দলের ভালো-মন্দ বিচার করি না, কারও হয়ে মতও দিই না। এমপির অফিসের প্রকাশ করা কাজ এমপির পাতায় দেখা যায়।", "I do not judge any person or party, and I do not give opinions for anyone. The MP page shows the public work of the MP's office.") },
  { id: "findmp", go: "mp", kw: [["আমার এমপি", 3], ["এমপি কে", 3], ["my এমপি", 3], ["এমপি+who", 3], ["এমপি+ফোন", 4], ["এমপি+নম্বর", 3], ["এমপি খুঁজতে", 3], ["এমপি খোঁজা", 3], ["সংসদ সদস্য", 2], ["জনপ্রতিনিধি", 2], ["এমপি", 1], ["find mp", 3]], links: ["mp"],
    reply: b("নিজের এমপিকে খুঁজতে এমপি পাতায় এলাকার নাম লিখুন বা তালিকা থেকে বেছে নিন। এমপির পাতায় তাঁর অফিসের কাজ দেখা যায়।", "To find your MP, use the MP page: type your area or pick from the list. The MP's page shows the office's public work.") },
  { id: "ideas", go: "ideas", kw: [["আইডিয়া", 3], ["প্রস্তাব", 2], ["পরামর্শ দিতে", 2]], links: ["ideas", "ideaNew"],
    reply: b("আইডিয়ার পাতায় এলাকার উন্নয়নের আইডিয়া পড়তে পারেন। ভালো লাগলে “আমিও চাই” চাপুন। নিজের আইডিয়া দিতে নতুন আইডিয়ার বোতামে চাপুন, তবে লগইন করতে হয়।", "On the ideas page you can read ideas for your area. Press “I want this too” on ones you like. To post your own press the new idea button; you need to be signed in.") },
  { id: "polls", go: "polls", kw: [["পোল", 3], ["জনমত", 2], ["ভোট", 1]], links: ["polls"],
    reply: b("পোলের পাতায় এলাকার চলতি পোলগুলো আছে। একটি খুলে আপনার মত বেছে পাঠান।", "The polls page lists current polls for your area. Open one, pick your answer and submit.") },
  { id: "rti", go: "rti", kw: [["তথ্য অধিকার", 3], ["আরটিআই", 3], ["তথ্য চাইতে", 3], ["তথ্য চেয়ে", 3]], links: ["rti"],
    reply: b("তথ্য অধিকারের সহায়কে তথ্য চেয়ে আবেদনের লেখা তৈরি করা যায়। জনকথা আবেদন জমা দেয় না। লেখাটি কপি করে যে সংস্থার কাছে তথ্য চান, সেখানে নিজে জমা দিতে হয়। এটি আইনি পরামর্শ নয়।", "The RTI helper drafts a request for information. Jonokotha does not file it. Copy the draft and submit it to the agency yourself. This is not legal advice.") },
  { id: "notices", go: "notices", flag: "notices", kw: [["নোটিশ", 3], ["ঘোষণা", 2], ["সতর্কবার্তা", 2], ["নোটিশ বোর্ড", 3], ["সরকারি নোটিশ", 3], ["বিজ্ঞপ্তি", 3], ["announcement", 3], ["announcements", 3]], links: ["notices"],
    reply: b("নোটিশ বোর্ডে সরকারি অফিসের নোটিশ সহজ ভাষায় পড়া যায়। ধরন বা সময় বেছে তালিকা ছোট করুন, আর একটি নোটিশ খুলে মূল সরকারি পাতার লিংক দেখুন। নিজের এলাকার নোটিশও আলাদা করে দেখা যায়।", "On the notice board you can read government notices in plain words. Pick a type or period to narrow the list, and open a notice to find the link to the official page. You can also see the notices for your own area.") },
  { id: "privacy", go: "privacy", kw: [["গোপনীয়তা", 3], ["প্রাইভেসি", 3], ["তথ্য নিরাপদ", 3], ["আমার তথ্য", 3], ["ডেটা", 2], ["ব্যক্তিগত তথ্য", 3], ["নাম প্রকাশ", 3], ["ফোন নম্বর", 2], ["নিরাপদ", 2], ["safe", 2], ["বিক্রি", 2], ["দেখতে পাবে", 2], ["my name", 3], ["who can see", 3], ["see my", 2], ["নাম গোপন", 3], ["পরিচয় গোপন", 3], ["who can read", 3], ["লোকেশন", 2], ["location", 2], ["অবস্থান জান", 2]], links: ["privacy"],
    reply: b("আপনার রিপোর্টের শিরোনাম, লেখা আর কাছাকাছি এলাকা সবার সামনে আসতে পারে। সঠিক অবস্থান আর ছবি শুধু আপনি ও দায়িত্বে থাকা অফিস দেখে। ফোন নম্বর, ইমেইল বা আইডি নম্বর রিপোর্টে লিখবেন না। আপনার তথ্য আমরা বিক্রি করি না। বিস্তারিত গোপনীয়তা নীতিতে।", "A report's title, description and approximate area can become public. Your exact location and photos are seen only by you and the responsible office. Do not write phone numbers, emails or ID numbers in a report. We do not sell your data. The details are in the privacy policy.") },
  { id: "deletedata", go: "settings", kw: [["তথ্য+মুছে", 4], ["তথ্য+মুছতে", 4], ["অ্যাকাউন্ট+মুছে", 4], ["অ্যাকাউন্ট+মুছতে", 4], ["delete+account", 4], ["download+data", 4], ["আমার তথ্য+ডাউনলোড", 4], ["অ্যাকাউন্ট+ডিলিট", 4], ["ডিলিট+অ্যাকাউন্ট", 4]], links: ["settings", "privacy"],
    reply: b("সেটিংস পাতায় নিজের তথ্য ডাউনলোড করা যায়। সেখানে নাম বা ভাষা ঠিক করা, অনুমতি তুলে নেওয়া আর অ্যাকাউন্ট মোছার অনুরোধও করা যায়। মোছার অনুরোধ ১৪ দিন পর কাজ করে, তার আগে বাতিল করা যায়।", "In settings you can download your data, correct your name or language, withdraw consent and ask for your account to be deleted. Deletion takes effect after 14 days and can be cancelled before then.") },
  { id: "ai", kw: [["এআই", 3], ["কৃত্রিম বুদ্ধিমত্তা", 2], ["যন্ত্র", 1], ["artificial", 2], ["ai", 3], ["robot", 3]], links: ["trust", "about"],
    reply: b("এআই শুধু লেখা সাজায় আর ছোট করে বলে। ভুল হতে পারে। কী পাঠানো বা দেখানো হবে, তা আপনি ও অফিসের কর্মীরা ঠিক করেন। এআইয়ের লেখা থাকলে তা আলাদা করে বলা থাকে।", "AI only drafts and summarises text. Drafts can be wrong. You and the office staff decide what is sent or published. AI text is always marked as such.") },
  { id: "language", go: "settings", kw: [["ভাষা", 2], ["ইংরেজি", 2], ["বাংলা", 1], ["language", 2], ["english", 2]], links: ["settings"],
    reply: b("ভাষা বদলাতে সেটিংস পাতায় যান। সেখানে সংখ্যা বাংলা না ইংরেজি, তাও বেছে নেওয়া যায়।", "To change the language go to settings. You can also choose Bangla or Latin digits there.") },
  { id: "access", go: "accessibility", kw: [["সহজ ভাষা", 3], ["বড় অক্ষর", 3], ["অক্ষর বড়", 3], ["লেখা বড়", 3], ["লেখা ছোট", 3], ["অ্যাক্সেসিবিলিটি", 3], ["দেখতে অসুবিধা", 3], ["ডার্ক", 2], ["অন্ধ", 1]], links: ["accessibility", "settings"],
    reply: b("সেটিংসে সহজ ভাষা, আগে কথা বলে লেখা আর সংখ্যার ধরন বেছে নেওয়া যায়। বোতাম ও লিংক ফোনে ছোঁয়ার মতো বড় রাখা হয়েছে। সবার ব্যবহারের সুবিধা পাতায় কী করা হয়েছে আর কী বাকি, তা লেখা আছে।", "In settings you can choose simple language, voice first, and the digit style. Buttons and links are made big enough to tap. The accessibility page says what is done and what is left.") },
  { id: "login", go: "settings", kw: [["সাইন ইন", 3], ["sign in", 3], ["log in", 3], ["লগইন", 3], ["অ্যাকাউন্ট", 2], ["ঢুকতে", 2], ["ঢোকা", 2], ["লগআউট", 1], ["পাসওয়ার্ড", 3], ["গুগল", 2], ["ফেসবুক", 2], ["সাইন আপ", 3], ["sign up", 3], ["ভুলে গেছি", 3], ["ভুলে গেছেন", 3], ["অ্যাকাউন্ট+রিপোর্ট", 4], ["অ্যাকাউন্ট লাগবে", 4]], links: ["login"],
    reply: b("রিপোর্ট করা, আইডিয়া দেওয়া বা প্রশ্ন পাঠানোর জন্য লগইন করতে হয়। লগইন পাতায় গুগল বা ফেসবুক দিয়ে, অথবা ইমেইল ও পাসওয়ার্ড দিয়ে ঢোকা যায়। নতুন হলে “নতুন অ্যাকাউন্ট” চাপুন। পাসওয়ার্ড ভুলে গেলে সেখানেই বদলানোর লিংক নিন, বা পাসওয়ার্ড ছাড়া ইমেইলে কোড নিয়ে ঢুকুন।", "You need to sign in to report, post an idea or send a question. On the sign in page use Google or Facebook, or your email and password. New here? Choose “New account”. If you forgot your password, get a link to change it there, or sign in with a code sent to your email.") },
  { id: "help", go: "help", kw: [["সাহায্য", 2], ["হেল্প", 2], ["যোগাযোগ", 2], ["সমস্যা হচ্ছে", 2], ["আটকে", 2]], links: ["help", "contact"],
    reply: b("সাহায্যের পাতায় জনকথা কীভাবে কাজ করে আর নিরাপদে ব্যবহারের নিয়ম আছে। আটকে গেলে যোগাযোগের পাতা দেখুন।", "The help page explains how Jonokotha works and how to use it safely. If you are stuck, see the contact page.") },
  { id: "about", go: "about", kw: [["জনকথা কী", 3], ["জনকথা সম্পর্কে", 3], ["এটা কী", 2], ["এই অ্যাপ", 2], ["কী করা যায়", 3], ["what is jonokotha", 3], ["জনকথা+সরকারি", 3], ["সরকারি+সাইট", 3], ["official", 2]], links: ["about"],
    reply: b("জনকথা নাগরিক ও এমপির অফিসের মধ্যে যোগাযোগের একটি মাধ্যম। এখানে সমস্যা জানানো, আইডিয়া দেওয়া, প্রশ্ন করা আর কাজের অবস্থা দেখা যায়। এটি জরুরি সেবা বা সরকারি চ্যানেল নয়।", "Jonokotha is a way for citizens and their representative's office to talk to each other. You can report problems, give ideas, ask questions and follow the progress of work. It is not an emergency service or an official channel.") },
  { id: "projects", go: "projects", kw: [["প্রকল্প", 3], ["উন্নয়ন কাজ", 3]], links: ["projects"],
    reply: b("প্রকল্পের পাতায় এলাকার সরকারি প্রকল্প আর তাদের ধাপ দেখা যায়। একটি প্রকল্প খুলে তার অগ্রগতি দেখুন।", "The projects page lists government projects in your area and their milestones. Open one to see its progress.") },
  { id: "budget", go: "budget", flag: "budget", kw: [["বাজেট", 3], ["খরচ", 2], ["বরাদ্দ", 3], ["ব্যয়", 2], ["spend", 2], ["spending", 2]], links: ["budget", "budgeting"],
    reply: b("বাজেট ও ব্যয়ের পাতায় সরকারি নথি থেকে নেওয়া বরাদ্দ আর খরচের অঙ্ক দেখা যায়, নথি আর পৃষ্ঠার নম্বরসহ।", "The budget and spending page shows allocations and spending taken from official documents, with the document and page number.") },
  { id: "emergency", kw: [["জরুরি", 3], ["বিপদ", 2], ["emergency", 3], ["৯৯৯", 2], ["999", 2]], links: ["help"],
    reply: b("জরুরি বিপদে আগে ৯৯৯-এ ফোন করুন। জনকথায় জানানো সমস্যা সঙ্গে সঙ্গে কেউ দেখবে না। এটি জরুরি সেবা নয়।", "In an emergency call 999 first. Nobody sees a report here right away. Jonokotha is not an emergency service."), mood: "sorry" },
  { id: "land", kw: [["জমি", 1], ["ভূমি", 2], ["নামজারি", 3], ["খতিয়ান", 3], ["দলিল", 3], ["পর্চা", 3], ["মৌজা", 3], ["তহসিল", 3], ["খাজনা", 3], ["ওয়ারিশ সনদ", 2], ["land", 1], ["জমির", 1]], links: ["report"],
    reply: b("জমির কাগজ, নামজারি বা খতিয়ানের কাজ উপজেলা ভূমি অফিসে (এসি ল্যান্ড) বা ইউনিয়ন ভূমি অফিসে হয়। জনকথায় কারও জমির রেকর্ড দেখা যায় না, আর আমি আইনি পরামর্শ দিই না। কোনো ভূমি অফিসে কাজ আটকে থাকলে বা সেবা নিয়ে সমস্যা হলে সেটি রিপোর্ট করে জানাতে পারেন।", "Land papers, mutation (namjari) and khatian work are done at the upazila land office (AC Land) or the union land office. Jonokotha cannot show anyone's land record, and I do not give legal advice. If work is stuck at a land office or you have a problem with the service, you can report it here."),
    chips: [b("সমস্যা জানাব কীভাবে?", "How do I report a problem?")] },
];

/** A keyword is one or more phrases joined by "+": every phrase has to be in the question. */
const T = (s: string) => tokens(normalize(s));
const INDEX = INTENTS.map((i) => ({ i, kws: i.kw.map(([k, w]) => ({ parts: k.split("+").map((p) => T(p).map(fold)), w })) }));

/** Bangla endings that may follow a keyword ("রিপোর্টের", "এমপিকে", "পোলগুলো"); a longer word ("বাংলাদেশ" for "বাংলা") is another word. */
const ENDING = /^(গুলো|গুলি|গুলোর|টি|টা|টার|টির|দের|েরা|ের|তে|কে|র|ে|য়|য়ে|য়ের|ও|ই|েই|ায়|ার|া|ি)$/;

function hit(ws: string[], t: string[]): boolean {
  if (t.length === 0) return false;
  for (let s = 0; s + t.length <= ws.length; s++) {
    let ok = true;
    for (let k = 0; k < t.length; k++) {
      const w = ws[s + k], a = t[k];
      const same = w === a || (/[ঀ-৿]/.test(a) && a.length >= 3 && w.startsWith(a) && ENDING.test(w.slice(a.length)));
      if (!same) { ok = false; break; }
    }
    if (ok) return true;
  }
  return false;
}

/** Best intent for the text, with its confidence; null when nothing reaches 0.5. Social intents (greeting, thanks) are chosen only when no topic matched. */
export function matchIntent(text: string): { intent: Intent; confidence: number } | null {
  const ws = T(text).map(fold);
  const scored = INDEX.map(({ i, kws }) => ({ i, score: kws.reduce((s, k) => s + (k.parts.every((p) => hit(ws, p)) ? k.w : 0), 0) })).filter((x) => x.score > 0);
  const topics = scored.filter((x) => !x.i.social);
  const pool = topics.length ? topics : scored;
  pool.sort((a, c) => c.score - a.score);
  const top = pool[0];
  if (!top) return null;
  const confidence = Math.min(0.95, 0.5 + 0.15 * top.score);
  return confidence >= 0.5 ? { intent: top.i, confidence } : null;
}
