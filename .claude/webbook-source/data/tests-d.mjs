import { T } from "./tests-h.mjs";

/* ---------- D. The MP office. Office tests need a TEST report sent by the citizen into the sample area. ---------- */
T("d-queue", "staff", "/office", [
  "Sign in as office manager and search a word from your test report.|অফিস ম্যানেজার হিসেবে সাইন ইন করে পরীক্ষার রিপোর্টের একটি শব্দ খুঁজুন।",
  "Filter by status and type, and save the filter.|অবস্থা ও ধরন দিয়ে বাছুন, ফিল্টারটি রাখুন।",
  "Tick two reports, assign them and confirm. Press the CSV export.|দুটি রিপোর্টে টিক দিয়ে দায়িত্ব দিন ও নিশ্চিত করুন। CSV নামান।",
], "Counts by status show, search and filters work, a confirmation appears, and the file downloads.|অবস্থাভিত্তিক সংখ্যা দেখায়, খোঁজ ও বাছাই কাজ করে, নিশ্চিতকরণ আসে, ফাইল নামে।",
  { skip: "Some tiles can say a number is missing or cannot be counted when no goal or rating exists. There is no free priority sorting by hand.|লক্ষ্য বা রেটিং না থাকলে কিছু ঘরে লেখা থাকে গোনা যাচ্ছে না। হাতে অগ্রাধিকার সাজানো নেই।" });
T("d-case", "staff", "/office", [
  "Open your test report from the queue.|তালিকা থেকে পরীক্ষার রিপোর্ট খুলুন।",
  "Press “Assign to me”, write an internal note.|“আমি দায়িত্ব নিচ্ছি” চাপুন, অভ্যন্তরীণ নোট লিখুন।",
  "Open the public page of the same report.|একই রিপোর্টের প্রকাশ্য পাতা খুলুন।",
], "One page holds text, steps, history, notes, AI panel and buttons. The internal note is not public.|এক পাতায় লেখা, ধাপ, ইতিহাস, নোট, এআই অংশ ও বোতাম। অভ্যন্তরীণ নোট প্রকাশ্যে নেই।");
T("d-states", "staff", "/office", [
  "On a new test report, press “Acknowledge” (note of 10 letters or more).|নতুন পরীক্ষার রিপোর্টে “স্বীকৃতি দিন” চাপুন (১০ অক্ষরের বেশি নোট)।",
  "Then “Refer to agency”, then “Mark as resolved”.|তারপর “সংস্থার কাছে পাঠান”, তারপর “সমাধান হয়েছে”।",
  "Try a note shorter than 10 letters.|১০ অক্ষরের কম নোট দিয়ে দেখুন।",
], "Only the buttons that make sense show, short notes are refused, and history has one line per change.|শুধু প্রযোজ্য বোতাম আসে, ছোট নোট ফেরত যায়, ইতিহাসে প্রতি বদলে একটি লাইন।");
T("d-copilot", "staff", "/office", [
  "Open a test report and ask the AI copilot.|পরীক্ষার রিপোর্ট খুলে এআই কো-পাইলটকে বলুন।",
  "Read the summary and reply draft, check the facts they point to.|সারসংক্ষেপ ও উত্তরের খসড়া পড়ুন, যে তথ্যের উল্লেখ আছে তা মিলিয়ে দেখুন।",
  "Press Accept, Edit or Dismiss on each one.|প্রতিটিতে “মেনে নিন”, “বদলান” বা “বাদ দিন” চাপুন।",
], "Suggestions cite the case facts, say they are only suggestions, and your decision is saved. Nothing is sent by itself.|প্রস্তাব কেসের তথ্য দেখায়, বলে এটি কেবল প্রস্তাব, আপনার সিদ্ধান্ত রাখা হয়। নিজে থেকে কিছু যায় না।",
  { key: true, skip: "Without an AI key a rule-based answer shows and says so.|এআই কী না থাকলে নিয়মভিত্তিক উত্তর আসে ও তা লেখা থাকে।" });
