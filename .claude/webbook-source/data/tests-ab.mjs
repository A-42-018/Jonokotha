import { T } from "./tests-h.mjs";

/* ---------- A. Report a problem ---------- */
T("a-voice", "visitor", "/report", [
  "Use Chrome or Edge with a microphone.|মাইক্রোফোনসহ Chrome বা Edge ব্যবহার করুন।",
  "Press “Speak”. Allow the microphone.|“বলুন” চাপুন। মাইক্রোফোনের অনুমতি দিন।",
  "Say one short sentence in Bangla, then press “Stop”.|বাংলায় ছোট একটি বাক্য বলুন, তারপর “থামুন” চাপুন।",
], "Your words appear in the box and you can edit them.|আপনার কথা বাক্সে লেখা হয়ে আসে, আপনি তা বদলাতে পারেন।",
  { skip: "Wrong words in the text are expected sometimes: the browser does the listening. Some browsers cannot listen at all and say so.|লেখায় কিছু ভুল শব্দ আসতে পারে: শোনার কাজটি ব্রাউজার করে। কিছু ব্রাউজার শুনতেই পারে না, তখন তা লেখা দেখায়।" });
T("a-text", "visitor", "/report", [
  "In the big box, write a problem in your own words (Bangla, English or Banglish), starting with TEST.|বড় বাক্সে নিজের ভাষায় (বাংলা, ইংরেজি বা বাংলিশে) একটি সমস্যা লিখুন, শুরুতে TEST লিখুন।",
  "Do not fill any other field first.|আগে অন্য কোনো ঘর পূরণ করবেন না।",
], "The box takes all three kinds of writing. No long form is needed to start.|তিন ধরনের লেখাই বাক্সে নেওয়া যায়। শুরু করতে লম্বা ফর্ম লাগে না।");
T("a-draft", "citizen", "/report", [
  "Sign in as the demo citizen.|ডেমো নাগরিক হিসেবে সাইন ইন করুন।",
  "Write in the box: TEST big hole in the road near the market, motorbikes fall.|বাক্সে লিখুন: TEST বাজারের কাছে রাস্তায় বড় গর্ত, মোটরসাইকেল পড়ে যায়।",
  "Press “Create draft”.|“লেখা সাজিয়ে দিন” চাপুন।",
  "Check the title, type and description. Change the title.|শিরোনাম, ধরন ও বিবরণ দেখুন। শিরোনাম বদলান।",
], "The fields are filled. The type is roads. A mark says AI suggestion (or that word rules were used), and becomes “Edited by you” after your change.|ঘরগুলো ভরে যায়। ধরন হয় রাস্তা। “এআই-এর প্রস্তাব” (অথবা শব্দের নিয়মে তৈরি) চিহ্ন থাকে, বদলালে হয় “আপনি বদলেছেন”।",
  { skip: "If the server has no AI key, it says simple word rules made the draft. That is correct, not a bug.|সার্ভারে এআই-এর কী না থাকলে লেখা থাকে যে শব্দের সাধারণ নিয়মে খসড়া হয়েছে। এটি ঠিক আছে, ভুল নয়।" });
