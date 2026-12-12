import { T } from "./tests-h.mjs";

/* ---------- C. Civic participation ---------- */
T("c-ask", "citizen staff", "/ask", [
  "As demo citizen, choose “Private message”, write a TEST question and press “Send”.|ডেমো নাগরিক হিসেবে “ব্যক্তিগত বার্তা” বেছে TEST প্রশ্ন লিখে “পাঠান” চাপুন।",
  "As office manager, open /office/questions, press “Take it”, write a reply and send it.|অফিস ম্যানেজার হিসেবে /office/questions খুলে “আমার দায়িত্বে নিন” চাপুন, উত্তর লিখে পাঠান।",
  "As the citizen, open /ask/inbox.|নাগরিক হিসেবে /ask/inbox খুলুন।",
], "The reply is in the citizen's inbox. A private message is never public.|উত্তর নাগরিকের ইনবক্সে আসে। ব্যক্তিগত বার্তা প্রকাশ হয় না।",
  { skip: "A public question shows to others only after it is reviewed.|জনসমক্ষে প্রশ্ন যাচাইয়ের পরেই অন্যরা দেখে।" });
T("c-mp", "visitor", "/mp", [
  "Choose a district, then a thana, and open the representative page.|জেলা, তারপর থানা বেছে জনপ্রতিনিধির পাতা খুলুন।",
  "Open /mp/method.|/mp/method খুলুন।",
], "The page shows the person with a source, the date checked and the share of questions answered. The method page explains the numbers.|পাতায় ব্যক্তি, সূত্র, যাচাইয়ের তারিখ ও উত্তর দেওয়ার হার দেখায়। পদ্ধতির পাতা সংখ্যাগুলো বোঝায়।",
  { skip: "Some areas have no verified representative or contact yet. Sample data is marked.|কিছু এলাকায় যাচাই করা প্রতিনিধি বা যোগাযোগ নেই। নমুনা তথ্য চিহ্নিত থাকে।" });
T("c-ideas", "citizen moderator staff", "/ideas", [
  "As demo citizen, press “Share an idea” and submit one titled TEST.|ডেমো নাগরিক হিসেবে “আইডিয়া দিন” চেপে TEST শিরোনামে একটি জমা দিন।",
  "As moderator, open /admin/moderation and publish it (give a reason if asked).|মডারেটর হিসেবে /admin/moderation খুলে প্রকাশ করুন (কারণ চাইলে লিখুন)।",
  "As another account, open the idea, press “I support this” and add a comment or a point.|অন্য অ্যাকাউন্টে আইডিয়াটি খুলে “আমিও চাই” চাপুন, মন্তব্য বা পক্ষ-বিপক্ষের কথা লিখুন।",
  "As office manager, open /office/ideas and record a decision.|অফিস ম্যানেজার হিসেবে /office/ideas খুলে সিদ্ধান্ত লিখুন।",
], "The idea appears after review, support is counted, and the decision shows on the idea.|যাচাইয়ের পর আইডিয়া দেখা যায়, সমর্থন গোনা হয়, সিদ্ধান্ত আইডিয়ায় দেখায়।",
  { skip: "You cannot support your own idea.|নিজের আইডিয়ায় নিজে সমর্থন দেওয়া যায় না।" });
T("c-similar", "citizen", "/ideas/new", [
  "Type a title close to an idea that already exists (look at /ideas first).|আগে /ideas দেখে, বিদ্যমান কোনো আইডিয়ার কাছাকাছি শিরোনাম লিখুন।",
  "Wait a moment.|একটু অপেক্ষা করুন।",
], "A short list of similar ideas appears so you can support one instead.|একই রকম আইডিয়ার ছোট তালিকা আসে, যাতে সেটিতে সমর্থন দিতে পারেন।",
  { skip: "With no published ideas, nothing is suggested.|প্রকাশিত আইডিয়া না থাকলে কিছু দেখায় না।" });