T("d-routing", "staff", "/office", [
  "Open a road test report and find the suggested agency.|রাস্তার পরীক্ষার রিপোর্ট খুলে প্রস্তাবিত সংস্থা দেখুন।",
  "Open the source link.|সূত্রের লিংক খুলুন।",
], "The agency shows with source name, link and check date, or says there is no confident suggestion.|সংস্থার সঙ্গে সূত্রের নাম, লিংক ও যাচাইয়ের তারিখ, নয়তো বলে নিশ্চিত প্রস্তাব নেই।", { key: true });
T("d-dups", "staff", "/office", [
  "Send two test reports of the same type with nearly the same words.|প্রায় একই কথায় একই ধরনের দুটি পরীক্ষার রিপোর্ট পাঠান।",
  "Open one in the office and look for duplicates.|অফিসে একটি খুলে ডুপ্লিকেট খুঁজুন।",
], "Possible duplicates show with reasons; marking one is your own separate action.|সম্ভাব্য মিল কারণসহ দেখায়; চিহ্নিত করা আপনার আলাদা কাজ।",
  { key: true, skip: "Without an embeddings key it says “baseline only” and many matches are wrong. That is expected.|এমবেডিং কী না থাকলে “শুধু সাধারণ পদ্ধতি” লেখা আসে এবং অনেক মিল ভুল হয়। এটি স্বাভাবিক।" });
T("d-sla", "admin staff", "/office", [
  "Without an admin login: as office manager open /office and read the reply goal column.|অ্যাডমিন লগইন ছাড়া: অফিস ম্যানেজার হিসেবে /office খুলে সাড়ার লক্ষ্যের ঘর দেখুন।",
  "With admin: open /admin/categories, set a target, then send a new report.|অ্যাডমিন থাকলে /admin/categories-এ লক্ষ্য দিন, তারপর নতুন রিপোর্ট পাঠান।",
], "Cases show their reply goal or “no goal set”, and late ones are counted.|কেসে সাড়ার লক্ষ্য বা “লক্ষ্য নেই” দেখায়, দেরিগুলো গোনা হয়।",
  { skip: "Changing targets affects the live office; ask the team lead first.|লক্ষ্য বদলালে চালু অফিসে প্রভাব পড়ে; আগে দলনেতাকে জিজ্ঞাসা করুন।" });
T("d-refer", "staff citizen", "/office", [
  "On a road test report press “Refer to agency” with a note.|রাস্তার পরীক্ষার রিপোর্টে নোটসহ “সংস্থার কাছে পাঠান” চাপুন।",
  "Open the public page as the citizen.|নাগরিক হিসেবে প্রকাশ্য পাতা খুলুন।",
], "The case shows referred. The page says sent does not mean the agency registered it.|কেস “সংস্থায় পাঠানো” হয়। পাতায় লেখা থাকে পাঠানো মানে সংস্থা নিজের খাতায় তুলেছে নয়।");
T("d-liaison", "liaison staff", "/office/agency", [
  "First refer a road test report to the agency as office manager.|আগে অফিস ম্যানেজার হিসেবে রাস্তার পরীক্ষার রিপোর্ট সংস্থায় পাঠান।",
  "Sign in as agency liaison, open the case, add a note and confirm receipt.|সংস্থার প্রতিনিধি হিসেবে সাইন ইন করে কেস খুলুন, নোট দিন ও পাওয়া নিশ্চিত করুন।",
  "Give a reference number, then close with evidence.|একটি রেফারেন্স নম্বর দিন, তারপর প্রমাণসহ বন্ধ করুন।",
], "Only cases sent to that agency show, with no reporter details and no internal notes.|শুধু ওই সংস্থায় পাঠানো কেস দেখায়, জানানো ব্যক্তির তথ্য ও অভ্যন্তরীণ নোট ছাড়া।",
  { skip: "The demo liaison is for one agency (LGED, roads). Other types may not appear.|ডেমো প্রতিনিধি একটি সংস্থার (এলজিইডি, রাস্তা)। অন্য ধরন নাও আসতে পারে।" });
T("d-receipt", "nobody", "", [], "",
  { no: "An outside agency must send a signed message with its own key. None exists.|বাইরের সংস্থাকে নিজের কী দিয়ে স্বাক্ষরিত বার্তা পাঠাতে হয়। এমন কিছু নেই।", skip: "“Officially registered” never turning on is correct.|“সংস্থা নিজের খাতায় তুলেছে” চালু না হওয়া সঠিক।" });