T("a-steps", "citizen", "/report", [
  "Go through the steps: type, details, place, photos, review. Use “Next” and “Back”.|ধাপগুলো পার হন: ধরন, বিবরণ, জায়গা, ছবি, দেখে জমা। “পরের ধাপ” ও “আগের ধাপ” ব্যবহার করুন।",
  "On the review page press “Change” next to one row, edit it, and come back.|দেখার পাতায় একটি সারির পাশে “বদলান” চাপুন, বদলে আবার ফিরে আসুন।",
  "Do not press “Submit” yet.|এখনো “পাঠান” চাপবেন না।",
], "Each step opens in order, your text stays, a notice says the report will be public, and nothing is sent before “Submit”.|ধাপগুলো ক্রমে খোলে, লেখা থেকে যায়, রিপোর্ট প্রকাশ্য হবে বলে নোটিশ থাকে, আর “পাঠান” চাপার আগে কিছুই যায় না।");
T("a-types", "visitor", "/", [
  "On the home page, press one problem tile (for example water).|হোম পাতায় সমস্যার একটি ছবি-বোতাম চাপুন (যেমন পানি)।",
  "Look at the report form that opens. Go to the type step and count the types.|যে ফর্ম খোলে তা দেখুন। ধরনের ধাপে গিয়ে ধরনগুলো গুনুন।",
], "The form opens with that type already chosen. There are twelve types.|সেই ধরন আগে থেকেই বাছা অবস্থায় ফর্ম খোলে। মোট বারোটি ধরন আছে।");
T("a-place", "citizen", "/report", [
  "At the place step, press “Open map” and tap a point on the map.|জায়গার ধাপে “মানচিত্র খুলুন” চাপুন, মানচিত্রে একটি বিন্দুতে ট্যাপ করুন।",
  "Also write an area name, for example: TEST Ward 5.|একটি এলাকার নামও লিখুন, যেমন: TEST ৫ নম্বর ওয়ার্ড।",
  "Send the report, then open its public page.|রিপোর্ট পাঠান, তারপর তার প্রকাশ্য পাতা খুলুন।",
], "The form says “Pin placed”. The public page shows only an approximate point, not the exact spot.|ফর্মে লেখা আসে “পিন দেওয়া হয়েছে”। প্রকাশ্য পাতায় শুধু আনুমানিক জায়গা দেখায়, ঠিক জায়গা নয়।",
  { skip: "The public point is meant to be up to a few hundred metres away from your pin.|প্রকাশ্য বিন্দুটি আপনার পিন থেকে কয়েকশ মিটার দূরে থাকতে পারে, এটাই উদ্দেশ্য।" });
T("a-photo", "citizen", "/report", [
  "At the photo step, press “Take or choose a photo” and add a picture with no face and no ID card.|ছবির ধাপে “ছবি তুলুন বা বাছুন” চাপুন, মুখ বা পরিচয়পত্র ছাড়া একটি ছবি দিন।",
  "Write a caption. Add up to 3 photos, then send the report.|ক্যাপশন লিখুন। সর্বোচ্চ ৩টি ছবি দিন, তারপর রিপোর্ট পাঠান।",
  "Open your report page.|আপনার রিপোর্টের পাতা খুলুন।",
], "A warning about faces and ID cards is shown. The photos upload. Others see them only after the office approves.|মুখ ও পরিচয়পত্র নিয়ে সতর্কতা দেখায়। ছবি আপলোড হয়। অফিস অনুমোদন দিলে তবেই অন্যরা দেখে।", { key: true });
T("a-video", "citizen", "/report", [
  "At the photo step, press “Add a video” and choose a short video (under 50 MB and 3 minutes).|ছবির ধাপে “ভিডিও যোগ করুন” চাপুন, ছোট একটি ভিডিও বাছুন (৫০ এমবি ও ৩ মিনিটের কম)।",
  "Tick the consent box and send the report.|সম্মতির ঘরে টিক দিন এবং রিপোর্ট পাঠান।",
  "Try a file that is not a video.|ভিডিও নয় এমন একটি ফাইলও দিয়ে দেখুন।",
], "The video uploads after the report and photos and says it was sent. A wrong file is refused with a clear message.|রিপোর্ট ও ছবির পরে ভিডিও যায় এবং “ভিডিও পাঠানো হয়েছে” লেখা আসে। ভুল ফাইল পরিষ্কার বার্তাসহ ফেরত যায়।",
  { key: true, skip: "Never tried with real phone cameras, so problems on a phone are useful news. How long videos are kept is not decided, and the screen says so.|আসল ফোন ক্যামেরায় কখনো পরীক্ষা হয়নি, তাই ফোনে সমস্যা পেলে অবশ্যই লিখুন। ভিডিও কতদিন রাখা হবে তা ঠিক হয়নি, পর্দায়ও তা লেখা আছে।" });
T("a-extras", "citizen", "/report", [
  "At the details step, choose “How long has this been going on?” and “Who is affected?”.|বিবরণের ধাপে “কতদিন ধরে হচ্ছে?” এবং “কার সমস্যা হচ্ছে?” বাছুন।",
  "Go to the review page.|দেখার পাতায় যান।",
], "Your two answers are added as a line at the end of the description. You may also skip both.|আপনার দুটি উত্তর বিবরণের শেষে একটি লাইনে যোগ হয়। চাইলে দুটিই বাদ দেওয়া যায়।");
T("a-pii", "visitor", "/report", [
  "Write in the box: TEST call me on 01712345678 about the broken drain.|বাক্সে লিখুন: TEST ভাঙা ড্রেনের জন্য ০১৭১২৩৪৫৬৭৮ নম্বরে ফোন করুন।",
  "Wait a moment and read what appears.|একটু অপেক্ষা করে যা দেখায় পড়ুন।",
], "A warning says the text seems to hold a phone or ID number. If you send it, the number is replaced by a placeholder.|সতর্কতা আসে যে লেখায় ফোন বা পরিচয়পত্রের নম্বরের মতো কিছু আছে। পাঠালে নম্বরটি বদলে ফাঁকা চিহ্ন বসে।",
  { skip: "Names and street addresses are not detected. This is known.|নাম ও রাস্তার ঠিকানা ধরা পড়ে না। এটি জানা।" });