T("c-clarity", "citizen", "/ideas/new", [
  "Write a title and a few lines of the problem.|শিরোনাম ও সমস্যার কয়েকটি লাইন লিখুন।",
  "Press “Ask for suggestions”.|“পরামর্শ চাই” চাপুন।",
], "Suggestions appear, and it says whether an AI or simple rules wrote them. Your text is not changed.|পরামর্শ আসে, এবং লেখা থাকে এআই না শব্দের নিয়ম থেকে এসেছে। আপনার লেখা বদলায় না।",
  { skip: "“Not switched on yet” means the server has this switched off: mark Cannot test.|“এখনো চালু হয়নি” লেখা এলে সার্ভারে বন্ধ আছে: “পরীক্ষা করা গেল না” দিন।" });
T("c-threshold", "staff citizen", "/office/settings", [
  "As office manager, set the number of supporters and the days to answer.|অফিস ম্যানেজার হিসেবে সমর্থকের সংখ্যা ও উত্তরের দিন ঠিক করুন।",
  "As citizen, open an idea and read the threshold box.|নাগরিক হিসেবে একটি আইডিয়া খুলে সীমার বাক্সটি পড়ুন।",
], "The idea shows the target, the progress and whether the office is awaiting, late or has answered.|আইডিয়ায় লক্ষ্য, অগ্রগতি এবং অফিস অপেক্ষায়, দেরি না উত্তর দিয়েছে তা দেখায়।",
  { skip: "Only supporters who follow the area count. Note the old values and put them back after testing.|শুধু যাঁরা এলাকা অনুসরণ করেন তাঁদের সমর্থন গোনা হয়। পুরনো মান লিখে রেখে পরীক্ষার পর ফিরিয়ে দিন।" });
T("c-polls", "staff citizen", "/polls", [
  "As office manager, open /office/polls, make a poll titled TEST with 2 choices and publish it.|অফিস ম্যানেজার হিসেবে /office/polls খুলে ২টি বিকল্পসহ TEST জরিপ বানিয়ে প্রকাশ করুন।",
  "As citizen, open /polls, vote, then try to vote again.|নাগরিক হিসেবে /polls খুলে ভোট দিন, আবার দিতে চেষ্টা করুন।",
  "As office manager, close the poll.|অফিস ম্যানেজার হিসেবে জরিপ বন্ধ করুন।",
], "One vote per person, live results while open, final results after closing.|একজনের একটিই ভোট, খোলা থাকতে সরাসরি ফল, বন্ধের পরে চূড়ান্ত ফল।");
T("c-surveys", "staff citizen", "/polls", [
  "Ask the team lead if the office has a published survey. If yes, open /polls and find “Surveys”.|অফিসের কোনো প্রকাশিত সার্ভে আছে কি না দলনেতাকে জিজ্ঞাসা করুন। থাকলে /polls খুলে “সার্ভে” খুঁজুন।",
  "Answer it once, then try again.|একবার উত্তর দিন, আবার চেষ্টা করুন।",
], "Your answers are sent once; a second try says you already answered.|উত্তর একবারই যায়; দ্বিতীয়বারে বলে আগেই দিয়েছেন।",
  { skip: "If it says no survey is open or not switched on, mark Cannot test.|কোনো সার্ভে খোলা নেই বা চালু হয়নি লেখা থাকলে “পরীক্ষা করা গেল না” দিন।" });
T("c-consult", "staff citizen", "/consultations", [
  "As office manager, open /office/consultations, make a TEST consultation with a few statements and open it.|অফিস ম্যানেজার হিসেবে /office/consultations খুলে কয়েকটি বাক্যসহ TEST পরামর্শ বানিয়ে খুলুন।",
  "As citizen, open /consultations and choose Agree, Disagree or Pass for each statement.|নাগরিক হিসেবে /consultations খুলে প্রতিটি বাক্যে একমত, দ্বিমত বা পাস দিন।",
  "As office manager, publish the report and open it.|অফিস ম্যানেজার হিসেবে প্রতিবেদন প্রকাশ করে খুলুন।",
], "One statement shows at a time, no replies. The report hides groups smaller than 5.|একবারে একটি বাক্য, কোনো জবাব দেওয়া যায় না। প্রতিবেদনে ৫-এর কম দল লুকানো থাকে।",
  { skip: "With few testers the report can be almost empty, because small groups are hidden.|পরীক্ষক কম হলে প্রতিবেদন প্রায় ফাঁকা থাকতে পারে, ছোট দল লুকানো হয় বলে।" });