T("d-analytics", "staff mp", "/office/analytics", [
  "Open /office/analytics and /office/kpis.|/office/analytics ও /office/kpis খুলুন।",
  "Compare one count with the queue on /office.|/office-এর তালিকার সঙ্গে একটি সংখ্যা মিলিয়ে দেখুন।",
], "Charts print each value, each measure has a definition and period, empty tiles stay empty.|চার্টে প্রতিটি মান লেখা, প্রতিটি সূচকের সংজ্ঞা ও সময়, তথ্য না থাকলে ফাঁকা।");
T("d-hotmap", "visitor admin", "/area", [
  "On the area page turn on the colour view of where reports pile up.|এলাকার পাতায় সমস্যা বেশি জমার রঙিন দৃশ্য চালু করুন।",
  "With admin, also open /admin/stats.|অ্যাডমিন থাকলে /admin/stats-ও খুলুন।",
], "Squares with fewer than 5 reports are not shown.|৫-এর কম রিপোর্টের ঘর দেখায় না।",
  { skip: "With few reports the map says no square has 5 or more.|রিপোর্ট কম হলে বলে কোনো ঘরে ৫টি নেই।" });
T("d-batch", "staff", "/office", [
  "Tick two or three test reports and press the batch action (take them, or “we got it”).|দুই-তিনটি পরীক্ষার রিপোর্টে টিক দিয়ে একসঙ্গে কাজটি করুন (দায়িত্ব নেওয়া বা “পেয়েছি”)।",
  "Read the confirmation, then confirm.|নিশ্চিতকরণ পড়ে নিশ্চিত করুন।",
], "It shows how many will be skipped, then reports done and not done.|কয়টি বাদ যাবে দেখায়, তারপর কয়টি হলো ও হলো না জানায়।",
  { skip: "Resolve, forward and ask for information cannot be done in a batch.|সমাধান, পাঠানো ও তথ্য চাওয়া একসঙ্গে করা যায় না।" });
T("d-announce", "staff mp", "/office/announcements", [
  "Write a TEST announcement and publish it.|TEST ঘোষণা লিখে প্রকাশ করুন।",
  "If the MP approval setting is on, open /office/approvals as MP and approve it.|এমপির অনুমোদন চালু থাকলে এমপি হিসেবে /office/approvals খুলে অনুমোদন দিন।",
  "Withdraw the announcement.|ঘোষণাটি সরিয়ে নিন।",
], "A preview shows, confirmation is asked, and with approval on it waits for the MP.|প্রিভিউ দেখায়, নিশ্চিত করতে বলে, অনুমোদন চালু থাকলে এমপির অপেক্ষায় থাকে।",
  { skip: "This is the live database: always withdraw test announcements.|এটি আসল ডাটাবেস: পরীক্ষার ঘোষণা অবশ্যই সরিয়ে নিন।" });
T("d-questions", "staff citizen", "/office/questions", [
  "Send a question as citizen. As office manager, “Take it”, reply, then “Hand it back”.|নাগরিক হিসেবে প্রশ্ন পাঠান। অফিস ম্যানেজার হিসেবে “দায়িত্বে নিন”, উত্তর দিন, “ছেড়ে দিন”।",
], "Questions arrive in one inbox; a reply needs at least ten characters.|প্রশ্ন এক ইনবক্সে আসে; উত্তর অন্তত দশ অক্ষরের।",
  { skip: "Giving a question to another staff member is not switched on.|অন্য কর্মীকে প্রশ্ন দেওয়া চালু নয়।" });
T("d-ideas", "staff", "/office/ideas", [
  "Open an idea, choose “planned”, “under consideration” or “not planned”.|একটি আইডিয়া খুলে “পরিকল্পিত”, “বিবেচনায়” বা “পরিকল্পনায় নেই” বাছুন।",
  "Try “not planned” without a reason.|কারণ ছাড়া “পরিকল্পনায় নেই” চেষ্টা করুন।",
], "A reason is demanded and shown to citizens.|কারণ চাওয়া হয় এবং তা নাগরিকরা দেখে।",
  { skip: "Only ideas already published by a moderator are here.|শুধু মডারেটরের প্রকাশিত আইডিয়া এখানে থাকে।" });
T("d-tools", "staff", "/office/polls", [
  "Open /office/polls, /office/consultations, /office/commitments and /office/priorities.|/office/polls, /office/consultations, /office/commitments ও /office/priorities খুলুন।",
  "On each, try to create a TEST item.|প্রতিটিতে TEST একটি তৈরি করে দেখুন।",
], "All four pages open and save drafts or items.|চারটি পাতা খোলে এবং খসড়া বা বিষয় রাখে।",
  { skip: "The detailed tests are in group C (polls, consultations, commitments, priorities).|বিস্তারিত পরীক্ষা গ্রুপ C-তে আছে (জরিপ, পরামর্শ, প্রতিশ্রুতি, অগ্রাধিকার)।" });