T("a-emergency", "citizen", "/report", [
  "Read the short “call 999” note on the form.|ফর্মে ছোট “৯৯৯-এ ফোন করুন” লেখাটি দেখুন।",
  "Send a test report with this text: TEST someone is going to kill me.|এই লেখাসহ একটি পরীক্ষার রিপোর্ট পাঠান: TEST আমাকে খুন করবে বলছে।",
], "Before the normal confirmation, a fixed screen “Your safety comes first” shows the numbers 999 and 109.|সাধারণ নিশ্চিতকরণের আগে “আগে নিজের নিরাপত্তা দেখুন” পর্দায় ৯৯৯ ও ১০৯ নম্বর দেখায়।",
  { skip: "The wording is a draft. Delete or tell the team about the test report afterwards.|লেখাটি এখনো খসড়া। পরীক্ষার রিপোর্টটির কথা পরে দলকে জানান।" });
T("a-offline", "citizen", "/report", [
  "Sign in and fill a test report, but do not send yet.|সাইন ইন করে একটি পরীক্ষার রিপোর্ট লিখুন, এখনো পাঠাবেন না।",
  "Turn on flight mode (or switch off Wi-Fi), then press “Submit”.|ফ্লাইট মোড চালু করুন (বা ওয়াই-ফাই বন্ধ করুন), তারপর “পাঠান” চাপুন।",
  "Turn the internet back on and wait a minute.|ইন্টারনেট আবার চালু করে এক মিনিট অপেক্ষা করুন।",
], "The report is kept on the phone and sent later by itself, only once.|রিপোর্ট ফোনে রাখা হয় এবং পরে নিজে থেকে একবারই পাঠানো হয়।",
  { skip: "Test this on a phone or a built server if you can: the development server may not keep the offline page.|সম্ভব হলে ফোনে বা তৈরি করা সার্ভারে পরীক্ষা করুন: ডেভেলপমেন্ট সার্ভারে অফলাইন পাতা নাও থাকতে পারে।" });
T("a-draftsave", "visitor", "/report", [
  "Write some text and fill one or two fields. Do not send.|কিছু লেখা দিন ও একটি-দুটি ঘর পূরণ করুন। পাঠাবেন না।",
  "Close the tab, then open /report again in the same browser.|ট্যাব বন্ধ করে একই ব্রাউজারে আবার /report খুলুন।",
], "It says your unfinished report was restored, and you can continue or discard it.|“আপনার শেষ না করা লেখা ফিরিয়ে আনা হয়েছে” লেখা আসে; আপনি চালিয়ে যেতে বা মুছতে পারেন।");
T("a-ref", "citizen", "/report", [
  "Send a test report.|একটি পরীক্ষার রিপোর্ট পাঠান।",
  "On the success page press “Copy number” and “Share”.|সফলতার পাতায় “নম্বর কপি করুন” ও “শেয়ার” চাপুন।",
], "You get a number like JK-2026-1001. Copy works, and the number opens your report.|JK-২০২৬-১০০১ ধরনের একটি নম্বর পান। কপি কাজ করে এবং নম্বরটি দিয়ে রিপোর্ট খোলে।");
T("a-receipt", "citizen visitor", "/verify", [
  "Send a test report and look for the receipt on the success page.|একটি পরীক্ষার রিপোর্ট পাঠান, সফলতার পাতায় রসিদ খুঁজুন।",
  "Open /verify, type the reference and check code from the receipt, press “Check”.|/verify খুলে রসিদের রেফারেন্স ও যাচাইয়ের কোড লিখে “যাচাই করুন” চাপুন।",
  "Also type a wrong code.|ভুল কোড দিয়েও দেখুন।",
], "The right code shows “Authentic receipt” with no name or exact place. A wrong code shows “Cannot verify”.|ঠিক কোডে “আসল রসিদ” দেখায়, কোনো নাম বা ঠিক জায়গা ছাড়া। ভুল কোডে “যাচাই করা গেল না”।",
  { key: true, skip: "Without the signing secret on the server there is no QR code and the page says it cannot verify. “Withdrawn” cannot appear yet.|সার্ভারে স্বাক্ষরের গোপন কী না থাকলে কিউআর কোড থাকে না এবং পাতা বলে যাচাই করা যাবে না। “তুলে নেওয়া হয়েছে” এখনো আসতে পারে না।" });