T("c-priorities", "staff citizen", "/priorities", [
  "As office manager, open /office/priorities, make a TEST round with 3 or more needs and open it.|অফিস ম্যানেজার হিসেবে /office/priorities খুলে ৩টি বা বেশি প্রয়োজনসহ TEST রাউন্ড বানিয়ে খুলুন।",
  "As citizen, follow the area, open /priorities, pick up to five, order them and send.|নাগরিক হিসেবে এলাকা অনুসরণ করুন, /priorities খুলে পাঁচটি পর্যন্ত বেছে ক্রম দিয়ে পাঠান।",
], "Your list is accepted and the page says the result binds nobody.|তালিকা জমা হয়, পাতায় লেখা থাকে ফলাফল বাধ্যতামূলক নয়।",
  { skip: "Only verified accounts that follow the area can send a list.|শুধু যাচাই করা ও এলাকা অনুসরণ করা অ্যাকাউন্ট তালিকা পাঠাতে পারে।" });
T("c-budgeting", "staff citizen", "/budgeting", [
  "Ask the team lead first. As office manager, open /office/budgeting and make a TEST round with a few works.|আগে দলনেতাকে জিজ্ঞাসা করুন। অফিস ম্যানেজার হিসেবে /office/budgeting খুলে কয়েকটি কাজসহ TEST রাউন্ড বানান।",
  "As citizen, open /budgeting, press “Look and vote”, pick works and vote.|নাগরিক হিসেবে /budgeting খুলে “দেখে ভোট দিন” চাপুন, কাজ বেছে ভোট দিন।",
], "Voting respects the limits, and the result is shown as advisory.|ভোটে সীমা মানা হয়, ফলাফল পরামর্শমূলক বলে দেখায়।",
  { skip: "No office has run a real round. If the page says not switched on, mark Cannot test.|কোনো অফিস আসল রাউন্ড চালায়নি। “চালু হয়নি” লেখা থাকলে “পরীক্ষা করা গেল না” দিন।" });
T("c-budget", "staff admin visitor", "/budget", [
  "As office manager, open /office/budget and record a TEST document with its source link.|অফিস ম্যানেজার হিসেবে /office/budget খুলে সূত্রের লিংকসহ TEST নথি লিখুন।",
  "As administrator, open /admin/budget and verify it (needs an admin login).|অ্যাডমিন হিসেবে /admin/budget খুলে যাচাই করুন (অ্যাডমিন লগইন লাগে)।",
  "Open /budget.|/budget খুলুন।",
], "The figure shows only after a second person verifies it, with its source.|দ্বিতীয় ব্যক্তি যাচাই করলেই অঙ্কটি সূত্রসহ দেখায়।",
  { skip: "Without an admin login you can only check that the unverified entry is not public.|অ্যাডমিন লগইন না থাকলে শুধু দেখুন যে যাচাই ছাড়া লেখাটি প্রকাশ হয়নি।" });
T("c-projects", "staff citizen", "/projects", [
  "As office manager, open /office/projects and create a “New project” named TEST.|অফিস ম্যানেজার হিসেবে /office/projects খুলে TEST নামে “নতুন প্রকল্প” বানান।",
  "As citizen, open /projects, open it, press “Follow” and send feedback with a rating.|নাগরিক হিসেবে /projects খুলে প্রকল্পটি দেখুন, খবর রাখুন, রেটিংসহ মতামত দিন।",
], "Budget text, timeline and steps show; following and feedback work.|বাজেটের লেখা, সময়রেখা ও ধাপ দেখায়; অনুসরণ ও মতামত কাজ করে।",
  { skip: "Evidence files cannot be uploaded yet. With MP approval on, changes wait for the MP.|প্রমাণের ফাইল এখনো আপলোড হয় না। এমপির অনুমোদন চালু থাকলে বদল অপেক্ষায় থাকে।" });