T("d-team", "staff", "/office/staff", [
  "Send an invitation to a made-up address such as test-person@example.invalid, then revoke it.|কাল্পনিক ঠিকানায় (test-person@example.invalid) আমন্ত্রণ পাঠিয়ে বাতিল করুন।",
  "Try to change your own role.|নিজের ভূমিকা বদলাতে চেষ্টা করুন।",
  "Do NOT change or suspend any demo account.|কোনো ডেমো অ্যাকাউন্ট বদলাবেন বা স্থগিত করবেন না।",
], "The invitation is listed and can be revoked. Your own row cannot be changed.|আমন্ত্রণ তালিকায় আসে ও বাতিল করা যায়। নিজের সারি বদলানো যায় না।",
  { skip: "No invitation email is sent. Suspending a shared demo account would lock out other testers.|আমন্ত্রণের ইমেইল যায় না। ডেমো অ্যাকাউন্ট স্থগিত করলে অন্য পরীক্ষকরা ঢুকতে পারবেন না।" });
T("d-help", "staff", "/office/help", [
  "Open the help page and press “Replay the tour”.|সাহায্য পাতা খুলে “ট্যুর আবার দেখুন” চাপুন।",
  "Go through the steps with Next and Back.|পরের ও আগের ধাপে যান।",
  "Switch the language and look again.|ভাষা বদলে আবার দেখুন।",
], "The tour and help work in Bangla and English.|ট্যুর ও সাহায্য বাংলা ও ইংরেজিতে কাজ করে।");
T("d-live", "staff citizen", "/office", [
  "Keep /office open as office manager in one browser.|এক ব্রাউজারে অফিস ম্যানেজার হিসেবে /office খোলা রাখুন।",
  "In another browser, send a new test report as citizen.|অন্য ব্রাউজারে নাগরিক হিসেবে নতুন পরীক্ষার রিপোর্ট পাঠান।",
  "Do not reload the first page.|প্রথম পাতাটি রিলোড করবেন না।",
], "The new report appears in the queue by itself.|নতুন রিপোর্ট নিজে থেকেই তালিকায় আসে।",
  { skip: "Never tried with a real staff session on a live server. Write down if you had to reload.|চালু সার্ভারে আসল কর্মী সেশনে কখনো পরীক্ষা হয়নি। রিলোড লাগলে লিখে রাখুন।" });
T("d-briefs", "staff", "/office", [
  "Look for “Weekly brief” on the office overview.|অফিসের পাতায় “সপ্তাহের খবর এক নজরে” খুঁজুন।",
  "If a draft shows, read the linked cases, then share it.|খসড়া থাকলে জোড়া কেস পড়ে প্রকাশ করুন।",
], "Numbers match the real counts and nothing reaches citizens until you share it.|সংখ্যা আসল গণনার সঙ্গে মেলে, আপনি প্রকাশ না করলে নাগরিক দেখে না।",
  { skip: "The weekly job is not scheduled and no real model has run it, so “not switched on” is expected: mark Cannot test.|সাপ্তাহিক কাজ নির্ধারিত নয় ও আসল মডেলে চলেনি, তাই “চালু হয়নি” স্বাভাবিক: “পরীক্ষা করা গেল না” দিন।" });
T("d-export", "staff", "/office", [
  "Export the queue as CSV and open it in a spreadsheet.|তালিকা CSV নামিয়ে স্প্রেডশিটে খুলুন।",
  "Print the page (preview) or save as PDF.|পাতা ছাপার প্রিভিউ দেখুন বা PDF রাখুন।",
], "Bangla text reads correctly and no cell runs as a formula.|বাংলা ঠিক পড়া যায়, কোনো ঘর সূত্র হিসেবে চলে না।");
T("d-gauges", "staff", "/office", [
  "Open a test report and find “How serious, how sure”.|পরীক্ষার রিপোর্ট খুলে “কতটা গুরুতর, কতটা নিশ্চিত” খুঁজুন।",
  "Open one with a danger word too.|বিপদের শব্দ আছে এমন একটিও খুলুন।",
], "Both gauges and the points behind them show; weak cases say no verdict; danger is never hidden.|দুটি মাপ ও পয়েন্টের কারণ দেখায়; দুর্বল কেসে মত দেয় না; বিপদ কখনো লুকায় না।",
  { skip: "The wording is not yet checked by a native reader.|ভাষা এখনো যাচাই করা হয়নি।" });