T("a-letter", "citizen", "/rti", [
  "Sign in, make a request draft on the page and save it.|সাইন ইন করে পাতায় একটি আবেদনের খসড়া তৈরি করে রাখুন।",
  "Press the print button on the draft and look at the preview (you may cancel).|খসড়ার ছাপার বোতাম চাপুন, প্রিভিউ দেখুন (বাতিল করতে পারেন)।",
], "A clean letter in Bangla print form with the date and reference opens.|তারিখ ও রেফারেন্সসহ পরিষ্কার বাংলা ছাপার চিঠি খোলে।",
  { skip: "The printed receipt has no QR code here unless signing is set up.|স্বাক্ষর চালু না থাকলে ছাপা রসিদে কিউআর কোড থাকে না।" });
T("a-similar", "citizen", "/report", [
  "Make a report of the same type and near the same pin as an earlier test report.|আগের একটি পরীক্ষার রিপোর্টের একই ধরনে ও কাছাকাছি পিনে রিপোর্ট লিখুন।",
  "Before sending, look for “Similar problems nearby”.|পাঠানোর আগে “কাছে একই ধরনের সমস্যা” অংশ খুঁজুন।",
  "Press “I have this problem too” on one.|একটিতে “আমারও একই সমস্যা” চাপুন।",
], "Nearby public reports are listed without names or exact places, and your “me too” is counted.|কাছের প্রকাশ্য রিপোর্ট নাম বা ঠিক জায়গা ছাড়া দেখায়, আর আপনার “আমারও” গোনা হয়।",
  { skip: "If nothing similar is within about one kilometre, no list appears.|প্রায় এক কিলোমিটারের মধ্যে একই ধরনের কিছু না থাকলে তালিকা আসে না।" });
T("a-expect", "visitor", "/report", [
  "Fill the form up to the review step.|ফর্ম দেখার ধাপ পর্যন্ত পূরণ করুন।",
  "Read the “What happens next” card.|“এরপর কী হবে” কার্ডটি পড়ুন।",
], "The card explains the next steps. It shows the office's reply goal, or says none is set. It never promises a time.|কার্ডে পরের ধাপ বলা থাকে। অফিসের সাড়ার লক্ষ্য দেখায়, নয়তো বলে লক্ষ্য ঠিক করা হয়নি। কোনো সময়ের কথা দেয় না।");
T("a-checklist", "visitor", "/report", [
  "Choose the type roads and read “What helps the office”.|রাস্তা ধরনটি বাছুন, “অফিসের কাজে লাগে এমন তথ্য” পড়ুন।",
  "Change the type to water.|ধরন বদলে পানি করুন।",
], "A short list appears and changes with the type. Nothing in it is required.|ছোট একটি তালিকা আসে, ধরন অনুযায়ী বদলায়। কোনোটিই বাধ্যতামূলক নয়।");
T("a-photocoach", "visitor", "/report", [
  "At the photo step, add a very dark photo.|ছবির ধাপে খুব অন্ধকার একটি ছবি দিন।",
  "Add a blurred photo.|ঝাপসা একটি ছবি দিন।",
], "A message says the photo is dark or blurred and suggests taking it again. You can still keep it.|বার্তা আসে যে ছবি অন্ধকার বা ঝাপসা, আবার তুলতে বলে। চাইলে রাখা যায়।",
  { skip: "Not tried on real phone cameras, so write down the phone model if the warning is wrong.|আসল ফোনে পরীক্ষা হয়নি; সতর্কতা ভুল হলে ফোনের মডেল লিখে রাখুন।" });