T("c-checkins", "citizen staff", "/projects", [
  "As citizen, open a project and send a note (and a photo) under “What citizens saw”.|নাগরিক হিসেবে প্রকল্প খুলে “নাগরিকদের দেখা খবর” অংশে লেখা (ও ছবি) পাঠান।",
  "As office manager, open the citizen updates for that project and show or hide it.|অফিস ম্যানেজার হিসেবে ওই প্রকল্পের নাগরিক খবর খুলে দেখান বা লুকান।",
], "The note shows only after review and is marked “Citizen-submitted”.|যাচাইয়ের পরেই লেখাটি দেখায় এবং “নাগরিকের পাঠানো” চিহ্ন থাকে।",
  { key: true, skip: "If the photo does not go but the text does, note it (and whether you run your own server).|লেখা গেলেও ছবি না গেলে লিখুন (নিজের সার্ভার চালাচ্ছেন কি না সহ)।" });
T("c-commit", "staff visitor", "/office/commitments", [
  "As office manager, add a TEST commitment with a due date.|অফিস ম্যানেজার হিসেবে নির্ধারিত দিনসহ TEST প্রতিশ্রুতি যোগ করুন।",
  "Try “Delivered” without evidence, then “Delayed” without a reason.|প্রমাণ ছাড়া “সম্পন্ন” ও কারণ ছাড়া “দেরি” করতে চেষ্টা করুন।",
  "Open /commitments.|/commitments খুলুন।",
], "Both are refused until you add the evidence or the public reason. The public list shows the status.|প্রমাণ বা প্রকাশ্য কারণ না দিলে দুটিই ফেরত যায়। প্রকাশ্য তালিকায় অবস্থা দেখায়।");
T("c-mprecords", "admin visitor", "/mp-records", [
  "Open /mp-records as a visitor and read the page.|দর্শক হিসেবে /mp-records খুলে পড়ুন।",
  "With an admin login, add a record at /admin/mp-records and publish it with a second account.|অ্যাডমিন লগইন থাকলে /admin/mp-records-এ রেকর্ড যোগ করে দ্বিতীয় অ্যাকাউন্টে প্রকাশ করুন।",
], "No counts, ranks or scores anywhere. A record shows its source and check date.|কোথাও গুনতি, র‍্যাঙ্ক বা নম্বর নেই। রেকর্ডে সূত্র ও যাচাইয়ের তারিখ থাকে।",
  { skip: "The list is empty today; that is expected.|তালিকা এখন ফাঁকা; এটি স্বাভাবিক।" });
T("c-rti", "citizen", "/rti", [
  "Sign in and fill the form for an electronic copy request.|সাইন ইন করে ইলেকট্রনিক কপির আবেদনের ফর্ম পূরণ করুন।",
  "Make the draft and print it (preview only).|খসড়া বানিয়ে ছাপার প্রিভিউ দেখুন।",
], "A plain draft with an expected due date. Nothing is filed or sent for you.|প্রত্যাশিত তারিখসহ সাধারণ খসড়া। আপনার হয়ে কিছু জমা বা পাঠানো হয় না।",
  { skip: "Deadlines and wording are not checked by a lawyer yet; the page says so.|সময়সীমা ও ভাষা এখনো আইনজীবী যাচাই করেননি; পাতায় তা লেখা আছে।" });
T("c-opendata", "visitor", "/open-data", [
  "Open a dataset and press “Download CSV”.|একটি তথ্যসেট খুলে “টেবিল ফাইল নামান (CSV)” চাপুন।",
  "Open the file in a spreadsheet.|ফাইলটি স্প্রেডশিটে খুলুন।",
], "Counts download with a licence line. Figures under 5 are left out.|লাইসেন্সের লাইনসহ গণনা নামে। ৫-এর কম সংখ্যা বাদ থাকে।",
  { skip: "The licence is a placeholder. If it says datasets are not switched on, mark Cannot test.|লাইসেন্সটি সাময়িক। “তথ্যসেট চালু হয়নি” লেখা থাকলে “পরীক্ষা করা গেল না” দিন।" });