T("d-shadow", "admin", "/admin/shadow", [
  "Open the page and read the back-test result.|পাতা খুলে অতীত কেসের পরীক্ষার ফল পড়ুন।",
], "It says no case is changed and compares with the office's own decisions.|লেখা থাকে কোনো কেস বদলায় না, অফিসের সিদ্ধান্তের সঙ্গে তুলনা করে।",
  { skip: "Most rows say “no decision”: no screen lets staff set a priority yet.|বেশির ভাগে “সিদ্ধান্ত নেই”: কর্মীর অগ্রাধিকার বসানোর পর্দা এখনো নেই।" });
T("d-map", "staff", "/office/map", [
  "Press a few squares to select an area.|কয়েকটি ঘর চেপে এলাকা বাছুন।",
  "Try dragging a box with the mouse.|মাউস দিয়ে বাক্স টেনে দেখুন।",
  "Run the action and confirm.|কাজটি চালিয়ে নিশ্চিত করুন।",
], "The selected reports are counted and acted on after confirmation.|বাছা রিপোর্ট গোনা হয়, নিশ্চিত করার পর কাজ হয়।",
  { skip: "No street map is under the dots. Box drag was never tried in a real browser.|বিন্দুর নিচে রাস্তার মানচিত্র নেই। বাক্স টানা আসল ব্রাউজারে পরীক্ষা হয়নি।" });
T("d-gap", "staff", "/office/map", [
  "Find “Where few reports come in” and change the period (30, 90, 180 days).|“কোথায় কম খবর আসছে” খুঁজে সময় বদলান (৩০, ৯০, ১৮০ দিন)।",
], "Squares say no reports or fewer than 5; small counts stay hidden.|ঘরে “খবর আসেনি” বা “পাঁচটির কম”; ছোট সংখ্যা লুকানো।");
T("d-recurring", "staff citizen", "/office", [
  "Resolve a test report that has a pin.|পিনসহ একটি পরীক্ষার রিপোর্ট সমাধান করুন।",
  "Send a new one of the same type at the same pin.|একই পিনে একই ধরনের নতুন রিপোর্ট পাঠান।",
  "Look at the queue and the map.|তালিকা ও মানচিত্র দেখুন।",
], "The new report is flagged “Reported again after repair” with the earlier one.|নতুনটিতে আগেরটির উল্লেখসহ “মেরামতের পর আবার” চিহ্ন পড়ে।");
T("d-nudge", "staff", "/office", [
  "Look for “Which reports need a nudge” on /office or /office/map.|/office বা /office/map-এ “কোনটিতে তাগাদা দরকার” খুঁজুন।",
], "Late cases show their step (owner, manager, MP). No email, push or SMS is sent.|দেরি হওয়া কেস ধাপ দেখায় (দায়িত্বপ্রাপ্ত, ব্যবস্থাপক, এমপি)। ইমেইল, পুশ বা এসএমএস যায় না।",
  { skip: "It needs reply targets to be set and cases past them; with none, the list is empty.|সাড়ার লক্ষ্য ও তা পেরোনো কেস লাগে; না থাকলে তালিকা ফাঁকা।" });
T("d-checklist", "staff", "/office", [
  "Open a test case, add two steps under “Step by step”, mark one done, remove one.|কেস খুলে “ধাপে ধাপে কাজ”-এ দুটি ধাপ যোগ করুন, একটি হয়েছে দিন, একটি মুছুন।",
  "Open the public page.|প্রকাশ্য পাতা খুলুন।",
], "Steps are saved for the office only and never change the status.|ধাপ শুধু অফিসের জন্য রাখা হয়, অবস্থা বদলায় না।");
T("d-photoflag", "staff citizen", "/office", [
  "Send two test reports with exactly the same photo file.|ঠিক একই ছবির ফাইল দিয়ে দুটি পরীক্ষার রিপোর্ট পাঠান।",
  "Open one in the office.|অফিসে একটি খুলুন।",
], "A “Same photo” warning names the other report.|অন্য রিপোর্টের নামসহ “একই ছবি” সতর্কতা আসে।",
  { key: true, skip: "Only identical files are matched, not look-alike pictures.|শুধু হুবহু একই ফাইল ধরে, দেখতে একরকম ছবি নয়।" });