T("a-lateSignin", "visitor citizen", "/report", [
  "Sign out. Fill a test report and press “Sign in and send”.|সাইন আউট করুন। একটি পরীক্ষার রিপোর্ট লিখে “লগইন করে পাঠান” চাপুন।",
  "Sign in as the demo citizen.|ডেমো নাগরিক হিসেবে সাইন ইন করুন।",
], "You come back to your draft with the text still there, and then you can send it. Photos may need to be added again.|আপনি খসড়ায় ফিরে আসেন, লেখা থেকে যায়, তারপর পাঠানো যায়। ছবি হয়তো আবার দিতে হবে।");
T("a-example", "visitor", "/report", [
  "Press “Try an example” under the box and pick one.|বাক্সের নিচে “উদাহরণ দেখুন” চাপুন, একটি বাছুন।",
  "Try to create the draft and send it without changing the text.|লেখা না বদলে খসড়া বানিয়ে পাঠাতে চেষ্টা করুন।",
], "The sample fills the box. The page says sample text is not saved and cannot be sent.|নমুনা লেখা বাক্সে বসে। পাতা বলে নমুনা লেখা রাখা হয় না, পাঠানো যায় না।");
T("a-ailabel", "citizen", "/report", [
  "Create a draft from your own words.|নিজের লেখা থেকে খসড়া বানান।",
  "Read the small text under the draft and next to the microphone.|খসড়ার নিচে ও মাইক্রোফোনের পাশের ছোট লেখা পড়ুন।",
], "The page says what the draft is based on and that it is a suggestion, and says the browser turns speech into text.|পাতায় বলা থাকে খসড়া কিসের ভিত্তিতে, এটি প্রস্তাব, আর কথা লেখায় বদলায় ব্রাউজার।",
  { skip: "How long voice and text are kept is not written yet: the team has not decided.|কণ্ঠ ও লেখা কতদিন রাখা হবে তা এখনো লেখা নেই: দল ঠিক করেনি।" });
T("a-paper", "citizen", "/report", [
  "Write two lines on paper about a problem (printed or neat writing), starting with TEST, with no names or numbers.|কাগজে সমস্যা নিয়ে দুই লাইন লিখুন (ছাপা বা পরিষ্কার হাতের লেখা), শুরুতে TEST, কোনো নাম বা নম্বর ছাড়া।",
  "Sign in, press “Add a photo of a written page” and choose the picture.|সাইন ইন করে “কাগজের লেখার ছবি দিন” চাপুন, ছবিটি দিন।",
], "The text appears in the box and you check it against the paper.|লেখাটি বাক্সে আসে, আপনি কাগজের সঙ্গে মিলিয়ে দেখেন।",
  { skip: "The whole photo goes to an outside AI, so use no private details. Without an AI key it says the photo cannot be read. Handwriting was never tested.|পুরো ছবি বাইরের এআই-তে যায়, তাই ব্যক্তিগত কিছু দেবেন না। এআই কী না থাকলে বলে ছবি পড়া যাচ্ছে না। হাতের লেখা কখনো পরীক্ষা হয়নি।" });