T("c-journey", "staff visitor", "/ideas", [
  "As office manager, open a published idea and link a commitment or project to it.|অফিস ম্যানেজার হিসেবে প্রকাশিত আইডিয়ার সঙ্গে প্রতিশ্রুতি বা প্রকল্প জুড়ুন।",
  "Open the idea page and read “What happened next with this idea”.|আইডিয়ার পাতায় “এই আইডিয়ার পরে কী হলো” পড়ুন।",
], "The linked commitment or project shows.|জোড়া প্রতিশ্রুতি বা প্রকল্প দেখায়।",
  { skip: "Links to consultations, polls and budget choices may show as not switched on. Never tried with real data.|পরামর্শসভা, জরিপ ও বাজেট বিকল্পের সঙ্গে জোড়া “চালু হয়নি” দেখাতে পারে। আসল তথ্যে কখনো পরীক্ষা হয়নি।" });
T("c-decisions", "visitor", "/transparency/decisions", [
  "Open the page after other tests have made ideas, commitments or announcements.|অন্য পরীক্ষায় আইডিয়া, প্রতিশ্রুতি বা ঘোষণা তৈরির পর পাতাটি খুলুন।",
], "Decisions are listed with date and reason, from public items only.|শুধু প্রকাশ্য বিষয় থেকে তারিখ ও কারণসহ সিদ্ধান্ত তালিকায় থাকে।",
  { skip: "With nothing decided yet the list is empty.|সিদ্ধান্ত না থাকলে তালিকা ফাঁকা থাকে।" });
T("c-realanswer", "citizen", "/ask/inbox", [
  "After the office has replied to your question, open it in the inbox.|অফিস আপনার প্রশ্নের উত্তর দিলে ইনবক্সে খুলুন।",
  "Answer “Did the office's reply give you a real answer?”, then change your answer.|“অফিসের উত্তরে কি আপনি সত্যিকারের জবাব পেয়েছেন?” এর উত্তর দিন, তারপর বদলান।",
], "Your choice is saved and can be changed. The public total is hidden until 10 answers.|পছন্দ রাখা হয় ও বদলানো যায়। ১০টি উত্তর না হলে মোট সংখ্যা লুকানো।",
  { skip: "The later reminder is not built. Never tried live.|পরে মনে করানোর বার্তা এখনো নেই। চালু সাইটে কখনো পরীক্ষা হয়নি।" });
T("c-iask", "citizen", "/ask", [
  "Ask the team lead for a published public question (or make one and have the moderator publish it).|প্রকাশিত জনসমক্ষে প্রশ্ন আছে কি না দেখুন (নয়তো একটি বানিয়ে মডারেটরকে দিয়ে প্রকাশ করান)।",
  "As another account, press “I also want to know this”.|অন্য অ্যাকাউন্টে “আমিও এটা জানতে চাই” চাপুন।",
], "It records you once. The number stays hidden while under 5. You cannot join your own question.|আপনাকে একবার গোনে। ৫-এর কম হলে সংখ্যা লুকানো। নিজের প্রশ্নে যোগ দেওয়া যায় না।");
T("c-askproject", "citizen visitor", "/projects", [
  "Open a project (or a budget line) and press “Ask about this”.|প্রকল্প (বা বাজেটের লাইন) খুলে “এই বিষয়ে প্রশ্ন করুন” চাপুন।",
  "Send a public TEST question and publish it through the moderator.|জনসমক্ষে TEST প্রশ্ন পাঠিয়ে মডারেটর দিয়ে প্রকাশ করান।",
  "Open the project again.|প্রকল্পটি আবার খুলুন।",
], "The question form says what it is about, and the item page lists public questions with the latest reply.|প্রশ্নের ফর্মে বিষয় লেখা থাকে, প্রকল্পের পাতায় প্রকাশ্য প্রশ্ন ও সর্বশেষ উত্তর থাকে।");
T("c-noticeboard", "visitor", "/ideas", [
  "Open a published idea (or a consultation) and press “Print”.|প্রকাশিত আইডিয়া (বা পরামর্শ) খুলে “ছাপুন” চাপুন।",
  "Look at the print preview.|ছাপার প্রিভিউ দেখুন।",
], "A clean A4 page with the title, text and address to visit, readable in Bangla.|শিরোনাম, লেখা ও ঠিকানাসহ পরিষ্কার এ৪ পাতা, বাংলায় পড়া যায়।",
  { skip: "Never opened in a browser before, so report anything that looks broken.|আগে ব্রাউজারে কখনো খোলা হয়নি, তাই ভাঙা কিছু দেখলেই লিখুন।" });
