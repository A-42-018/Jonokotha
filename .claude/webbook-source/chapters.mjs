// Static chapter text. Counts and chips are passed in from build.mjs, so nothing here is typed by hand.
export function chapters(x) {
  const { P, bi, num, bn, TOTAL, GC, esc, journey, chip } = x;

  const chTitle = (id, n, en, b) => `<h2 id="${id}-h" class="t"><span class="en" lang="en"><span class="no">${n}.</span>${en}</span><span class="bn" lang="bn"><span class="no">${bn(n)}.</span>${b}</span></h2>`;
  const sec = (id, n, en, b, inner) => `<section class="chapter" id="${id}" aria-labelledby="${id}-h">${chTitle(id, n, en, b)}${inner}</section>`;
  const h3 = (en, b) => `<h3 class="t"><span class="en" lang="en">${en}</span><span class="bn" lang="bn">${b}</span></h3>`;
  const li = (en, b) => `<li>${P(en, b)}</li>`;
  const ul = (items) => `<ul>${items.map(([en, b]) => li(en, b)).join("")}</ul>`;

  const nav = [
    { id: "ch1", en: "1. How to read this book", bn: `${bn(1)}. এই বই কীভাবে পড়বেন` },
    { id: "ch2", en: "2. What Jonokotha is", bn: `${bn(2)}. জনকথা কী` },
    { id: "ch3", en: "3. Who uses it", bn: `${bn(3)}. কারা ব্যবহার করেন` },
    { id: "ch4", en: "4. Functionality catalogue", bn: `${bn(4)}. সুবিধার তালিকা`,
      sub: x.GROUPS.map((g) => ({ id: g.id, en: `${g.k}. ${g.name[0]}`, bn: `${g.k}. ${g.name[1]}` })) },
    { id: "ch5", en: "5. Two journeys", bn: `${bn(5)}. দুটি যাত্রা` },
    { id: "ch6", en: "6. The five judging parts", bn: `${bn(6)}. পাঁচটি বিচার-অংশ` },
    { id: "ch7", en: "7. Deliberately left out", bn: `${bn(7)}. ইচ্ছা করেই বাদ` },
    { id: "ch8", en: "8. Counts and open facts", bn: `${bn(8)}. সংখ্যা ও যা নিশ্চিত করা বাকি` },
    { id: "ch9", en: "9. Glossary", bn: `${bn(9)}. শব্দের তালিকা` },
  ];

  /* ---------- cover with the honesty note (first page) ---------- */
  const cover = `<section class="cover" aria-labelledby="cover-h">
  <h1 id="cover-h" class="t"><span class="en" lang="en">Jonokotha Webbook</span><span class="bn" lang="bn">জনকথা ওয়েববুক</span></h1>
  ${P("Every function of the final Jonokotha website, how it helps, and whether it is built, partial or planned.", "জনকথার চূড়ান্ত ওয়েবসাইটের প্রতিটি সুবিধা, তা কীভাবে সাহায্য করে, আর সেটি তৈরি আছে, আংশিক না পরিকল্পিত।", "sub")}
  ${P("Updated on 12 December 2026 from the files in the project folder. The live website was not opened.", `${bn(12)} ডিসেম্বর ${bn(2026)} তারিখে প্রকল্পের ফোল্ডারের ফাইল দেখে হালনাগাদ করা। চালু ওয়েবসাইট খোলা হয়নি।`, "stamp")}
</section>
<section class="honest" aria-labelledby="honest-h">
  <h2 id="honest-h" class="t"><span class="en" lang="en">Please read this first</span><span class="bn" lang="bn">আগে এটি পড়ুন</span></h2>
  ${P("Only items marked Built exist today. Planned items describe the final website after the master plan. The data in the demo is sample data. Jonokotha is not an official government system.",
      "শুধু “তৈরি আছে” চিহ্নিত অংশগুলোই আজ আছে। “পরিকল্পিত” অংশগুলো মাস্টার প্ল্যান শেষ হলে চূড়ান্ত ওয়েবসাইট কেমন হবে তা বর্ণনা করে। ডেমোর তথ্য নমুনা তথ্য। জনকথা কোনো সরকারি ব্যবস্থা নয়।")}
</section>
<div class="glance" aria-label="Counts at a glance · এক নজরে সংখ্যা">
  <div class="box"><div class="big">${num(TOTAL.total)}</div><div class="lab">${bi("functions in this book", "সুবিধা এই বইয়ে")}</div></div>
  <div class="box"><div class="big">${num(TOTAL.built)}</div><div class="lab">${chip("built")}</div></div>
  <div class="box"><div class="big">${num(TOTAL.partial)}</div><div class="lab">${chip("partial")}</div></div>
  <div class="box"><div class="big">${num(TOTAL.planned)}</div><div class="lab">${chip("planned")}</div></div>
</div>`;

  /* ---------- 1 ---------- */
  const ch1 = sec("ch1", 1, "How to read this book", "এই বই কীভাবে পড়বেন", `
  ${P("This book lists what the final Jonokotha website is meant to do, and how each function helps citizens, MP offices, administrators, and judges and partners. It is written to be honest about what exists today.",
      "এই বইয়ে জনকথার চূড়ান্ত ওয়েবসাইট কী কী করবে এবং প্রতিটি সুবিধা নাগরিক, এমপির অফিস, অ্যাডমিন, বিচারক ও সহযোগীদের কীভাবে কাজে লাগে, তা লেখা আছে। আজ কী আছে, সে বিষয়ে বইটি সৎ থাকতে চেষ্টা করে।", "lead")}
  ${h3("The three status chips", "তিনটি অবস্থা-চিহ্ন")}
  <div class="legend">
    <div class="row">${chip("built")}<div>${P("Found in this project’s code or database files. The entry names the files. It does not mean the feature has been tested with real citizens. A few Built items need a page setting that the live host does not have yet, and they say so.",
      "এই প্রকল্পের কোড বা ডাটাবেস-ফাইলে পাওয়া গেছে। এন্ট্রিতে ফাইলের নাম দেওয়া আছে। এর মানে এই নয় যে প্রকৃত নাগরিকদের নিয়ে সুবিধাটি পরীক্ষা হয়েছে। কয়েকটি “তৈরি আছে” সুবিধার জন্য একটি পাতার সেটিং লাগে, যা চালু হোস্টে এখনো নেই; সেগুলোতে তা লেখা আছে।")}</div></div>
    <div class="row">${chip("partial")}<div>${P("Part of it exists. The entry says what exists and what is missing.",
      "কিছুটা আছে। এন্ট্রিতে বলা আছে কী আছে আর কী নেই।")}</div></div>
    <div class="row">${chip("planned")}<div>${P("Not built yet. It is in the team’s master plan under a work package number (WP). Some planned items have a lower priority and may be dropped: the team will set a cut-line date, and anything unfinished by then is dropped, not rushed.",
      "এখনো বানানো হয়নি। দলের মাস্টার প্ল্যানে একটি কাজের প্যাকেজ নম্বরের (WP) অধীনে আছে। কিছু পরিকল্পিত সুবিধার অগ্রাধিকার কম, সেগুলো বাদ পড়তে পারে: দল একটি সীমারেখার তারিখ ঠিক করবে, তার মধ্যে যা শেষ হবে না তা বাদ যাবে, তাড়াহুড়ো করে বানানো হবে না।")}</div></div>
  </div>
  ${h3("What each entry shows", "প্রতিটি এন্ট্রিতে কী থাকে")}
  ${ul([
    ["The name in English and in Bangla, and one status chip.", "ইংরেজি ও বাংলায় নাম, আর একটি অবস্থা-চিহ্ন।"],
    ["What the function does, then how it helps, for whom, and for which judging part.", "সুবিধাটি কী করে, তারপর কীভাবে সাহায্য করে, কাদের জন্য এবং কোন বিচার-অংশে।"],
    ["For Built and Partial items, an evidence line: the files in the project where it was found. For Planned items, the work package number.", "“তৈরি আছে” ও “আংশিক” সুবিধায় একটি প্রমাণের লাইন: প্রকল্পের যে ফাইলগুলোতে সেটি পাওয়া গেছে। “পরিকল্পিত” সুবিধায় কাজের প্যাকেজ নম্বর।"],
    ["Where to find it on the website (the address), when there is one.", "ওয়েবসাইটে কোথায় পাবেন (ঠিকানা), যদি থাকে।"],
  ])}
  ${h3("Controls", "নিয়ন্ত্রণ")}
  ${ul([
    ["Language: Both shows English then Bangla; English or বাংলা shows one language. The choice is remembered on this device.", "ভাষা: “Both” মানে আগে ইংরেজি, পরে বাংলা; “English” বা “বাংলা” মানে একটি ভাষা। পছন্দটি এই ডিভাইসে মনে থাকে।"],
    ["Status filter: show only Built, Partial or Planned entries, everywhere in the book.", "অবস্থার ফিল্টার: বইয়ের সব জায়গায় শুধু “তৈরি আছে”, “আংশিক” বা “পরিকল্পিত” এন্ট্রি দেখুন।"],
    ["Contents: on a wide screen it is on the left; on a phone, press Menu. Everything also prints, in the language you chose.", "সূচি: বড় পর্দায় বাঁ দিকে; ফোনে “সূচি” বোতাম চাপুন। বইটি ছাপাও যায়, আপনার বেছে নেওয়া ভাষায়।"],
  ])}
  ${h3("About numbers", "সংখ্যা নিয়ে")}
  ${P("Where a number is quoted, it comes from a file in the project and is dated. The AI test numbers come from synthetic cases written by the team, not from real citizens. Counts of Built, Partial and Planned are counted from the entries (chapter 8). Facts this book could not confirm are listed in chapter 8 under “To be confirmed by the team”.",
      "যেখানে কোনো সংখ্যা দেওয়া আছে, তা প্রকল্পের কোনো ফাইল থেকে নেওয়া এবং তারিখসহ। এআই-পরীক্ষার সংখ্যা দলের লেখা কৃত্রিম নমুনার, প্রকৃত নাগরিকের নয়। “তৈরি আছে”, “আংশিক” ও “পরিকল্পিত”-এর সংখ্যা এন্ট্রি গুনে বের করা (অধ্যায় ৮)। যা এই বই নিশ্চিত করতে পারেনি, তা অধ্যায় ৮-এ “দলকে নিশ্চিত করতে হবে” শিরোনামে আছে।")}`);

  /* ---------- 2 ---------- */
  const ch2 = sec("ch2", 2, "What Jonokotha is", "জনকথা কী", `
  ${P("Jonokotha (জনকথা, “people’s talk”) is a Bangla-first website, installable on a phone, where citizens in Bangladesh tell their MP about local problems and follow what happens next.",
      "জনকথা একটি বাংলা-আগে ওয়েবসাইট, ফোনে ইনস্টল করা যায়। এখানে বাংলাদেশের নাগরিকরা এলাকার সমস্যার কথা তাঁদের এমপিকে জানান এবং তারপর কী হলো তা অনুসরণ করেন।", "lead")}
  ${h3("The problem", "সমস্যাটি")}
  ${P("The team’s problem statement says that citizens have no simple, trackable way to tell their elected representative about problems such as roads, drains, water, power and waste. Reports travel by phone calls, personal contacts and social media; they get lost, repeated or sent to the wrong agency, and the citizen rarely learns what happened. MP offices have no structured view of what their area needs.",
      "দলের সমস্যা-বিবরণে বলা আছে, রাস্তা, নর্দমা, পানি, বিদ্যুৎ ও আবর্জনার মতো সমস্যা নির্বাচিত প্রতিনিধিকে জানানোর কোনো সহজ, অনুসরণযোগ্য উপায় নাগরিকদের নেই। অভিযোগ যায় ফোন, ব্যক্তিগত পরিচয় ও সামাজিক মাধ্যমে; তা হারায়, বারবার আসে বা ভুল সংস্থার কাছে যায়, আর নাগরিক প্রায় জানতেই পারেন না কী হলো। এমপির অফিসের কাছে এলাকার চাহিদার কোনো গোছানো চিত্র নেই।")}
  ${P("The team has not yet added figures or interview evidence about the size of the problem. This book does not invent any.",
      "সমস্যাটি কত বড়, তার সংখ্যা বা সাক্ষাৎকারের প্রমাণ দল এখনো যোগ করেনি। এই বই কোনো সংখ্যা বানায় না।", "note")}
  ${h3("The promise", "প্রতিশ্রুতি")}
  ${ul([
    ["A citizen describes a problem by voice or text, in plain Bangla, from a phone.", "নাগরিক ফোন থেকে সহজ বাংলায় কথা বলে বা লিখে সমস্যা জানান।"],
    ["An AI intake assistant drafts the report. The citizen reviews it and sends it.", "একটি এআই-সহকারী অভিযোগের খসড়া করে। নাগরিক তা দেখে নিয়ে পাঠান।"],
    ["The MP’s office gets a sorted queue and an AI copilot that points to the facts in the case.", "এমপির অফিস পায় সাজানো সারি আর একটি এআই-সহায়ক, যে অভিযোগের তথ্য উল্লেখ করে কথা বলে।"],
    ["The citizen follows the progress on a public page and receives a reply.", "নাগরিক প্রকাশ্য পাতায় অগ্রগতি অনুসরণ করেন এবং উত্তর পান।"],
  ])}
  ${h3("The principle: people decide, AI assists", "নীতি: মানুষ সিদ্ধান্ত নেয়, এআই সাহায্য করে")}
  ${ul([
    ["AI never sends a report, changes a case status or contacts an agency by itself.", "এআই নিজে থেকে অভিযোগ পাঠায় না, অভিযোগের অবস্থা বদলায় না, কোনো সংস্থার সঙ্গে যোগাযোগও করে না।"],
    ["Every AI step has a fallback that works without AI, and every AI call is logged.", "প্রতিটি এআই-ধাপের এমন একটি বিকল্প আছে যা এআই ছাড়া চলে, আর প্রতিটি এআই-কল লেখা থাকে।"],
    ["Where the AI is not sure or has no source, the screen says so.", "এআই নিশ্চিত না হলে বা উৎস না থাকলে পর্দায় তা বলা হয়।"],
  ])}
  ${h3("What Jonokotha is not", "জনকথা যা নয়")}
  ${ul([
    ["It is not a government system and not an emergency service. In danger, call 999. “Sent” does not mean an agency has registered a complaint.", "এটি সরকারি ব্যবস্থা নয়, জরুরি সেবাও নয়। বিপদে ৯৯৯ নম্বরে ফোন করুন। “পাঠানো হয়েছে” মানে এই নয় যে কোনো সংস্থা অভিযোগ নথিভুক্ত করেছে।"],
    ["The demo uses sample data. Sample records are marked (references start with “JKD-”, labels say “নমুনা”).", "ডেমোতে নমুনা তথ্য ব্যবহার হয়। নমুনা তথ্য চিহ্নিত থাকে (রেফারেন্স “JKD-” দিয়ে শুরু, লেবেলে “নমুনা”)।"],
  ])}`);

  /* ---------- 3 ---------- */
  const ch3 = sec("ch3", 3, "Who uses it", "কারা ব্যবহার করেন", `
  <div class="cards">
    <div class="card">${h3("Citizens", "নাগরিক")}${P("Anyone in Bangladesh with a phone, including people with low bandwidth, limited reading skills or no English. They report problems, follow reports, ask their MP, share ideas and vote in polls. Volunteers and kiosks can help people who cannot do it themselves.",
      "ফোন আছে এমন বাংলাদেশের যে কেউ, কম ইন্টারনেট, কম পড়াশোনা বা ইংরেজি না জানা মানুষসহ। তাঁরা সমস্যা জানান, অভিযোগ অনুসরণ করেন, এমপিকে প্রশ্ন করেন, প্রস্তাব দেন ও জরিপে ভোট দেন। যাঁরা নিজে পারেন না, তাঁদের হয়ে স্বেচ্ছাসেবক ও কিয়স্ক সাহায্য করতে পারে।")}</div>
    <div class="card">${h3("MP and office staff", "এমপি ও অফিসের কর্মী")}${P("The MP, the office manager, case officers and agency contacts. They work from a sorted queue, use the AI copilot, refer cases to agencies, reply to citizens and read area statistics. Each role sees only what it is allowed to.",
      "এমপি, অফিস ব্যবস্থাপক, কেস অফিসার ও সংস্থার যোগাযোগ কর্মকর্তা। তাঁরা সাজানো সারি থেকে কাজ করেন, এআই-সহায়ক ব্যবহার করেন, অভিযোগ সংস্থার কাছে পাঠান, নাগরিকদের উত্তর দেন ও এলাকার পরিসংখ্যান দেখেন। প্রত্যেকে শুধু নিজের ভূমিকার মধ্যে যা অনুমোদিত, তা-ই দেখেন।")}</div>
    <div class="card">${h3("Administrators and moderators", "অ্যাডমিন ও মডারেটর")}${P("They manage accounts, areas and representatives, review reported content, read the audit log and watch the health of the service.",
      "তাঁরা অ্যাকাউন্ট, এলাকা ও প্রতিনিধি সামলান, জানানো লেখা পর্যালোচনা করেন, অডিট-নথি পড়েন এবং সেবার স্বাস্থ্য দেখেন।")}</div>
    <div class="card">${h3("Judges and visitors", "বিচারক ও দর্শক")}${P("They try the demo on sample data, read the technical page, check the evidence pages and read the submission documents. Partners may use the documented interfaces.",
      "তাঁরা নমুনা তথ্যে ডেমো চালিয়ে দেখেন, প্রযুক্তিগত পাতা পড়েন, প্রমাণের পাতা যাচাই করেন এবং জমা দেওয়ার নথি পড়েন। সহযোগীরা নথিভুক্ত সংযোগ ব্যবহার করতে পারেন।")}</div>
  </div>`);

  /* ---------- 4 intro ---------- */
  const ch4intro = `${P(`The catalogue has ${num(TOTAL.total)} functions in seven groups, A to G. Use the filter to see only what is built, partly built or planned.`,
      `তালিকায় সাতটি গ্রুপে (এ থেকে জি) ${num(TOTAL.total)}টি সুবিধা আছে। কোনটি তৈরি, আংশিক বা পরিকল্পিত, তা আলাদা করে দেখতে ফিল্টার ব্যবহার করুন।`, "lead")}`;

  /* ---------- 5 ---------- */
  const ch5 = sec("ch5", 5, "Two journeys", "দুটি যাত্রা", `
  ${P("The two journeys below follow one report from each side. Each step lists the functions it uses, with their status chips taken from the catalogue. A dashed step contains something that is planned.",
      "নিচের দুটি যাত্রায় একটি অভিযোগকে দুই দিক থেকে অনুসরণ করা হয়েছে। প্রতিটি ধাপে যে সুবিধাগুলো কাজে লাগে তা তালিকার অবস্থা-চিহ্নসহ দেওয়া। ড্যাশ-দেওয়া ধাপে এমন কিছু আছে যা পরিকল্পিত।")}
  ${h3("A citizen: from a problem to an answer", "একজন নাগরিক: সমস্যা থেকে উত্তর পর্যন্ত")}
  ${journey([
    ["Open the site on a phone. It can be added to the home screen and opens in Bangla.", "ফোনে সাইটটি খুলুন। এটি হোম স্ক্রিনে যোগ করা যায় এবং বাংলায় খোলে।", ["f-pwa", "f-lang"]],
    ["Say or write the problem in your own words, in Bangla, English or Banglish.", "সমস্যাটি নিজের ভাষায় বলুন বা লিখুন: বাংলা, ইংরেজি বা বাংলিশে।", ["a-voice", "a-text"]],
    ["The AI drafts a title, a problem type and an area. Phone and ID numbers are removed before the AI sees the text.", "এআই একটি শিরোনাম, সমস্যার ধরন ও এলাকা খসড়া করে। এআই-কে লেখা দেখানোর আগে ফোন ও পরিচয়ের নম্বর সরিয়ে ফেলা হয়।", ["a-draft", "e-redact"]],
    ["Before sending, you see similar public reports nearby and can add “me too” instead of filing a copy.", "পাঠানোর আগে কাছের একই রকম প্রকাশ্য অভিযোগ দেখতে পান এবং নতুন করে না পাঠিয়ে “আমারও একই সমস্যা” যোগ করতে পারেন।", ["a-similar"]],
    ["Check and change the draft, pin the place on a map, add photos, and review all five steps.", "খসড়াটি দেখে বদলান, মানচিত্রে জায়গা চিহ্নিত করুন, ছবি যোগ করুন এবং পাঁচটি ধাপ পর্যালোচনা করুন।", ["a-steps", "a-place", "a-photo"]],
    ["If the text sounds like an emergency, short safety guidance is shown right after saving. Jonokotha is not an emergency service.", "লেখায় বিপদের কথা থাকলে সংরক্ষণের ঠিক পরে ছোট নিরাপত্তা-নির্দেশ দেখানো হয়। জনকথা জরুরি সেবা নয়।", ["a-emergency"]],
    ["Send. If the network is weak, the report waits on the phone and is sent later, once only.", "পাঠান। নেটওয়ার্ক দুর্বল হলে অভিযোগ ফোনেই থাকে এবং পরে একবারই পাঠানো হয়।", ["a-offline", "a-draftsave"]],
    ["You get a reference ID and a receipt with a QR code that anyone can check on a public page.", "আপনি একটি রেফারেন্স নম্বর ও কিউআর কোডসহ রসিদ পান, যা যে কেউ প্রকাশ্য পাতায় যাচাই করতে পারেন।", ["a-ref", "a-receipt"]],
    ["Follow the progress on the public page, with the responsible agency and honest referral steps. Notices arrive inside the app.", "প্রকাশ্য পাতায় অগ্রগতি অনুসরণ করুন, সঙ্গে দায়িত্বপ্রাপ্ত সংস্থা ও সৎ রেফারেল-ধাপ। বিজ্ঞপ্তি অ্যাপের ভেতরেই আসে।", ["b-page", "b-timeline", "b-agency", "b-notify"]],
    ["Read the official reply, see before-and-after photos, then rate the result, reopen it or appeal.", "সরকারি উত্তর পড়ুন, আগে-পরের ছবি দেখুন, তারপর ফলাফলে মত দিন, আবার খুলুন বা আপিল করুন।", ["b-reply", "b-photos", "b-feedback"]],
  ])}
  ${h3("An MP office: from the queue to resolution", "এমপির অফিস: সারি থেকে সমাধান পর্যন্ত")}
  ${journey([
    ["Sign in. Powerful roles are meant to use a second step; it is available, with recovery codes, but not enforced until the team switches it on.", "সাইন ইন করুন। ক্ষমতাবান ভূমিকার জন্য দ্বিতীয় ধাপ ব্যবহারের কথা; এটি পুনরুদ্ধার-কোডসহ আছে, কিন্তু দল চালু না করা পর্যন্ত বাধ্যতামূলক নয়।", ["e-mfa"]],
    ["Open the queue and filter it by area, status or category.", "সারি খুলুন এবং এলাকা, অবস্থা বা ধরন অনুযায়ী ছাঁকুন।", ["d-queue"]],
    ["See why a case ranks where it does: two gauges and the visible parts of the priority.", "একটি অভিযোগ কেন এই অবস্থানে, তা দেখুন: দুটি মাপক ও অগ্রাধিকারের দৃশ্যমান অংশ।", ["d-gauges"]],
    ["Open the case. The copilot summarises it and points to numbered facts from the case.", "অভিযোগটি খুলুন। সহায়ক সারাংশ দেয় এবং অভিযোগের সংখ্যাযুক্ত তথ্যের উল্লেখ করে।", ["d-case", "d-copilot", "e-cite"]],
    ["Check for duplicates and read the agency suggestion with its source.", "একই রকম অভিযোগ আছে কি না দেখুন এবং উৎসসহ সংস্থার পরামর্শ পড়ুন।", ["d-dups", "d-routing"]],
    ["Decide: accept, edit or dismiss the suggestion. The choice is recorded, and a status can change only by an allowed move.", "সিদ্ধান্ত নিন: পরামর্শ গ্রহণ, সম্পাদনা বা বাতিল। পছন্দটি লেখা থাকে, আর অবস্থা বদলানো যায় শুধু অনুমোদিত ধাপে।", ["e-human", "d-states"]],
    ["Refer the case to the right agency, with honest steps shown to the citizen.", "সঠিক সংস্থার কাছে অভিযোগটি পাঠান; নাগরিককে সৎ ধাপগুলো দেখানো হয়।", ["d-refer", "d-receipt"]],
    ["Reply to the citizen. A step checklist across agencies is built; a reminder ladder shows which rung a case has reached, but nothing is sent yet.", "নাগরিককে উত্তর দিন। সংস্থার ধাপভিত্তিক তালিকা তৈরি আছে; স্মারক-মই দেখায় অভিযোগ কোন ধাপে পৌঁছেছে, কিন্তু এখনো কিছু পাঠানো হয় না।", ["b-reply", "d-sla", "d-nudge", "d-checklist"]],
    ["Resolve the case and add the after photo. The citizen can rate the result.", "অভিযোগটি সমাধান করুন এবং পরের ছবি যোগ করুন। নাগরিক ফলাফলে মত দিতে পারেন।", ["b-photos", "b-feedback"]],
    ["Read the dashboard and the hotspot map, and post announcements to the area.", "ড্যাশবোর্ড ও ঘনত্বের মানচিত্র দেখুন এবং এলাকায় ঘোষণা দিন।", ["d-analytics", "d-hotmap", "d-announce"]],
    ["Every important action is written to an audit trail that cannot be edited.", "প্রতিটি গুরুত্বপূর্ণ কাজ এমন একটি অডিট-নথিতে লেখা হয়, যা বদলানো যায় না।", ["e-audit"]],
  ])}`);

  /* ---------- 6 ---------- */
  const ch6 = (table) => sec("ch6", 6, "How the functions help the five judging parts", "পাঁচটি বিচার-অংশে সুবিধাগুলো কীভাবে সাহায্য করে", `
  ${P("Under each judging part you will find the functions that support it. This shows where each function is meant to help; it is not a score. A planned function helps only once it is built. The filter works here too.",
      "প্রতিটি বিচার-অংশের নিচে সেই অংশে সাহায্য করে এমন সুবিধাগুলো আছে। এটি দেখায় কোন সুবিধা কোথায় কাজে লাগার কথা; এটি কোনো নম্বর নয়। পরিকল্পিত সুবিধা বানানো হলেই কেবল কাজে লাগবে। ফিল্টার এখানেও কাজ করে।")}
  ${table}`);

  /* ---------- 7 ---------- */
  const ch7 = sec("ch7", 7, "What is deliberately not in the final website", "যা ইচ্ছা করেই চূড়ান্ত ওয়েবসাইটে নেই", `
  ${P("The team looked at more ideas than it will build. These were set aside on purpose, for the reasons given. Some of them may come back after the cut line if there is time.",
      "দল যত ধারণা দেখেছে, তার সবকটি বানাবে না। নিচেরগুলো ইচ্ছা করেই সরিয়ে রাখা হয়েছে, কারণসহ। সময় থাকলে কয়েকটি সীমারেখার পরে ফিরে আসতে পারে।")}
  ${ul([
    ["Taking reports by phone call. It is large and risky, and needs telephone contracts and call-recording rules.", "ফোনকলে অভিযোগ নেওয়া। এটি বড় ও ঝুঁকিপূর্ণ; টেলিফোনের চুক্তি ও কথা রেকর্ডের নিয়ম লাগে।"],
    ["Entering paper forms or bulk support typed in by volunteers. It is large, and it would make fake support easy. (A volunteer helping one person at a time is different, and it is built.)", "কাগজের ফর্ম বা স্বেচ্ছাসেবকদের গণহারে টাইপ করা সমর্থন যোগ করা। এটি বড় কাজ, আর এতে ভুয়া সমর্থন ঢোকানো সহজ হয়ে যেত। (একজন স্বেচ্ছাসেবক এক সময়ে একজনকে সাহায্য করা আলাদা, আর তা তৈরি আছে।)"],
    ["Showing how support for an idea is spread across wards or unions. Each account would first need a ward or union.", "একটি প্রস্তাবের সমর্থন ওয়ার্ড বা ইউনিয়ন অনুযায়ী কেমন ছড়ানো, তা দেখানো। এজন্য আগে প্রতিটি অ্যাকাউন্টে ওয়ার্ড বা ইউনিয়ন থাকা দরকার।"],
    ["A group of smaller participation tools: comparing priorities in pairs, a budget basket, marking a place on a map for an idea, following a representative and a regular digest. Medium value; maybe later.", "কয়েকটি ছোট অংশগ্রহণ-সরঞ্জাম: জোড়ায় জোড়ায় অগ্রাধিকার তুলনা, বাজেটের ঝুড়ি, প্রস্তাবের জন্য মানচিত্রে জায়গা চিহ্নিত করা, প্রতিনিধিকে অনুসরণ ও নিয়মিত সারাংশ। মাঝারি মূল্য; হয়তো পরে।"],
    ["A rainfall strip and automatic hazard alerts. A wrong or late warning is dangerous in a public-safety area. Alerts posted by staff, with an issuer, a source link and an expiry, may come later.", "বৃষ্টির পট্টি ও স্বয়ংক্রিয় বিপদ-সতর্কতা। জননিরাপত্তার ক্ষেত্রে ভুল বা দেরির সতর্কতা বিপজ্জনক। কর্মীদের দেওয়া সতর্কতা (প্রদানকারী, উৎসের লিংক ও মেয়াদসহ) পরে আসতে পারে।"],
    ["One more chat-app channel besides SMS and WhatsApp. Low value for the judges, and another surface to keep secure.", "এসএমএস ও হোয়াটসঅ্যাপের বাইরে আরও একটি চ্যাট-অ্যাপের মাধ্যম। বিচারকদের জন্য মূল্য কম, আর নিরাপদ রাখার জন্য আরও একটি জায়গা বাড়ে।"],
    ["Checking project prices against standard unit rates, and comparing spending with progress. It needs published schedules and review, and a wrong figure would do harm.", "প্রকল্পের দাম নির্ধারিত একক-হারের সঙ্গে মেলানো এবং খরচের সঙ্গে অগ্রগতির তুলনা। এজন্য প্রকাশিত তালিকা ও পর্যালোচনা লাগে, আর ভুল সংখ্যা ক্ষতি করবে।"],
    ["Written guides for each public service. Each guide needs checked content and someone to own it. (The helper that names which office handles a problem has since been built.)", "প্রতিটি সরকারি সেবার লিখিত নির্দেশিকা। প্রতিটির যাচাই করা লেখা ও একজন দায়িত্বশীল মানুষ লাগে। (কোন সমস্যা কোন অফিস দেখে, তা বলে দেওয়া সহায়কটি এর মধ্যে তৈরি হয়েছে।)"],
  ])}
  ${P("Beyond this list, the team will set a cut-line date. Planned items that are not finished by then are dropped, not rushed (see the priority line on each planned entry).",
      "এই তালিকার বাইরে, দল একটি সীমারেখার তারিখ ঠিক করবে। তার মধ্যে যে পরিকল্পিত সুবিধা শেষ হবে না, তা বাদ যাবে, তাড়াহুড়ো করে বানানো হবে না (প্রতিটি পরিকল্পিত এন্ট্রির অগ্রাধিকারের লাইন দেখুন)।", "note")}`);

  /* ---------- 8 ---------- */
  const confirm = [
    ["The judge address, and whether the test site is running. The plan says the test site is paused and answers “unavailable”. This book could not open the live site.", "বিচারকদের জন্য ঠিকানা এবং পরীক্ষামূলক সাইট চালু আছে কি না। পরিকল্পনায় বলা আছে সাইটটি বিরতিতে এবং “অনুপলব্ধ” উত্তর দিচ্ছে। এই বই চালু সাইট খুলে দেখতে পারেনি।"],
    ["Whether the page settings will be added to the live host and the site turned back on. All feature switches are on in the database (11 December), but the page settings are set only on a team computer.", "চালু হোস্টে পাতার সেটিং যোগ করে সাইট আবার চালু করা হবে কি না। ডাটাবেসে সব সুবিধা-সুইচ চালু (১১ ডিসেম্বর), কিন্তু পাতার সেটিং আছে শুধু দলের একটি কম্পিউটারে।"],
    ["Whether the features work on the live database. The database changes are applied, but no full test of the app has been run against it; video upload has not been tried from a phone, no malware scanner is set up, and no daily history fingerprint has been recorded.", "চালু ডাটাবেসে সুবিধাগুলো কাজ করে কি না। ডাটাবেসের বদল প্রয়োগ হয়েছে, কিন্তু পুরো অ্যাপের পরীক্ষা সেখানে হয়নি; ফোন থেকে ভিডিও আপলোড পরখ হয়নি, ক্ষতিকর-ফাইল স্ক্যানার বসানো নেই, ইতিহাসের দৈনিক ফিঙ্গারপ্রিন্টও জমা হয়নি।"],
    ["Three database changes (0313 idea links, 0314 meeting decisions, 0315 staff reminders) are written but not applied to the live database; the features that need them stay Partial until the team applies them.", "তিনটি ডাটাবেসের বদল (০৩১৩ প্রস্তাবের লিংক, ০৩১৪ সভার সিদ্ধান্ত, ০৩১৫ কর্মীদের স্মরণ) লেখা আছে, কিন্তু চালু ডাটাবেসে প্রয়োগ হয়নি; যে সুবিধাগুলো এগুলো চায় তারা দল প্রয়োগ না করা পর্যন্ত “আংশিক” থাকবে।"],
    ["Whether one-click demo logins are on at judging. The code says to turn them off and delete the demo accounts before real users arrive.", "বিচারের সময় এক ক্লিকের ডেমো লগইন চালু থাকবে কি না। কোডে বলা আছে, প্রকৃত ব্যবহারকারী আসার আগে তা বন্ধ করে ডেমো অ্যাকাউন্ট মুছতে হবে।"],
    ["Where the data lives and where the AI provider processes text. The draft document names a Sydney data region; the AI provider’s processing location is not confirmed.", "তথ্য কোথায় থাকে এবং এআই-সেবাদাতা কোথায় লেখা প্রক্রিয়া করে। খসড়া নথিতে সিডনির একটি ডেটা-অঞ্চলের কথা আছে; এআই-সেবাদাতার প্রক্রিয়ার জায়গা নিশ্চিত নয়।"],
    ["Retention periods (several are marked “proposed”), and whether voice recordings or transcripts are stored.", "তথ্য রাখার মেয়াদ (কয়েকটি “প্রস্তাবিত” চিহ্নিত) এবং কণ্ঠের রেকর্ডিং বা লিখিত রূপ সংরক্ষিত হয় কি না।"],
    ["A native Bangla speaker has not signed off the wording.", "কোনো বাংলাভাষী এখনো লেখাগুলো অনুমোদন করেননি।"],
    ["Legal review is pending for the privacy notice, the impact assessment, the terms, the Right to Information help rules, the open-data licence and the volunteer rules.", "গোপনীয়তা-নোটিশ, প্রভাব-মূল্যায়ন, শর্ত, তথ্য অধিকারের সহায়তার নিয়ম, উন্মুক্ত তথ্যের লাইসেন্স ও স্বেচ্ছাসেবকদের নিয়মের আইনি পর্যালোচনা বাকি।"],
    ["There has been no independent security test. Two-step sign-in is not enforced, and request limits are kept in memory on each server instance.", "কোনো স্বাধীন নিরাপত্তা-পরীক্ষা হয়নি। দুই-ধাপের সাইন ইন বাধ্যতামূলক নয়, আর অনুরোধের সীমা প্রতিটি সার্ভারের মেমরিতে রাখা।"],
    ["Provider accounts and keys for SMS, WhatsApp, email, phone push, speech and search-by-meaning. None is confirmed, so no real message has been sent through them.", "এসএমএস, হোয়াটসঅ্যাপ, ইমেইল, ফোনে বার্তা, কণ্ঠ ও অর্থ-ভিত্তিক খোঁজের সেবাদাতার অ্যাকাউন্ট ও চাবি। কিছুই নিশ্চিত নয়, তাই এগুলো দিয়ে কোনো আসল বার্তা যায়নি।"],
    ["The AI numbers come from synthetic cases, one run on 16 November 2026. There is no test on real citizens, and copilot reply quality and Bangla speech accuracy have not been scored.", "এআই-র সংখ্যা কৃত্রিম নমুনার, ১৬ নভেম্বর ২০২৬-এর একটি পরীক্ষার। প্রকৃত নাগরিকদের নিয়ে পরীক্ষা নেই, আর সহায়কের উত্তরের মান ও বাংলা কথার নির্ভুলতা মাপা হয়নি।"],
    ["The emergency wording is a draft that awaits the team’s approval and a native review.", "জরুরি অবস্থার লেখাটি খসড়া, দলের অনুমোদন ও বাংলাভাষীর পর্যালোচনার অপেক্ষায়।"],
    ["Figures and interview or survey evidence on the size of the problem are missing, and the team and collaborators documents are templates that only the team can fill. Drafts exist for scalability, ethics and how AI was used to build the product.", "সমস্যার আকারের সংখ্যা ও সাক্ষাৎকার বা জরিপের প্রমাণ নেই, আর দল ও সহযোগীদের নথি শুধু ছাঁচ, যা শুধু দল পূরণ করতে পারে। স্কেলযোগ্যতা, নৈতিকতা ও পণ্যটি বানাতে এআই-র ব্যবহারের খসড়া আছে।"],
    ["No real pilot office exists, so there is no measured time saved, no measured cost and no result from real use.", "কোনো আসল পাইলট অফিস নেই, তাই মাপা সময়ের সাশ্রয়, মাপা খরচ বা প্রকৃত ব্যবহারের ফল নেই।"],
    ["The “hero” feature (AI themes with source links) is built, but it has been tested only on invented cases and has not been tried on the live database or with a real model.", "“মুখ্য” সুবিধা (উৎস-লিংকসহ এআই-বিষয়বস্তু) তৈরি আছে, কিন্তু শুধু বানানো নমুনায় পরীক্ষিত এবং চালু ডাটাবেসে বা আসল মডেলে পরখ হয়নি।"],
    ["Screen-reader use on real phones, and Bangla conjunct letters on cheap, older Android phones, have not been checked on real devices.", "আসল ফোনে স্ক্রিন রিডারের ব্যবহার এবং সস্তা, পুরোনো অ্যান্ড্রয়েডে বাংলা যুক্তাক্ষর আসল ডিভাইসে দেখা হয়নি।"],
  ];
  const ch8 = (table) => sec("ch8", 8, "Counts and open facts", "সংখ্যা ও যা নিশ্চিত করা বাকি", `
  ${h3("How many functions are Built, Partial and Planned", "কয়টি সুবিধা তৈরি, আংশিক ও পরিকল্পিত")}
  ${P(`Of ${num(TOTAL.total)} functions, ${num(TOTAL.built)} are Built, ${num(TOTAL.partial)} are Partial and ${num(TOTAL.planned)} are Planned. The counts are made from the entries in chapter 4, not typed by hand. Entries differ in size, so the counts say how many items there are, not how much of the work is done.`,
      `${num(TOTAL.total)}টি সুবিধার মধ্যে ${num(TOTAL.built)}টি তৈরি আছে, ${num(TOTAL.partial)}টি আংশিক এবং ${num(TOTAL.planned)}টি পরিকল্পিত। সংখ্যাগুলো চতুর্থ অধ্যায়ের এন্ট্রি থেকে গোনা, হাতে লেখা নয়। এন্ট্রিগুলো আকারে সমান নয়, তাই সংখ্যা বলে কয়টি সুবিধা আছে; কাজের কতটা শেষ, তা বলে না।`)}
  ${table}
  ${h3("To be confirmed by the team", "দলকে নিশ্চিত করতে হবে")}
  ${P("This book could not confirm the facts below from the project files, so it does not claim them.",
      "নিচের তথ্যগুলো প্রকল্পের ফাইল থেকে এই বই নিশ্চিত করতে পারেনি, তাই এগুলো দাবি করা হয়নি।")}
  <ol class="confirm">${confirm.map(([en, b]) => li(en, b)).join("")}</ol>`);

  /* ---------- 9 ---------- */
  const gloss = [
    ["Built / Partial / Planned", "তৈরি আছে / আংশিক / পরিকল্পিত", "The three status chips (see chapter 1).", "তিনটি অবস্থা-চিহ্ন (অধ্যায় ১ দেখুন)।"],
    ["Work package (WP)", "কাজের প্যাকেজ (WP)", "A numbered piece of work in the team’s master plan.", "দলের মাস্টার প্ল্যানের একটি নম্বর-দেওয়া কাজের অংশ।"],
    ["Master plan", "মাস্টার প্ল্যান", "The team’s ordered list of work still to do before the final website.", "চূড়ান্ত ওয়েবসাইটের আগে বাকি কাজের দলের ক্রমানুসারে সাজানো তালিকা।"],
    ["Cut line", "সীমারেখা", "The date after which no new feature starts. Unfinished items are dropped.", "যে তারিখের পর আর কোনো নতুন সুবিধা শুরু হবে না। অসমাপ্ত সুবিধা বাদ যায়।"],
    ["Reference ID", "রেফারেন্স নম্বর", "The code a citizen gets after sending, used to find the report later.", "পাঠানোর পর নাগরিক যে কোড পান, যা দিয়ে পরে অভিযোগটি খুঁজে পাওয়া যায়।"],
    ["Triage", "অগ্রাধিকার বাছাই", "Sorting cases so the most urgent or important are seen first.", "অভিযোগগুলো এমনভাবে সাজানো যাতে সবচেয়ে জরুরি বা গুরুত্বপূর্ণ আগে চোখে পড়ে।"],
    ["Copilot", "সহায়ক (কোপাইলট)", "The AI helper in the office that summarises a case and suggests next steps, citing the case facts. A person decides.", "অফিসের এআই-সহায়ক, যে অভিযোগের সারাংশ দেয় ও পরের ধাপ সুপারিশ করে এবং অভিযোগের তথ্য উল্লেখ করে। সিদ্ধান্ত নেয় মানুষ।"],
    ["AI draft", "এআই-খসড়া", "A first version of a report written by the AI for the citizen to check and change.", "এআই-র লেখা অভিযোগের প্রথম রূপ, যা নাগরিক দেখে বদলাতে পারেন।"],
    ["Fallback", "বিকল্প পদ্ধতি", "A simpler way that works when the AI is off or fails, such as keyword matching.", "এআই বন্ধ বা ব্যর্থ হলে চলে এমন সহজ পদ্ধতি, যেমন শব্দ মেলানো।"],
    ["Redaction", "ব্যক্তিগত তথ্য সরানো", "Replacing phone, email and ID numbers with placeholders.", "ফোন, ইমেইল ও পরিচয়ের নম্বর বদলে স্থানধারক বসানো।"],
    ["Audit trail", "অডিট-নথি", "A record of important actions that cannot be edited or deleted.", "গুরুত্বপূর্ণ কাজের নথি, যা বদলানো বা মোছা যায় না।"],
    ["Tamper-evident", "ছেড়াফাড়া ধরা পড়ে", "Built so that any later change to a record can be detected. It is not “blockchain”.", "এমনভাবে বানানো যাতে নথিতে পরে কোনো বদল ধরা যায়। এটি “ব্লকচেইন” নয়।"],
    ["Row-level access rules", "সারি-ভিত্তিক প্রবেশের নিয়ম", "Rules inside the database that decide which rows each person may read or change.", "ডাটাবেসের ভেতরের নিয়ম, যা ঠিক করে প্রত্যেকে কোন সারি পড়তে বা বদলাতে পারবেন।"],
    ["Live / sample / demo / planned labels", "চালু / নমুনা / ডেমো / পরিকল্পিত লেবেল", "Four labels on records and features, so nothing looks more real than it is.", "তথ্য ও সুবিধার ওপর চারটি লেবেল, যাতে কিছুই আসলের চেয়ে বেশি বাস্তব না দেখায়।"],
    ["Demo mode", "ডেমো মোড", "A switch that shows sample data in your own browser. Nothing real is written.", "একটি সুইচ, যা আপনার ব্রাউজারে নমুনা তথ্য দেখায়। আসল কিছু লেখা হয় না।"],
    ["Page switch and database switch", "পাতার সুইচ ও ডাটাবেস-সুইচ", "A page shows only when both are on: one is a setting on the host, the other a row in the database.", "দুটিই চালু থাকলে পাতা দেখা যায়: একটি হোস্টের সেটিং, অন্যটি ডাটাবেসের।"],
    ["Release 1.1 and Release 2", "রিলিজ ১.১ ও রিলিজ ২", "Two groups of features that can each be switched on together.", "দুটি সুবিধা-গুচ্ছ, প্রতিটি একসঙ্গে চালু করা যায়।"],
    ["Knowledge graph", "জ্ঞান-গ্রাফ", "A small map that links problem words, problem types and the offices that deal with them.", "সমস্যার শব্দ, ধরন ও দায়িত্বশীল দপ্তরকে জোড়া দেওয়া ছোট মানচিত্র।"],
    ["Local model", "স্থানীয় মডেল", "An AI model that runs on your own computer.", "যে এআই-মডেল নিজের কম্পিউটারেই চলে।"],
    ["Fine-tuning", "ফাইন-টিউনিং", "Training a ready model a little more on your own examples.", "তৈরি মডেলকে নিজের উদাহরণ দিয়ে আরেকটু শেখানো।"],
    ["Installable web app (PWA)", "ইনস্টলযোগ্য ওয়েব অ্যাপ (পিডব্লিউএ)", "A website that can be added to the phone’s home screen and opens like an app.", "ফোনের হোম স্ক্রিনে যোগ করা যায় এবং অ্যাপের মতো খোলে, এমন ওয়েবসাইট।"],
    ["Banglish", "বাংলিশ", "Bangla written in English letters, for example “rasta bhanga”.", "ইংরেজি হরফে লেখা বাংলা, যেমন “rasta bhanga”।"],
    ["Reply-time target (SLA)", "উত্তরের সময়সীমা (এসএলএ)", "The time within which an office aims to reply.", "যে সময়ের মধ্যে অফিস উত্তর দিতে চায়।"],
    ["Referral", "রেফারেল", "Passing a case to the agency that handles it.", "অভিযোগটি যে সংস্থা দেখে, তার কাছে পাঠানো।"],
    ["Consultation", "পরামর্শ সভা", "A structured way for the MP to ask the public about an issue and report back.", "কোনো বিষয়ে এমপির জনগণের মত নেওয়ার ও ফলাফল জানানোর গোছানো উপায়।"],
    ["Participatory budgeting", "অংশগ্রহণমূলক বাজেট", "Letting residents say how a part of a budget should be used.", "বাজেটের একটি অংশ কীভাবে খরচ হবে, তা বাসিন্দাদের বলতে দেওয়া।"],
    ["Right to Information (RTI)", "তথ্য অধিকার", "The legal right to ask public bodies for information.", "সরকারি প্রতিষ্ঠানের কাছে তথ্য চাওয়ার আইনি অধিকার।"],
    ["Open data", "উন্মুক্ত তথ্য", "Public data that anyone can download, with small groups hidden.", "যে কেউ নামাতে পারেন এমন প্রকাশ্য তথ্য, ছোট দল লুকানো।"],
    ["MCP", "এমসিপি", "A standard way for an AI assistant to connect to a service’s data and tools.", "এআই-সহকারীকে কোনো সেবার তথ্য ও সরঞ্জামের সঙ্গে জোড়ার একটি প্রচলিত উপায়।"],
    ["Judging parts", "বিচার-অংশ", "The five areas the judges score: innovation, technical excellence, business value, global scalability and impact, responsible AI and presentation.", "বিচারকরা যে পাঁচটি দিকে নম্বর দেন: উদ্ভাবন, প্রযুক্তিগত উৎকর্ষ, ব্যবসায়িক মূল্য, বৈশ্বিক স্কেলযোগ্যতা ও প্রভাব এবং দায়িত্বশীল এআই ও উপস্থাপনা।"],
  ];
  const ch9 = sec("ch9", 9, "Glossary", "শব্দের তালিকা", `
  <dl class="gloss">${gloss.map(([ten, tbn, den, dbn]) => `<dt>${bi(ten, tbn)}</dt><dd>${P(den, dbn)}</dd>`).join("")}</dl>`);

  const footer = `${bi("Jonokotha is not an official government system. The data in the demo is sample data. Built chips were checked against files in the project folder on 12 December 2026.",
      `জনকথা কোনো সরকারি ব্যবস্থা নয়। ডেমোর তথ্য নমুনা তথ্য। “তৈরি আছে” চিহ্নগুলো ${bn(12)} ডিসেম্বর ${bn(2026)} তারিখে প্রকল্পের ফোল্ডারের ফাইলের সঙ্গে মিলিয়ে দেখা।`)} <a class="toplink" href="#top">${bi("Back to top", "ওপরে ফিরুন")}</a>`;

  return { nav, cover, ch1, ch2, ch3, ch4intro, ch5, ch6, ch7, ch8, ch9, footer };
}