/* ---------- B. Track and follow ---------- */
T("b-page", "visitor", "/area", [
  "Open the area page and press one report.|এলাকার পাতা খুলে একটি রিপোর্ট চাপুন।",
  "Read the whole report page. Look for the reporter's name, phone and exact place.|পুরো রিপোর্টের পাতা পড়ুন। জানানো ব্যক্তির নাম, ফোন বা ঠিক জায়গা আছে কি না দেখুন।",
], "Title, type, area, description, agency and progress are shown. No name, phone or exact place.|শিরোনাম, ধরন, এলাকা, বিবরণ, সংস্থা ও অগ্রগতি দেখায়। নাম, ফোন বা ঠিক জায়গা নেই।");
T("b-timeline", "citizen staff", "/issue/find", [
  "Send a test report as citizen and note the number.|নাগরিক হিসেবে পরীক্ষার রিপোর্ট পাঠিয়ে নম্বর রাখুন।",
  "As office manager, open /office and press “Acknowledge” on that report (write a note of 10 letters or more).|অফিস ম্যানেজার হিসেবে /office খুলে ওই রিপোর্টে “Acknowledge” (স্বীকার করুন) চাপুন (১০ অক্ষরের বেশি নোট লিখুন)।",
  "Open the public report page again.|প্রকাশ্য রিপোর্টের পাতা আবার খুলুন।",
], "The progress shows each step with its date. Only the four public words are used (received, acknowledged, referred, resolved).|অগ্রগতিতে প্রতিটি ধাপ তারিখসহ দেখায়। প্রকাশ্যে শুধু চারটি অবস্থা থাকে (পাওয়া, স্বীকৃত, সংস্থায় পাঠানো, সমাধান)।");
T("b-agency", "staff visitor", "/office", [
  "As office manager, open a road test report and press “Refer to agency”.|অফিস ম্যানেজার হিসেবে রাস্তার একটি পরীক্ষার রিপোর্ট খুলে “সংস্থার কাছে পাঠান” চাপুন।",
  "Open the public page of that report and read “How far this issue has gone”.|ওই রিপোর্টের প্রকাশ্য পাতায় “সমস্যাটি কতদূর পৌঁছেছে” পড়ুন।",
], "Three separate steps show. Forwarded is done. “Officially registered” says not confirmed.|তিনটি আলাদা ধাপ দেখায়। “জানানো হয়েছে” সম্পন্ন। “সংস্থা নিজের খাতায় তুলেছে” নিশ্চিত নয় বলে থাকে।");
T("b-photos", "staff visitor", "/office", [
  "As citizen, send a test report with a photo.|নাগরিক হিসেবে ছবিসহ পরীক্ষার রিপোর্ট পাঠান।",
  "As office manager, open the case and approve the photo for public display.|অফিস ম্যানেজার হিসেবে কেস খুলে ছবিটি প্রকাশের অনুমোদন দিন।",
  "Open the public page while signed out.|সাইন আউট অবস্থায় প্রকাশ্য পাতা খুলুন।",
  "On a computer move the mouse over the photo, then click it and zoom. On a phone tap it.|কম্পিউটারে ছবির ওপর মাউস নিন, তারপর ক্লিক করে বড় করুন। ফোনে ছবিতে চাপুন।",
], "The approved photo appears under “Photos of the work” and there is a way to report it. The photo can be magnified and opened full screen.|অনুমোদিত ছবি “কাজের ছবি” অংশে আসে, ছবিটি রিপোর্ট করার উপায়ও থাকে। ছবি বড় করে পুরো পর্দায় দেখা যায়।", { key: true });
T("b-reply", "staff visitor", "/office", [
  "As office manager, open your test case, write under “Public reply” and press “Publish reply”.|অফিস ম্যানেজার হিসেবে পরীক্ষার কেস খুলে “জনসমক্ষে উত্তর” লিখে “উত্তর প্রকাশ করুন” চাপুন।",
  "Open the public page.|প্রকাশ্য পাতা খুলুন।",
], "The reply shows under “Official response”. If the office needs MP approval, it shows only after the MP approves.|উত্তরটি “অফিসের উত্তর” অংশে দেখায়। অফিসে এমপির অনুমোদন লাগলে, অনুমোদনের পরেই দেখায়।");
T("b-metoo", "citizen", "/area", [
  "Sign in as demo citizen and open a report you did not send.|ডেমো নাগরিক হিসেবে সাইন ইন করে অন্যের একটি রিপোর্ট খুলুন।",
  "Press “I have this problem too”, then press it again.|“আমারও একই সমস্যা” চাপুন, তারপর আবার চাপুন।",
  "Open your own report.|নিজের রিপোর্ট খুলুন।",
], "The count goes up then down. No names are shown. On your own report it says it already counts.|সংখ্যা বাড়ে, আবার কমে। কোনো নাম দেখায় না। নিজের রিপোর্টে বলে এটি আগেই গোনা আছে।");
T("b-follow", "citizen", "/area", [
  "Open a report and press “Follow”. Open /area and press “Follow this area”.|একটি রিপোর্ট খুলে “খবর রাখুন” চাপুন। /area খুলে “এই এলাকার খবর রাখুন” চাপুন।",
  "Open the home page and /notifications.|হোম পাতা ও /notifications খুলুন।",
  "Press “Following” to stop.|বন্ধ করতে “খবর রাখছেন” চাপুন।",
], "The button changes, followed items appear in the home feed, and you can stop following.|বোতাম বদলায়, অনুসরণ করা বিষয় হোমের খবরে আসে, বন্ধও করা যায়।",
  { skip: "The message may say status-change alerts are not live yet.|বার্তায় থাকতে পারে যে অবস্থা বদলের জানান এখনো চালু হয়নি।" });