T("c-meetings", "staff visitor", "/office/events", [
  "As office manager, write a TEST meeting with a date and publish it.|অফিস ম্যানেজার হিসেবে তারিখসহ TEST সভা লিখে প্রকাশ করুন।",
  "After its start time, write what was decided, save and publish.|শুরুর সময়ের পর কী ঠিক হলো লিখে রেখে প্রকাশ করুন।",
  "Open the meeting's public page (from the representative's works page).|সভার প্রকাশ্য পাতা খুলুন (প্রতিনিধির কাজের পাতা থেকে)।",
], "The meeting and the decisions show in public.|সভা ও সিদ্ধান্ত প্রকাশ্যে দেখায়।",
  { skip: "No real meeting has been entered. A 404 on /office/events means the page switch is off: mark Cannot test.|কোনো আসল সভা দেওয়া হয়নি। /office/events না পাওয়া গেলে সুইচ বন্ধ: “পরীক্ষা করা গেল না” দিন।" });
T("c-themes", "staff visitor", "/office/themes", [
  "Make sure at least four public texts exist (ideas or public questions).|অন্তত চারটি প্রকাশ্য লেখা আছে তা দেখুন (আইডিয়া বা প্রশ্ন)।",
  "As office manager, press “Draft topics”, read one and approve it.|অফিস ম্যানেজার হিসেবে “বিষয় সাজান” চাপুন, একটি পড়ে অনুমোদন দিন।",
  "Open /themes and follow a source link.|/themes খুলে একটি উৎসের লিংকে যান।",
], "Only approved topics are public, and each links to the exact words.|শুধু অনুমোদিত বিষয় প্রকাশ হয়, প্রতিটিতে আসল কথার লিংক থাকে।",
  { skip: "With no AI key a simpler method makes the topics and says so. Grouping quality was never measured on real text.|এআই কী না থাকলে সাধারণ পদ্ধতিতে বানায় ও তা লেখা থাকে। আসল লেখায় মান কখনো মাপা হয়নি।" });
T("c-notices", "admin moderator visitor", "/notices", [
  "Open /notices as a visitor.|দর্শক হিসেবে /notices খুলুন।",
  "As moderator, open /admin/notices and check for items waiting for approval.|মডারেটর হিসেবে /admin/notices খুলে অনুমোদনের অপেক্ষায় কিছু আছে কি না দেখুন।",
], "The page opens with its filters. Nothing shows without a person's approval.|বাছাইয়ের বোতামসহ পাতা খোলে। মানুষের অনুমোদন ছাড়া কিছু দেখায় না।",
  { skip: "The board is empty: no real office is connected. “Demo mode” shows samples.|বোর্ড ফাঁকা: কোনো আসল দপ্তর যুক্ত নেই। “ডেমো মোডে” নমুনা দেখায়।" });
T("c-listings", "visitor", "/demo", [
  "Turn on demo mode at /demo, then open /notices.|/demo-তে ডেমো মোড চালু করে /notices খুলুন।",
  "Look for job, tender and campaign listings.|চাকরি, টেন্ডার ও প্রচার বিজ্ঞপ্তি খুঁজুন।",
], "Items are ordered only by date and there is a warning about job fraud.|শুধু তারিখের ক্রমে সাজানো, চাকরি-প্রতারণার সতর্কতা আছে।",
  { skip: "Only sample items exist; no real listings.|শুধু নমুনা আছে; কোনো আসল বিজ্ঞপ্তি নেই।" });