T("d-disaster", "staff visitor", "/office/announcements", [
  "Ask the team lead first: everyone in the area sees this.|আগে দলনেতাকে জিজ্ঞাসা করুন: এলাকার সবাই এটি দেখে।",
  "In “Flood and cyclone mode” choose Flood, write TEST and turn it on.|“বন্যা ও ঘূর্ণিঝড় মোড”-এ বন্যা বেছে TEST লিখে চালু করুন।",
  "Open the home page, then turn it off at once.|হোম পাতা দেখুন, তারপর সঙ্গে সঙ্গে বন্ধ করুন।",
], "A warning with emergency numbers appears on the home and area pages and goes away when off.|জরুরি নম্বরসহ সতর্কতা হোম ও এলাকার পাতায় আসে, বন্ধ করলে চলে যায়।",
  { skip: "There are no automatic hazard alerts.|স্বয়ংক্রিয় দুর্যোগ-সতর্কতা নেই।" });
T("d-reportcard", "staff visitor", "/results", [
  "Open the results page and press the report card link, then the QR poster link.|ফলাফল পাতায় রিপোর্ট কার্ডের লিংক, তারপর কিউআর পোস্টারের লিংক চাপুন।",
  "Look at both print previews and scan the QR with a phone.|দুটির ছাপার প্রিভিউ দেখুন, ফোনে কিউআর স্ক্যান করুন।",
], "Area figures print on one page and the QR opens the site.|এলাকার সংখ্যা এক পাতায় ছাপে, কিউআর সাইট খোলে।",
  { skip: "If your site runs on localhost, a phone cannot open the QR address.|সাইট নিজের কম্পিউটারে চললে ফোন থেকে কিউআর ঠিকানা খোলে না।" });
T("d-plans", "staff admin", "/office/plan", [
  "As office manager open /office/plan.|অফিস ম্যানেজার হিসেবে /office/plan খুলুন।",
  "With admin, open /admin/plans. Do not change any plan without the team lead.|অ্যাডমিন থাকলে /admin/plans খুলুন। দলনেতা ছাড়া কোনো প্ল্যান বদলাবেন না।",
], "The page says which tools the office has. With no plan, nothing is limited.|অফিসের কোন সরঞ্জাম আছে দেখায়। প্ল্যান না থাকলে কিছুই সীমিত নয়।");
T("d-usage", "staff", "/office/plan/statement", [
  "Open the page and print it (preview).|পাতা খুলে ছাপার প্রিভিউ দেখুন।",
], "It shows what the office used in a month, labelled pro-forma.|মাসে কী ব্যবহার হলো দেখায়, “প্রো-ফর্মা” লেখা থাকে।",
  { skip: "No payment is collected.|কোনো টাকা নেওয়া হয় না।" });
T("d-announcesms", "nobody", "", [], "",
  { no: "No SMS or WhatsApp provider account exists.|কোনো এসএমএস বা হোয়াটসঅ্যাপ সেবার অ্যাকাউন্ট নেই।", skip: "No message arriving on a phone is expected.|ফোনে কোনো বার্তা না আসা স্বাভাবিক।" });
T("d-aisort", "staff", "/office", [
  "As office manager, press “Sort the problems with AI”.|অফিস ম্যানেজার হিসেবে “এআই দিয়ে সমস্যাগুলো সাজান” চাপুন।",
  "On one case accept, change or ignore the suggestion.|একটি কেসে প্রস্তাব মানুন, বদলান বা বাদ দিন।",
], "Each case gets an urgency and one-sentence reason; emergencies stay on top.|প্রতিটি কেসে গুরুত্ব ও এক বাক্যে কারণ; জরুরি ঘটনা ওপরে থাকে।",
  { key: true, skip: "If there is no button, the page switch is off on your server: ask the team lead or mark Cannot test. Accuracy was never measured.|বোতাম না থাকলে সার্ভারে সুইচ বন্ধ: দলনেতাকে বলুন বা “পরীক্ষা করা গেল না” দিন। নির্ভুলতা কখনো মাপা হয়নি।" });