T("b-notify", "citizen staff", "/notifications", [
  "As demo citizen, follow your own test report.|ডেমো নাগরিক হিসেবে নিজের পরীক্ষার রিপোর্ট অনুসরণ করুন।",
  "As office manager, acknowledge or reply to it.|অফিস ম্যানেজার হিসেবে সেটি স্বীকার করুন বা উত্তর দিন।",
  "As citizen again, open /notifications (and the bell in the header).|আবার নাগরিক হিসেবে /notifications খুলুন (ওপরের ঘণ্টা)।",
], "A new notice appears with general words only. You can mark it read, and choose notice types in Settings.|সাধারণ ভাষায় নতুন নোটিফিকেশন আসে। পড়া হয়েছে করা যায়, সেটিংসে ধরন বাছা যায়।");
T("b-pushmail", "nobody", "", [], "",
  { no: "Needs an email service and push keys on the server, and a daily delivery job. They are not set up for testers.|সার্ভারে ইমেইল সেবা ও পুশ-কী এবং দৈনিক পাঠানোর কাজ লাগে। পরীক্ষকদের জন্য এগুলো বসানো নেই।",
    skip: "No email or phone push arriving is expected, not a bug.|ইমেইল বা ফোনে খবর না আসা স্বাভাবিক, ভুল নয়।" });
T("b-find", "visitor", "/", [
  "On the home page, type a real reference number in “Track a report” and press “Find”.|হোম পাতার “সমস্যার খোঁজ নিন” ঘরে আসল একটি রেফারেন্স নম্বর লিখে “খুঁজুন” চাপুন।",
  "Try the same number with Bangla digits.|একই নম্বর বাংলা অঙ্কে দিয়ে দেখুন।",
  "Try a wrong number.|ভুল নম্বর দিয়ে দেখুন।",
], "The report opens with either kind of digits. A wrong number returns with a message.|দুই রকম অঙ্কেই রিপোর্ট খোলে। ভুল নম্বরে বার্তা দিয়ে ফিরে আসে।");
T("b-mine", "citizen", "/me", [
  "Sign in as demo citizen and open “My reports”.|ডেমো নাগরিক হিসেবে সাইন ইন করে “আমার সমস্যাগুলো” খুলুন।",
  "Press the status filters.|অবস্থার বোতামগুলো চাপুন।",
], "Only your own reports show, ten to a page, and the filters work.|শুধু আপনার রিপোর্ট দেখায়, পাতায় দশটি করে; বাছাই কাজ করে।");
T("b-feedback", "citizen staff", "/office", [
  "As citizen, send a test report. As office manager, press “Mark as resolved”.|নাগরিক হিসেবে পরীক্ষার রিপোর্ট পাঠান। অফিস ম্যানেজার হিসেবে “সমাধান হয়েছে” করুন।",
  "As citizen, open the report, choose a number from 1 to 5 and press “Send feedback”.|নাগরিক হিসেবে রিপোর্ট খুলে ১ থেকে ৫ বেছে “মতামত জানান” চাপুন।",
  "Press “Reopen” and write a reason.|“আবার খুলুন” চাপুন, কারণ লিখুন।",
], "The rating is saved and the reopen request is recorded. Before it is resolved, no rating is offered.|রেটিং জমা হয়, আবার খোলার অনুরোধ লেখা হয়। সমাধানের আগে রেটিং চাওয়া হয় না।");
T("b-feed", "citizen", "/", [
  "Sign in, follow your area or a type of problem, then open the home page.|সাইন ইন করে এলাকা বা সমস্যার ধরন অনুসরণ করুন, তারপর হোম পাতা খুলুন।",
  "Press “Turn off personal ordering”, then turn it on again.|“ব্যক্তিগত সাজানো বন্ধ করুন” চাপুন, আবার চালু করুন।",
], "What you follow comes first; with it off, the newest come first.|আপনার অনুসরণ করা বিষয় আগে আসে; বন্ধ থাকলে নতুনগুলো আগে।");
T("b-area", "visitor", "/area", [
  "Filter by type and status.|ধরন ও অবস্থা অনুযায়ী বাছুন।",
  "Switch between list and map.|তালিকা ও মানচিত্র বদলে দেখুন।",
  "Search “rasta bhanga” in English letters.|ইংরেজি অক্ষরে “rasta bhanga” খুঁজুন।",
], "The list and map follow the filters, map places are approximate, and Bangla words are found.|তালিকা ও মানচিত্র বাছাই অনুযায়ী বদলায়, জায়গা আনুমানিক, বাংলা শব্দও পাওয়া যায়।",
  { skip: "Search matches by sound, so a few words can be missed.|খোঁজ উচ্চারণ ধরে মেলায়, তাই কিছু শব্দ বাদ পড়তে পারে।" });