T("c-areaboard", "visitor", "/notices", [
  "Choose your area in the header, open /notices and press “Open my area's board”.|ওপরে এলাকা বেছে /notices খুলে “আমার এলাকার বোর্ড খুলুন” চাপুন।",
  "Open the printable sheet and look for the QR code.|ছাপার পাতা খুলে কিউআর কোড দেখুন।",
], "One page shows announcements, alerts and notices for that seat.|ওই আসনের ঘোষণা, সতর্কবার্তা ও নোটিশ এক পাতায়।",
  { skip: "Empty until real notices exist. Use demo mode to see samples.|আসল নোটিশ না আসা পর্যন্ত ফাঁকা। নমুনা দেখতে ডেমো মোড।" });
T("c-ministries", "visitor", "/gov", [
  "Open /gov and then one office.|/gov খুলে একটি দপ্তর খুলুন।",
], "The office page shows notices, figures and who holds office, with source and checked date.|দপ্তরের পাতায় নোটিশ, সংখ্যা ও দায়িত্বে কে, সূত্র ও যাচাইয়ের তারিখসহ।",
  { skip: "It may be empty or show only samples in demo mode.|ফাঁকা থাকতে পারে বা ডেমো মোডে শুধু নমুনা দেখাতে পারে।" });
T("c-publish", "nobody", "/publish", [], "",
  { no: "Needs an invited and checked official with a second sign-in step. Demo accounts do not have this.|আমন্ত্রিত ও যাচাই করা সরকারি কর্মকর্তা এবং দ্বিতীয় সাইন-ইন ধাপ লাগে। ডেমো অ্যাকাউন্টে এটি নেই।",
    skip: "Being refused at /publish with a demo account is correct.|ডেমো অ্যাকাউন্টে /publish বন্ধ থাকা সঠিক।" });
T("c-works", "visitor", "/mp", [
  "Find a representative and open their works page (add /works to the address of their page).|একজন প্রতিনিধি খুঁজে তাঁর কাজের পাতা খুলুন (পাতার ঠিকানার শেষে /works যোগ করুন)।",
], "Ongoing, upcoming and finished works and events are shown with sources.|চলমান, আসন্ন ও শেষ কাজ এবং অনুষ্ঠান সূত্রসহ দেখায়।",
  { skip: "Empty today: no real work has been entered.|এখন ফাঁকা: কোনো আসল কাজ দেওয়া হয়নি।" });
T("c-live", "citizen visitor", "/office/events", [
  "First do the meeting test (c-meetings) to get a published meeting.|আগে সভার পরীক্ষা (c-meetings) করে প্রকাশিত সভা বানান।",
  "Open its public page at /live/ with the meeting reference and send a TEST question from a phone.|সভার রেফারেন্স দিয়ে /live/ পাতা খুলে ফোন থেকে TEST প্রশ্ন পাঠান।",
], "The question is accepted and listed for that meeting.|প্রশ্নটি নেওয়া হয় ও ওই সভার পাতায় থাকে।",
  { skip: "Never used at a real meeting. Public questions may wait for review.|আসল সভায় কখনো ব্যবহার হয়নি। প্রকাশ্য প্রশ্ন যাচাইয়ের অপেক্ষায় থাকতে পারে।" });
T("c-network", "visitor", "/transparency/network", [
  "Open the page and press one problem type or office.|পাতা খুলে একটি সমস্যার ধরন বা দপ্তর চাপুন।",
  "Open a source link.|একটি সূত্রের লিংক খুলুন।",
], "It shows which public body handles which kind of problem, with sources.|কোন দপ্তর কোন ধরনের সমস্যা দেখে তা সূত্রসহ দেখায়।",
  { skip: "The office list covers Dhaka only.|দপ্তরের তালিকা শুধু ঢাকার।" });
T("c-vision", "visitor", "/vision", [
  "Wait for the 3D scene, then drag to look around.|ত্রিমাত্রিক দৃশ্য আসা পর্যন্ত অপেক্ষা করে টেনে চারপাশে দেখুন।",
  "Try it on a phone too.|ফোনেও দেখুন।",
], "The scene loads and can be turned. Model credits are shown.|দৃশ্য আসে ও ঘোরানো যায়। মডেলের কৃতিত্ব লেখা থাকে।",
  { skip: "It is an imagined place. On an old phone or slow network it can take long.|এটি কল্পিত জায়গা। পুরনো ফোন বা ধীর নেটে সময় লাগতে পারে।" });