T("b-alerts", "staff visitor", "/office/announcements", [
  "As office manager, write an announcement titled TEST and press “Publish”.|অফিস ম্যানেজার হিসেবে TEST শিরোনামে ঘোষণা লিখে “প্রকাশ করুন” চাপুন।",
  "Open /area and the representative's page (/mp).|/area ও জনপ্রতিনিধির পাতা (/mp) খুলুন।",
  "Go back and press “Withdraw”.|ফিরে এসে “সরিয়ে নিন” চাপুন।",
], "The announcement shows to citizens and disappears after withdrawing.|ঘোষণা নাগরিকরা দেখে, সরানোর পর আর থাকে না।",
  { skip: "Area alerts need the message switch. This goes to the live database: always withdraw test announcements.|এলাকার সতর্কবার্তার জন্য বার্তার সুইচ লাগে। এটি আসল ডাটাবেসে যায়: পরীক্ষার ঘোষণা অবশ্যই সরিয়ে নিন।" });
T("b-strip", "visitor", "/", [
  "Look at the top of the home page and the area page.|হোম ও এলাকার পাতার ওপরে দেখুন।",
  "Press previous, next and pause.|আগের, পরের ও থামানোর বোতাম চাপুন।",
], "A slim notice strip with these three buttons shows, and pause stops the movement.|তিন বোতামসহ সরু নোটিশ-ফিতা দেখায়, থামালে নড়া বন্ধ হয়।",
  { skip: "If there are no notices yet, no strip appears. Then mark Cannot test.|কোনো নোটিশ না থাকলে ফিতা আসে না। তখন “পরীক্ষা করা গেল না” দিন।" });
T("b-headline", "visitor", "/area", [
  "Open any report page.|যেকোনো রিপোর্টের পাতা খুলুন।",
  "Read the headline and the steps under “Progress”.|শিরোনাম ও “সমস্যার অগ্রগতি”র ধাপগুলো পড়ুন।",
], "One dated sentence on top, and each step shows done, current, not yet, skipped or “not tracked here yet”.|ওপরে তারিখসহ একটি বাক্য, প্রতিটি ধাপ সম্পন্ন, চলছে, হয়নি, বাদ বা “এখানে দেখা যায় না” অবস্থায় থাকে।");
T("b-whoopened", "citizen staff", "/me", [
  "As office manager, open your citizen test report in the office.|অফিস ম্যানেজার হিসেবে নাগরিকের পরীক্ষার রিপোর্টটি অফিসে খুলুন।",
  "As that citizen, open the report page and find “Who opened your report”.|সেই নাগরিক হিসেবে রিপোর্টের পাতায় “কারা আপনার সমস্যাটি খুলে দেখেছেন” খুঁজুন।",
], "It shows the role and day only, never a personal name.|শুধু দায়িত্ব ও দিন দেখায়, ব্যক্তির নাম কখনো নয়।");
T("b-results", "visitor", "/results", [
  "Open the page and read the counter and the cards.|পাতা খুলে গণনা ও কার্ডগুলো দেখুন।",
], "Solved problems are counted and cards show before and after photos. Samples are labelled.|সমাধান হওয়া সমস্যার গণনা ও আগে-পরের ছবিসহ কার্ড দেখায়। নমুনা লেখা থাকে।",
  { key: true, skip: "With few real solved cases the page can be almost empty.|আসল সমাধান কম থাকলে পাতা প্রায় ফাঁকা থাকতে পারে।" });
T("b-stillfixed", "nobody", "", [], "",
  { no: "The daily job that sends the question is not running.|প্রশ্ন পাঠানোর দৈনিক কাজটি চলছে না।", skip: "No “is it still fixed?” message arriving is expected.|“এখনো ঠিক আছে?” প্রশ্ন না আসা স্বাভাবিক।" });
