import { matchIntent } from "./intents";
import { toBanglaDigits } from "../numerals";
import type { Bi, Lang } from "./types";
import { STAFF_GUIDES } from "./pagehelp-staff";

/**
 * "How do I use this page?": one short guide per public page, in both languages. Written from what each page does today, and nothing is promised that the page does not do.
 * A dynamic route (`/issue/AB12`, `/ideas/ID-1`) uses the guide of its longest fixed prefix. A test walks src/app and fails when a public page has no guide,
 * and the Bangla follows the same language rules as the dictionary (tests/unit/helper-content.test.ts).
 */
export interface Guide { title: Bi; what: Bi; steps: Bi[]; tip?: Bi }
const b = (bn: string, en: string): Bi => ({ bn, en });
const g = (title: Bi, what: Bi, steps: Bi[], tip?: Bi): Guide => ({ title, what, steps, tip });

export const GUIDES: Record<string, Guide> = {
  "/": g(b("প্রথম পাতা", "Home"), b("এখানে আপনার এলাকার খবর, আইডিয়া আর দরকারি লিংক আছে।", "This page shows a summary of your area, ideas and useful links."),
    [b("উপরের বার থেকে যে পাতায় যেতে চান তা বেছে নিন।", "Use the bar at the top to pick a page."), b("সমস্যা জানাতে নিচের বোতামে চাপুন।", "To report a problem, press the button below.")]),
  "/report": g(b("সমস্যা জানানো", "Report a problem"), b("এখানে এলাকার সমস্যা ছবি, কথা বা লেখা দিয়ে জানানো যায়।", "Here you can report a problem in your area with photos, your voice or text."),
    [b("কী ধরনের সমস্যা তা বেছে নিন।", "Choose the type of problem."), b("কী হয়েছে তা লিখুন, বা মাইকে বলুন।", "Write what happened, or say it into the microphone."), b("জায়গাটি ঠিক করুন আর চাইলে ছবি দিন।", "Set the place and add photos if you like."), b("শেষে দেখে নিয়ে পাঠিয়ে দিন। পরে একটি সমস্যা নম্বর পাবেন।", "Check everything and send. You will then get a reference number.")],
    b("ফোন নম্বর বা ঠিকানা লিখবেন না। জরুরি বিপদে ৯৯৯-এ ফোন করুন।", "Do not write phone numbers or addresses. In an emergency call 999.")),
  "/me": g(b("আমার সমস্যাগুলো", "My reports"), b("আপনার পাঠানো সব সমস্যা আর তাদের অবস্থা এখানে দেখা যায়।", "All the problems you sent and their status are listed here."),
    [b("তালিকা থেকে একটি সমস্যা খুলুন।", "Open a report from the list."), b("সেখানে অবস্থার ধাপগুলো আর অফিসের উত্তর দেখুন।", "There you can see the status steps and the office's reply.")],
    b("লগইন না থাকলে আগে লগইন করতে হবে।", "You need to be signed in first.")),
  "/issue": g(b("একটি সমস্যার পাতা", "A report"), b("এখানে একটি সমস্যার পুরো কথা, অবস্থা আর অফিসের উত্তর আছে।", "This page shows one report with its details, status and the office's public reply."),
    [b("উপরে অবস্থার ধাপ দেখুন।", "See the status steps at the top."), b("নিচে অফিসের উত্তর থাকলে তা পড়ুন।", "Read the office's reply below, if there is one.")],
    b("সমস্যা নম্বর রেখে দিন, পরে আবার খুঁজে পাবেন।", "Keep the reference number to find it again.")),
  "/area": g(b("এলাকার পাতা", "Area"), b("আপনার এলাকার অবস্থা আর সাম্প্রতিক খবর এখানে।", "The state of your area and recent news are here."),
    [b("এলাকা বদলাতে উপরের এলাকা বোতামে চাপুন।", "To change the area, press the area button at the top.")]),
  "/notices": g(b("নোটিশ বোর্ড", "Notice board"), b("সরকারি অফিসের নোটিশ এখানে সহজ ভাষায় পড়া যায়।", "Read government notices here in plain words."),
    [b("ধরন বা সময় বেছে তালিকা ছোট করুন।", "Pick a type or period to narrow the list."), b("একটি নোটিশ খুলে মূল সরকারি পাতার লিংক দেখুন।", "Open a notice to find the link to the official page.")],
    b("কাজ করার আগে মূল সরকারি পাতা মিলিয়ে দেখুন।", "Check the official page before you act.")),
  "/gov": g(b("মন্ত্রণালয় ও দপ্তর", "Ministries and offices"), b("সরকারি দপ্তর, তাদের নোটিশ আর হিসাব এখানে দেখা যায়।", "See government offices, their notices and figures here."),
    [b("তালিকা থেকে একটি দপ্তর বেছে নিন।", "Pick an office from the list."), b("উপরের ট্যাব থেকে নোটিশ, হিসাব বা মানুষ দেখুন।", "Use the tabs for notices, figures or people.")]),
  "/notices/area": g(b("এলাকার নোটিশ বোর্ড", "Area notice board"), b("এলাকার ঘোষণা, সতর্কবার্তা আর সরকারি নোটিশ এখানে এক সঙ্গে।", "Your area's announcements, alerts and government notices are here together."),
    [b("ভাগ ধরে নিচে নামুন।", "Scroll through the sections."), b("দেয়ালে লাগাতে ছাপানোর পাতা খুলুন।", "Open the print page to pin it on a wall.")]),
  "/print/board": g(b("বোর্ড ছাপানো", "Print the board"), b("এলাকার সাম্প্রতিক খবর কাগজে ছাপানো যায়।", "Print the latest news of the area on paper."),
    [b("ছাপার বোতামে চাপুন।", "Press the print button.")]),
  "/publish": g(b("দপ্তরের নোটিশ লেখা", "Writing office notices"), b("যাচাই করা দপ্তরের মানুষ এখানে নোটিশ লেখেন।", "People of a verified office write notices here."),
    [b("নতুন নোটিশ লিখে রেখে দিন।", "Write a new notice and save the draft."), b("অনুমতির জন্য পাঠান। অন্য একজন প্রকাশ করবেন।", "Send it for approval. A second person publishes it.")]),
  "/print/report-card": g(b("এলাকার হিসাব ছাপানো", "Print the report card"), b("এলাকার কতটি সমস্যা জানানো আর সমাধান হয়েছে, তা এক পাতায় ছাপানো যায়।", "Print on one page how many problems of the area were reported and solved."),
    [b("ছাপার বোতামে চাপুন।", "Press the print button.")]),
  "/print/poster": g(b("পোস্টার ছাপানো", "Print the poster"), b("দেয়ালে লাগানোর পোস্টার। এটি স্ক্যান করে সমস্যা জানানো যায়।", "A poster for the wall. People scan it to report a problem."),
    [b("ছাপার বোতামে চাপুন।", "Press the print button.")]),
  "/print/notice": g(b("নোটিশ ছাপানো", "Print a notice"), b("এখান থেকে একটি নোটিশ কাগজে ছাপানো যায়।", "Print one notice on paper from here."),
    [b("ছাপার বোতামে চাপুন।", "Press the print button.")]),
  "/projects": g(b("প্রকল্প", "Projects"), b("এলাকার সরকারি প্রকল্প আর তাদের ধাপ এখানে দেখা যায়।", "Government projects in your area and their milestones are listed here."),
    [b("একটি প্রকল্প খুলে তার ধাপগুলো দেখুন।", "Open a project to see its milestones.")]),
  "/live": g(b("সভার প্রশ্নোত্তর", "Questions for a meeting"), b("একটি সভার জন্য প্রশ্ন করা আর অন্যের প্রশ্নে সমর্থন দেওয়া যায়।", "Ask questions for a meeting and support other people's."),
    [b("প্রশ্ন করার বোতামে চাপুন।", "Press the ask button."), b("অন্যের প্রশ্ন আপনারও হলে “আমিও এটা জানতে চাই” চাপুন।", "If it is your question too, press “I also want to know this”.")],
    b("প্রশ্ন করতে লগইন করতে হয়।", "You need to be signed in to ask.")),
  "/ideas": g(b("আইডিয়া", "Ideas"),b("এলাকার উন্নয়নের আইডিয়া পড়া ও নিজের আইডিয়া দেওয়া যায়।", "You can read ideas for your area and share your own."),
    [b("কোনো আইডিয়া ভালো লাগলে “আমিও চাই” চাপুন।", "Press “I want this too” on an idea you like."), b("নিজের আইডিয়া দিতে নতুন আইডিয়ার বোতামে চাপুন।", "To share your own, press the new idea button.")],
    b("আইডিয়া দিতে লগইন করতে হয়।", "You need to be signed in to post an idea.")),
  "/ideas/new": g(b("নতুন আইডিয়া", "New idea"), b("এখানে এলাকার জন্য আপনার আইডিয়া লেখা যায়।", "Write your idea for your area here."),
    [b("একটি ছোট শিরোনাম লিখুন, তারপর বিস্তারিত লিখুন।", "Write a short title and a description."), b("কোথায়, কার উপকার হবে আর প্রথম ধাপ কী, তা লিখলে আইডিয়া স্পষ্ট হয়।", "Say where, who benefits and the first step to make it clear."), b("দেখে নিয়ে পোস্ট করুন।", "Check it and post.")]),
  "/ask": g(b("এমপিকে প্রশ্ন", "Ask your MP"), b("এখানে এমপির অফিসকে প্রশ্ন বা বার্তা পাঠানো যায়।", "Here you can send a question or message to your MP's office."),
    [b("প্রশ্নটি লিখুন।", "Write your question."), b("ব্যক্তিগত বার্তা, না সবার দেখার প্রশ্ন, তা বেছে নিন।", "Choose a private message or a public question."), b("পাঠিয়ে দিন। সবার দেখার প্রশ্ন মডারেটর দেখে নেওয়ার পর সবাই দেখতে পায়।", "Send it. A public question is checked before everyone can see it.")],
    b("অফিস নির্দিষ্ট সময়ে উত্তর দিতে বাধ্য নয়।", "The office is not bound to reply within a set time.")),
  "/ask/inbox": g(b("আমার প্রশ্ন", "My questions"), b("আপনার পাঠানো প্রশ্ন আর অফিসের উত্তর এখানে।", "The questions you sent and the office's replies are here."), [b("একটি প্রশ্ন খুলে উত্তর দেখুন।", "Open a question to see the reply.")]),
  "/mp": g(b("এমপি খুঁজুন", "Find your MP"), b("এখানে আপনার এলাকার এমপিকে খুঁজে পাওয়া যায়।", "Find the MP for your area here."), [b("এলাকার নাম লিখে খুঁজুন বা তালিকা থেকে বেছে নিন।", "Search by area name or choose from the list."), b("এমপির পাতায় তাঁর অফিসের কাজ দেখুন।", "On the MP's page see the office's public work.")]),
  "/mp/method": g(b("তথ্য কীভাবে নেওয়া", "How the data is made"), b("এই পাতায় এমপির তথ্য কোথা থেকে আসে আর কীভাবে দেখানো হয়, তা লেখা আছে।", "This page explains where the MP data comes from and how it is shown."), [b("ধাপগুলো পড়ে দেখুন সংখ্যা কীভাবে গোনা হয়।", "Read the steps to see how the numbers are counted.")]),
  "/polls": g(b("পোল", "Polls"), b("এলাকার চলতি পোলগুলো এখানে দেখা যায়।", "Current polls for your area are here."), [b("একটি পোল খুলুন।", "Open a poll."), b("আপনার মত বেছে নিয়ে পাঠান।", "Pick your answer and submit.")], b("মত দিতে লগইন করতে হতে পারে।", "You may need to sign in to answer.")),
  "/notifications": g(b("নোটিফিকেশন", "Notifications"), b("আপনার সমস্যা বা প্রশ্নে নতুন কিছু হলে এখানে জানানো হয়।", "You are told here when something new happens on your reports or questions."), [b("একটি নোটিফিকেশন চাপলে সেই পাতা খোলে।", "Pressing one opens the related page.")]),
  "/settings": g(b("সেটিংস", "Settings"), b("এখানে ভাষা, সংখ্যার ধরন, সহজ ভাষা আর অন্য পছন্দ ঠিক করা যায়।", "Choose language, numerals, simple language and other preferences here."), [b("যে পছন্দ বদলাতে চান তা বেছে নিন।", "Pick the preference you want to change."), b("পরিবর্তন সঙ্গে সঙ্গে কাজ করে।", "Changes apply straight away.")]),
  "/join": g(b("আমন্ত্রণ", "Invitation"), b("এখানে অফিস বা প্ল্যাটফর্ম টিমে যোগ দেওয়ার আমন্ত্রণ দেখা যায় এবং নেওয়া যায়।", "Here you can see an invitation to join an office or the platform team, and accept it."), [b("আমন্ত্রণ যে ইমেইলে এসেছে, সেই ইমেইল দিয়ে লগইন করুন বা অ্যাকাউন্ট খুলুন।", "Sign in or create an account with the email the invitation was sent to."), b("“আমন্ত্রণ নিন” চাপুন।", "Press “Accept the invitation”.")], b("একটি আমন্ত্রণ একবারই নেওয়া যায়।", "An invitation works only once.")),
  "/verify": g(b("রসিদ যাচাই", "Check a receipt"), b("এখানে একটি রসিদ আসল কি না তা দেখা যায়।", "Here you can check whether a receipt is genuine."), [b("রসিদের কিউআর কোড স্ক্যান করুন বা সমস্যা নম্বর লিখুন।", "Scan the receipt QR code or type the reference."), b("ফল দেখুন: আসল, তুলে নেওয়া, বা যাচাই করা যায়নি।", "Read the result: genuine, withdrawn or cannot verify.")], b("এতে কোনো ব্যক্তিগত তথ্য দেখানো হয় না।", "No personal details are shown.")),
  "/print/[kind]/[ref]": g(b("ছাপার পাতা", "Print page"), b("এখানে চিঠি বা রসিদ ছাপার উপযোগী করে দেখা যায়।", "Here a letter or receipt is shown ready to print."), [b("ছাপুন বোতাম চাপুন।", "Press the print button."), b("ছাপার আগে লেখা মিলিয়ে নিন।", "Check the text before printing.")], b("ছাপা কপিতে সমস্যা নম্বর ও কিউআর থাকে।", "The printed copy carries the reference and a QR code.")),
  "/demo": g(b("ডেমো উদাহরণ", "Demo examples"), b("এখানে নমুনা তথ্য দিয়ে প্রতিটি সুবিধা চেষ্টা করে দেখা যায়।", "Try every feature here with example data."), [b("সেটিংস পাতায় ডেমো চালু করুন।", "Turn demo on in Settings."), b("যেকোনো সুবিধার লিংক খুলে চেষ্টা করুন।", "Open any feature link and try it.")], b("ডেমোর তথ্য আসল নয়, কোথাও পাঠানো হয় না।", "Demo data is not real and is saved nowhere.")),
  "/help": g(b("সাহায্য", "Help"), b("জনকথা কীভাবে কাজ করে, নিরাপদে ব্যবহারের নিয়ম আর যোগাযোগের পথ এখানে।", "How Jonokotha works, safety tips and how to get in touch."), [b("জরুরি বিপদে আগে ৯৯৯-এ ফোন করুন।", "In an emergency call 999 first."), b("সমস্যা হলে যোগাযোগের পাতা দেখুন।", "If you are stuck, see the contact page.")]),
  "/help/contact": g(b("যোগাযোগ", "Contact"), b("সাহায্যের জন্য কীভাবে যোগাযোগ করবেন, তা এখানে লেখা আছে।", "How to get help is written here."), [b("বিষয় বেছে নিন আর কী হয়েছে লিখুন।", "Choose the topic and write what happened."), b("এলাকার সমস্যা এখানে নয়, সমস্যা জানানোর পাতা থেকে জানান।", "Local problems go through the report page, not here.")]),
  "/help/channels": g(b("বার্তায় সমস্যা জানানো", "Report by message"), b("এই পাতায় বার্তার মাধ্যমে সমস্যা জানানোর নিয়ম আছে।", "This page explains how to report by message."), [b("চালু থাকলে এখানে হোয়াটসঅ্যাপ বা এসএমএসের নম্বর দেখা যায়।", "When it is on, the WhatsApp or SMS number shows here."), b("চালু না থাকলে অ্যাপ থেকেই সমস্যা জানান।", "If it is not on yet, report in the app.")]),
  "/about": g(b("জনকথা সম্পর্কে", "About Jonokotha"), b("জনকথা কী, কী করা যায় আর কী করা যায় না, এখানে লেখা আছে।", "What Jonokotha is, what it does and does not do."), [b("নিচের অংশে জনকথা কী, কী নয় আর এআই কীভাবে কাজে লাগে, তা পড়ুন।", "Read the parts below: what Jonokotha is, what it is not, and how AI is used."), b("প্রশ্ন থাকলে শেষের যোগাযোগ অংশ দেখুন।", "If you have a question, see the contact part at the end.")]),
  "/privacy": g(b("গোপনীয়তা নীতি", "Privacy policy"), b("আপনার তথ্য কীভাবে রাখা হয়, তা এখানে লেখা আছে।", "How your information is kept is written here."), [b("বিষয়ের তালিকা থেকে যে অংশ পড়তে চান, তা বেছে নিন।", "Use the contents list to jump to a part."), b("আপনার অধিকারের অংশে নিজের তথ্য নামানো আর মোছার কথা আছে।", "The part on your rights explains downloading and deleting your data.")]),
  "/trust": g(b("এআই ও আপনার তথ্য", "Responsible AI and your data"), b("এআই আর আপনার তথ্য নিয়ে আমরা যা বলি, তার প্রতিটির পাশে লেখা আছে কোথায় গিয়ে তা মিলিয়ে দেখা যায়।", "Next to each claim about AI and your data, this page says where to check it."), [b("একটি রিপোর্টের শুরু থেকে শেষ পর্যন্ত যাত্রা পড়ুন।", "Read the history of a report from start to end."), b("প্রতিটি দাবির পাশে কোথায় মিলিয়ে দেখা যায়, তা লেখা আছে।", "Each claim says where you can check it.")]),
  "/docs": g(b("লাইভ ডকস", "Live docs"), b("এই পাতা ইংরেজিতে লেখা। বিচারক ও বিনিয়োগকারীদের জন্য পরিকল্পনা, কারিগরি তথ্য আর এখনকার সংখ্যা এখানে আছে।", "The pitch, the technical details and live figures, for judges and investors. This page is in English."), [b("উপরের তালিকা থেকে যে অংশ পড়তে চান, তা বেছে নিন।", "Pick the part you want from the list at the top.")]),
  "/vision": g(b("যেমন পাড়া আমরা চাই", "The neighbourhood we want"), b("সমস্যা ঠিক হলে একটা পাড়া কেমন হতে পারে, তা এখানে থ্রিডিতে দেখা যায়। এটি কল্পিত ছবি।", "An imagined neighbourhood in 3D, showing what it could be like once problems are fixed."),
    [b("টেনে ঘুরিয়ে দেখুন।", "Drag to look around."), b("লাল চিহ্নে চাপ দিলে সেই বিষয়ের সমস্যা জানানো যায়।", "Tap a red marker to report a problem of that kind.")]),
  "/terms": g(b("শর্তাবলি", "Terms"), b("ব্যবহারের শর্ত এখানে লেখা আছে।", "The terms of use are written here."), [b("উপরে সহজ কথায় সারাংশ আছে।", "A plain summary is at the top."), b("কোনো লেখা সরানোর অনুরোধ বা আপত্তির নিয়ম নিচে আছে।", "The rules for takedown requests and challenges are further down.")]),
  "/accessibility": g(b("সবার ব্যবহারের সুবিধা", "Accessibility"), b("সবাই যেন সহজে ব্যবহার করতে পারে, সেজন্য কী করা হয়েছে আর কী বাকি, তা এখানে।", "What has been done so everyone can use the site, and what is left."), [b("কী করা হয়েছে আর কী বাকি, তা পড়ুন।", "Read what is done and what is still open."), b("কিছু ব্যবহার করতে কষ্ট হলে শেষের অংশ থেকে আমাদের জানান।", "If something is hard to use, tell us from the last part.")]),
  "/metrics": g(b("সংখ্যার মানে", "What the numbers mean"), b("এই পাতায় জনকথার সংখ্যাগুলোর মানে আর হিসাবের নিয়ম লেখা আছে।", "This page explains what the numbers mean and how they are counted."), [b("যে সংখ্যার মানে জানতে চান, তার অংশটি পড়ুন।", "Find the number you want and read its part."), b("প্রতিটির সময়কাল আর সীমা লেখা আছে।", "Each one gives its period and its limits.")]),
  "/results": g(b("ফলাফল", "Results"), b("যে সমস্যাগুলোর সমাধান হয়েছে, তা এখানে কাজের আগে ও পরের ছবিসহ দেখা যায়।", "Problems that were solved, with photos from before and after the work."),
    [b("একটি ফলাফলে আগে ও পরের ছবি মিলিয়ে দেখুন।", "Compare the before and after photos of a result."), b("পুরোটা দেখতে নিচের লিংকে চাপুন।", "Press the link below a result to see all the details.")]),
  "/funding": g(b("কারা অর্থ দেয়", "Who funds us"), b("জনকথা কীভাবে চলে, কারা টাকা দেয় আর কোন নিয়ম মানা হয়, তা এখানে লেখা আছে।", "How Jonokotha is paid for, who gives money and the rules we keep."), [b("আমাদের নিয়ম আর কারা টাকা দেয়, তার তালিকা পড়ুন।", "Read our rules and the list of who gives us money."), b("কোনো তথ্য প্রকাশ না হলে পাতায় তা খোলাখুলি লেখা থাকে।", "Where a fact is not published yet, the page says so.")]),
  "/donate": g(b("দান করুন", "Donate"), b("জনকথাকে কীভাবে দান করা যায় আর দানের নিয়ম কী, তা এখানে লেখা আছে।", "How to donate to Jonokotha and the rules for donations."), [b("দানের নিয়মগুলো পড়ুন।", "Read the rules for donations."), b("কীভাবে দান করবেন, সেই অংশ দেখুন। অনলাইনে দান এখনো চালু হয়নি।", "See the part on how to donate. Online donations are not open yet.")]),
  "/pricing": g(b("দাম", "Prices"), b("কোন অফিসকে মাসে কত দিতে হয়, তা এখানে লেখা আছে। নাগরিকদের কোনো টাকা লাগে না।", "What each kind of office pays a month. Citizens pay nothing."), [b("নাগরিকদের কোনো টাকা লাগে না।", "Citizens pay nothing."), b("অফিস হলে নিচের পরিকল্পনাগুলো মিলিয়ে দেখুন।", "If you are an office, compare the plans below.")]),
  "/for-offices": g(b("অফিসের জন্য", "For offices"), b("অফিস জনকথা থেকে কী পায়, তা এখানে লেখা আছে।", "What an office gets from Jonokotha."),
    [b("নিজের সংখ্যা দিয়ে সময়ের হিসাব দেখুন।", "Put in your own numbers to see a time estimate."), b("নিচের ফর্মে বিনামূল্যে ব্যবহারের অনুরোধ পাঠান।", "Ask for a free pilot with the form at the bottom.")]),
  "/challenge": g(b("লুকানো লেখা নিয়ে আপত্তি", "Challenge a hidden post"), b("কোনো লেখা লুকানো হয়েছে মনে হলে এখানে আপত্তি জানানো যায়।", "If a post was hidden and you disagree, say so here."), [b("লেখার কারণ জানান।", "Give your reason."), b("পাঠানোর পর একজন মানুষ বিষয়টি দেখেন।", "A person then looks at it.")]),
  "/login": g(b("লগইন", "Sign in"), b("এখানে আপনার অ্যাকাউন্টে ঢোকা যায়।", "Sign in to your account here."), [b("গুগল বা ফেসবুক দিয়ে, অথবা ইমেইল ও পাসওয়ার্ড দিয়ে ঢুকুন।", "Use Google or Facebook, or your email and password."), b("নতুন হলে “নতুন অ্যাকাউন্ট” চাপুন।", "New here? Choose “New account”."), b("পাসওয়ার্ড না চাইলে ইমেইলে কোড নিন।", "No password? Get a code by email.")]),
  "/reset-password": g(b("নতুন পাসওয়ার্ড", "New password"), b("ইমেইলের লিংক থেকে এখানে এসে নতুন পাসওয়ার্ড দেওয়া যায়।", "Set a new password here after opening the link in your email."), [b("নতুন পাসওয়ার্ড দুবার লিখুন।", "Type the new password twice."), b("“পাসওয়ার্ড বদলান” চাপুন।", "Press “Change password”.")]),
  "/welcome": g(b("স্বাগতম", "Welcome"), b("জনকথা ব্যবহারের শুরুতে কয়েকটি ধাপ এখানে দেখানো হয়।", "A few first steps are shown here."), [b("পরের ধাপে যেতে নিচের বোতাম চাপুন।", "Press the button below to go to the next step."), b("চাইলে ধাপগুলো বাদ দিয়ে সরাসরি শুরু করতে পারেন।", "You can also skip the steps and start straight away.")]),
  "/offline": g(b("ইন্টারনেট নেই", "Offline"), b("ইন্টারনেট না থাকলে এই পাতা দেখা যায়। যা লিখেছেন তা ফোনে রাখা থাকে।", "This page shows when you are offline. What you wrote is kept on your phone."), [b("ইন্টারনেট ফিরলে আবার চেষ্টা করুন।", "Try again when you are back online.")]),
  "/consultations": g(b("মতামতের ডাক", "Consultations"), b("এখানে এমপির অফিসের মতামত চাওয়ার বিষয়গুলো দেখা ও মত দেওয়া যায়।", "See the topics the office asks opinions on, and give yours."), [b("একটি বিষয় খুলে পড়ুন।", "Open a topic and read it."), b("মত দিন।", "Give your opinion.")]),
  "/themes": g(b("মানুষ কী বলছে", "What people are saying"), b("এলাকার মানুষের সবার সামনের লেখা থেকে বেছে নেওয়া বিষয়গুলো এখানে দেখা যায়।", "Topics picked out of the public texts of your area are shown here."),
    [b("একটি বিষয় পড়ুন।", "Read a topic."), b("“যে লেখাগুলো থেকে এটি এসেছে” খুলে মূল লেখাগুলো দেখুন।", "Open “The texts this topic comes from” to see the original texts.")],
    b("এআই শুধু বিষয় সাজানোর প্রস্তাব দেয়। অফিসের একজন কর্মী অনুমতি দিলে তবেই এগুলো দেখা যায়।", "AI only proposes the grouping. A topic shows here only after a staff member approves it.")),
  "/commitments": g(b("কথা দেওয়া কাজ", "Commitments"), b("অফিস যে কাজের কথা দিয়েছে, আর কতটা হয়েছে, তা এখানে।", "The office's public commitments and their progress."), [b("একটি কাজে চাপ দিয়ে তার তারিখ আর অবস্থা দেখুন।", "Press a commitment to see its dates and status."), b("সময় পার হলে তা পাশে লেখা থাকে।", "If it is past its date, that is shown next to it.")]),
  "/priorities": g(b("কোন কাজ আগে", "Priorities"), b("এলাকার কোন কাজ আগে হওয়া উচিত, তা এখানে বেছে জানানো যায়।", "Say here which work should come first in your area."), [b("কাজগুলো আপনার কাছে যেটা বেশি জরুরি, সেই ক্রমে সাজান।", "Put the needs in the order that matters most to you."), b("শেষে আপনার তালিকা জমা দিন।", "Then save your list.")]),
  "/budget": g(b("বাজেট ও ব্যয়", "Budget and spending"), b("সরকারি নথি থেকে নেওয়া বরাদ্দ ও ব্যয়ের অঙ্ক এখানে, নথি আর পৃষ্ঠার নম্বরসহ।", "Allocations and spending taken from official documents, with the document and page."), [b("একটি নথি বেছে নিয়ে তার অঙ্কগুলো দেখুন।", "Pick a document and look at its figures."), b("প্রতিটি অঙ্কের পাশে আসল নথির লিংক আছে, মিলিয়ে দেখুন।", "Each figure has a link to the original document, so you can check it.")]),
  "/budgeting": g(b("সবার ভোটে বাজেট", "Participatory budgeting"), b("এখানে একটি নির্দিষ্ট তহবিল কোন কাজে যাবে, তা ভোট দিয়ে ঠিক করা যায়।", "Vote here on which work a given fund should pay for."), [b("চলমান একটি ভোট খুলুন।", "Open a vote that is running."), b("কাজগুলো পড়ে পছন্দের কাজে ভোট দিন।", "Read the works and vote for the ones you prefer.")]),
  "/open-data": g(b("খোলা তথ্য", "Open data"), b("এখানে জনকথার হিসাবের তথ্য ডাউনলোড করা যায়, কারও ব্যক্তিগত তথ্য ছাড়া।", "Download summary data from Jonokotha, with no personal details."), [b("যে তথ্য চান, তার ফাইল খুলুন বা নামিয়ে নিন।", "Open or download the file you want.")]),
  "/mp-records": g(b("এমপির সংসদীয় রেকর্ড", "MP records"), b("সংসদের সরকারি নথি থেকে এমপির কাজ এখানে, কোনো স্কোর ছাড়া।", "The MP's activity from official parliament records, with no score."), [b("একটি রেকর্ডে নথির নাম আর লিংক দেখুন।", "Each record shows the document name and link."), b("লিংক খুলে আসল নথির সঙ্গে মিলিয়ে নিন।", "Open the link to check it against the original.")]),
  "/rti": g(b("তথ্য অধিকারের সহায়ক", "RTI helper"), b("এখানে তথ্য চেয়ে আবেদন লেখা তৈরি করা যায়। আবেদন আপনাকেই নিজে জমা দিতে হয়।", "Draft a request for information here. You have to submit it yourself."), [b("কী তথ্য চান তা লিখুন।", "Write what information you want."), b("লেখাটি কপি করে যে সংস্থার কাছে তথ্য চান, সেখানে নিজে জমা দিন।", "Copy the draft and submit it to the agency yourself.")]),
  "/volunteer": g(b("স্বেচ্ছাসেবক", "Volunteers"), b("যিনি নিজে অনলাইনে সমস্যা জানাতে পারেন না, তাঁর অনুমতি নিয়ে স্বেচ্ছাসেবক তাঁর হয়ে জানাতে পারেন।", "A volunteer can report on behalf of someone who cannot, with their consent."), [b("নিয়ম মেনে আবেদন করুন। অফিস অনুমতি দিলে রিপোর্ট লিখতে পারবেন।", "Accept the rules and apply. Once the office approves you, you can write reports."), b("মানুষটিকে সম্মতির কথা পড়ে শোনান। রাজি হলে তবেই লিখুন।", "Read the consent words to the person. Write only if they agree."), b("পাঠানোর পর তাঁকে রিপোর্টের নম্বর দিন।", "After sending, give them the report number.")]),
  "/transparency/network": g(b("কোন সমস্যা কোন অফিস দেখে", "Who handles what"), b("কোন ধরনের সমস্যা কোন অফিসের কাজ, তা এখানে ছবি আর তালিকায় দেখা যায়।", "Which office deals with which kind of problem, as a picture and a list."),
    [b("ছবির যেকোনো ঘরে চাপলে তার লাইন দেখা যায়।", "Press any box in the picture to see its lines.")]),
  "/transparency": g(b("স্বচ্ছতার পাতা", "Transparency"), b("বাজেট, খোলা তথ্য, এমপির রেকর্ড আর তথ্য অধিকারের পাতাগুলোর তালিকা।", "The list of budget, open data, MP records and RTI pages."), [b("যে পাতা দেখতে চান, তার কার্ডে চাপুন।", "Press the card of the page you want.")]),
  "/ideas/[ref]": g(b("একটি আইডিয়া", "An idea"), b("এখানে একটি আইডিয়ার সমস্যা, প্রস্তাব, লাভ আর অফিসের সিদ্ধান্ত দেখা যায়।", "One idea: the problem, the suggestion, the benefit and the office's decision."),
    [b("ভালো লাগলে সমর্থন দিন।", "Support it if you agree with it."), b("অফিস সিদ্ধান্ত নিলে কারণসহ এখানে দেখা যায়।", "When the office decides, the decision and its reason show here.")], b("সমর্থনের সংখ্যা মানে অনুমোদন নয়।", "A support count does not mean approval.")),
  "/mp/[id]": g(b("এমপির পাতা", "An MP's page"), b("এমপির অফিসের যোগাযোগ, ঘোষণা আর উত্তর দেওয়ার হিসাব এখানে।", "The MP office's contact details, announcements and how quickly it answers."),
    [b("অফিসের ঠিকানা আর ফোন দেখুন।", "See the office address and phone."), b("উত্তরের সংখ্যাগুলো কীভাবে গোনা হয়, নিচের লিংকে দেখুন।", "The link below explains how the answer figures are counted."), b("এমপিকে কিছু জিজ্ঞেস করতে এমপিকে প্রশ্নের পাতায় যান।", "To ask the MP something, go to the Ask your MP page.")]),
  "/mp/[id]/works": g(b("এমপির এলাকার কাজ", "Works in the MP's area"), b("চলমান, আসন্ন আর শেষ হওয়া কাজ তালিকা ও মানচিত্রে।", "Ongoing, upcoming and finished works, as a list and on a map."),
    [b("উপরের ভাগ থেকে চলমান, আসন্ন বা শেষ হওয়া কাজ বেছে নিন।", "Choose ongoing, upcoming or finished at the top."), b("একটি কাজ খুলে তার উৎস আর ধাপ দেখুন।", "Open a work to see its source and steps.")], b("মানচিত্রের জায়গা আনুমানিক, প্রায় এক কিলোমিটারের মধ্যে।", "Places on the map are approximate, within about one kilometre.")),
  "/gov/[slug]": g(b("একটি দপ্তর", "A government office"), b("এই দপ্তরের নোটিশ, অধীন দপ্তর আর দায়িত্বে থাকা মানুষ এখানে।", "This office's notices, the offices under it and the people in charge."),
    [b("উপরের ভাগ থেকে নোটিশ বা অন্য অংশ বেছে নিন।", "Choose notices or another part at the top."), b("নতুন নোটিশের খবর পেতে দপ্তরটিকে অনুসরণ করুন।", "Follow the office to hear about new notices.")]),
  "/gov/people/[id]": g(b("দায়িত্বে থাকা মানুষ", "A person in office"), b("এই মানুষটি কোন দপ্তরে কোন পদে আছেন বা ছিলেন, তা এখানে।", "Which posts this person holds or held, and in which office."),
    [b("প্রতিটি পদের পাশে দপ্তরের নাম আর সময় দেখুন।", "See the office and the period next to each post.")]),
  "/notices/[ref]": g(b("একটি নোটিশ", "A notice"), b("একটি সরকারি নোটিশ সহজ ভাষায়, যে দপ্তর দিয়েছে তার নামসহ।", "One government notice in plain words, with the office that issued it."),
    [b("চাইলে নোটিশটি জোরে পড়ে শুনুন বা শেয়ার করুন।", "You can have it read aloud or share it."), b("দপ্তরকে অনুসরণ করলে নতুন নোটিশের খবর পাবেন।", "Follow the office to hear about new notices.")]),
  "/projects/[ref]": g(b("একটি প্রকল্প", "A project"), b("প্রকল্পের বিবরণ, বাজেট, উৎস আর ধাপগুলো এখানে।", "The project's description, budget, source and steps."),
    [b("ধাপের অংশে কোনটা শেষ আর কোনটা দেরিতে, দেখুন।", "In the steps part, see which are done and which are late."), b("উৎসের লিংক খুলে আসল তথ্য মিলিয়ে নিন।", "Open the source link to check the facts.")], b("বাজেট অফিসের দেওয়া তথ্য, জনকথার হিসাব নয়।", "The budget is what the office published, not Jonokotha's estimate.")),
  "/commitments/[ref]": g(b("একটি কথা দেওয়া কাজ", "A commitment"), b("অফিস কোন কাজের কথা দিয়েছে, কবে শেষ হওয়ার কথা আর এখন কোথায়।", "What the office said it would do, when it is due and where it stands."),
    [b("অবস্থার ইতিহাসে প্রতিটি বদল আর কারণ দেখুন।", "See each change and its reason in the status history."), b("প্রমাণের লিংক থাকলে খুলে দেখুন।", "If there is a proof link, open it.")]),
  "/consultations/[ref]": g(b("একটি মতামতের ডাক", "A consultation"), b("অফিসের প্রশ্নের ওপর একেকটি কথা দেখানো হয়, আর আপনি মত দেন।", "The office asks a question and shows statements one by one for you to answer."),
    [b("প্রতিটি কথায় একমত, একমত নই বা নিশ্চিত নই বেছে নিন।", "For each statement choose agree, disagree or not sure."), b("সব শেষে চাইলে নিজের একটি ছোট কথা যোগ করুন।", "At the end you can add one short statement of your own.")], b("নাম, ফোন নম্বর বা কারও বিরুদ্ধে আক্রমণ লিখবেন না।", "Do not write names, phone numbers or attacks on a person.")),
  "/consultations/[ref]/report": g(b("মতামতের ফল", "Consultation results"), b("মানুষ কী বলেছে আর অফিস কী করল, তা এখানে।", "What people said, and what the office did about it."),
    [b("অফিসের সারাংশ আর পরের ধাপ পড়ুন।", "Read the office's summary and next steps."), b("প্রতিটি কথায় কত শতাংশ একমত, তা নিচে দেখুন।", "See below how many agreed with each statement.")], b("পাঁচ জনের কম হলে সংখ্যা দেখানো হয় না।", "Figures are not shown when fewer than five people answered.")),
  "/budgeting/[ref]": g(b("একটি বাজেট ভোট", "A budget vote"), b("এই তহবিল কোন কাজে যাবে, তা এখানে ভোটে ঠিক হয়।", "Here a vote decides which works this fund pays for."),
    [b("কাজগুলোর বিবরণ আর খরচ পড়ুন।", "Read each work and its cost."), b("পছন্দের কাজে ভোট দিন। ভোট শেষে ফল এখানে দেখা যায়।", "Vote for the works you prefer. The result shows here when voting closes.")]),
  "/open-data/[slug]": g(b("একটি তথ্যের ফাইল", "A data file"), b("এই ফাইলে কী আছে আর কোন সময়ের, তা এখানে লেখা।", "What this file contains and which period it covers."),
    [b("বর্ণনা পড়ে ফাইলটি নামিয়ে নিন।", "Read the description, then download the file.")]),
  "/transparency/decisions": g(b("সিদ্ধান্তের তালিকা", "Decision log"), b("অফিস কী সিদ্ধান্ত নিল, কবে আর কেন। নতুনটি আগে।", "What the office decided, when and why, newest first."),
    [b("ধরন বেছে নিয়ে তালিকা ছোট করুন।", "Choose a kind to narrow the list."), b("একটি সিদ্ধান্তের পাতা খুলতে তার লিংকে চাপুন।", "Press a decision's link to open its page.")]),
  "/volunteer/consent": g(b("সম্মতির কথা", "The person's consent"), b("কারও হয়ে রিপোর্ট লেখার আগে তাঁকে যে কথা পড়ে শোনাতে হয়, তা এখানে।", "The words to read to someone before you report for them."),
    [b("লেখাটি জোরে পড়ে শোনান।", "Read the text aloud to them."), b("তিনি রাজি হলে তবেই তাঁর হয়ে রিপোর্ট লিখুন।", "Write the report for them only if they agree.")], b("বিপদ হলে এখনই ৯৯৯-এ ফোন করুন।", "If someone is in danger, call 999 now.")),
  "/mfa": g(b("দুই ধাপে লগইন", "Two-step sign-in"), b("অফিসের কাজে ঢোকার আগে ফোনের অ্যাপের কোড দিয়ে নিশ্চিত হতে হয়।", "Before office work opens, you confirm it is you with a code from an app on your phone."),
    [b("ফোনে কোড দেখানোর অ্যাপটি খুলুন।", "Open the code app on your phone."), b("অ্যাপের কোড এখানে লিখুন। কোড প্রতি ৩০ সেকেন্ডে বদলায়।", "Type the app's code here. The code changes every 30 seconds."), b("ফোন হারালে আগে রাখা রিকভারি কোড ব্যবহার করুন।", "If you lost your phone, use a recovery code you saved.")]),
  "/publish/new": g(b("নতুন নোটিশ", "New notice"), b("দপ্তরের নতুন নোটিশ এখানে লেখা হয়।", "A new notice for your office is written here."),
    [b("নোটিশের শিরোনাম আর লেখা দিন, তারপর খসড়া রাখুন।", "Give the notice a title and text, then save the draft."), b("অনুমতির জন্য পাঠান। অন্য একজন প্রকাশ করবেন।", "Send it for approval. A second person publishes it.")]),
  "/publish/[ref]": g(b("একটি নোটিশের কাজ", "Working on a notice"), b("একটি নোটিশের খসড়া, অনুমতি, প্রকাশ, সংশোধন বা তুলে নেওয়া এখানে।", "A notice's draft, approval, publishing, correction or withdrawal."),
    [b("খসড়া দেখে নিয়ে পরের ধাপ বেছে নিন।", "Check the draft, then choose the next step."), b("তুলে নিতে অন্তত দশ অক্ষরের কারণ লিখুন।", "To withdraw, write a reason of at least ten letters.")], b("প্রকাশের পর লেখা বদলানো যায় না, শুধু সংশোধন করা বা তুলে নেওয়া যায়।", "After publishing, the text cannot be edited. It can only be corrected or withdrawn.")),
  "/publish/stats": g(b("দপ্তরের সংখ্যা", "Office figures"), b("আপনার দপ্তরের নোটিশের সংখ্যা। এগুলো সবাই দেখতে পান।", "Your office's notice figures. These are public."),
    [b("সংখ্যাগুলো দেখুন। খুব ছোট সংখ্যা লুকানো থাকে।", "Look at the figures. Very small numbers are hidden.")]),
  "/publish/team": g(b("দপ্তরের দল", "Office team"), b("কে কোন দপ্তরে কোন ভূমিকায় নোটিশ লেখেন।", "Who writes notices for which office, and in which role."),
    [b("নিজের ভূমিকা দেখুন।", "See your own role.")], b("সদস্য যোগ বা বাদ দেন একজন প্রশাসক।", "An administrator adds or removes members.")),
  ...STAFF_GUIDES,
};

/** Detail pages whose list-level guide was already written for the one item (`/issue` is "a report"): the same guide under the page's own route. */
for (const [route, from] of [["/issue/[ref]", "/issue"], ["/join/[token]", "/join"], ["/live/[ref]", "/live"], ["/notices/area/[key]", "/notices/area"],
  ["/print/board/[key]", "/print/board"], ["/print/notice/[ref]", "/print/notice"], ["/print/poster/[key]", "/print/poster"], ["/print/report-card/[key]", "/print/report-card"]] as const) {
  GUIDES[route] = GUIDES[from];
}

const GENERIC: Guide = g(b("এই পাতা", "This page"), b("এই পাতায় কী আছে তা উপরের শিরোনাম আর নিচের লেখায় দেখা যায়।", "What is on this page is shown in the heading and the text below it."), [b("উপরের বার থেকে অন্য পাতায় যেতে পারেন।", "Use the bar at the top to go to another page.")], b("আটকে গেলে সাহায্যের পাতা দেখুন।", "If you are stuck, see the help page."));

/** Does a route pattern with `[param]` parts (`/mp/[id]/works`) match a path (`/mp/12/works`)? */
const fits = (pattern: string, path: string): boolean => {
  const a = pattern.split("/"), c = path.split("/");
  return a.length === c.length && a.every((x, i) => (/^\[[^\]]+\]$/.test(x) ? c[i].length > 0 : x === c[i]));
};
const holes = (k: string) => (k.match(/\[/g) ?? []).length;

/**
 * The guide for a path: exact; else a route pattern of the same shape (`/ideas/ID-1` uses `/ideas/[ref]`, the one with fewest `[param]` parts first);
 * else the longest fixed prefix (`/issue/AB12` uses `/issue`); else a generic one.
 */
export function guideFor(path: string): Guide {
  const p = (path.split(/[?#]/)[0] || "/").replace(/\/+$/, "") || "/";
  if (GUIDES[p]) return GUIDES[p];
  const pattern = Object.keys(GUIDES).filter((k) => k.includes("[") && fits(k, p)).sort((a, c) => holes(a) - holes(c))[0];
  if (pattern) return GUIDES[pattern];
  const prefix = Object.keys(GUIDES).filter((k) => k !== "/" && !k.includes("[") && p.startsWith(`${k}/`)).sort((a, c) => c.length - a.length)[0];
  return prefix ? GUIDES[prefix] : GENERIC;
}

/** Words that carry no topic of their own in "what do I do here?" and its Bangla and Banglish forms. */
const FILLER = new Set(("what to do does did i we can could should is it its for on in me with how use work works explain tell about here there now "
  + "এখানে এই এটা এটি কী কি করব করবো করতে করা হবে যায় আমি আমরা আমার আছে কাজ কিসের কীসের জন্য বলুন বলো বলেন একটু সাহায্য "
  + "ekhane ki korbo korte kora hobe jay ami amra ache kisher jonno bolen bolo ektu").split(" "));
const STRONG_PAGE = /(পাতা|পেজ|page|এটা|এটি|this|ei pata|eta)/;
const WEAK_PAGE = /(এখানে|here|ekhane)/;

/**
 * Is the text "how do I use this page?" (not about any particular other topic)? Short, with a page word and a how/use word.
 * "এখানে" and "here" also name a place, so with only those ("এখানে পানি নেই, কী করব?") every other word must be filler: a message that names a problem
 * is a problem, not a page question.
 */
export function isPageQuestion(normalized: string): boolean {
  const ws = normalized.split(/\s+/).filter(Boolean);
  if (ws.length === 0 || ws.length > 14) return false;
  const words = ws.map((w) => w.replace(/[?!.,।’'"“”]/g, "")).filter(Boolean);
  const page = STRONG_PAGE.test(normalized) || (WEAK_PAGE.test(normalized) && words.every((w) => FILLER.has(w)));
  // "how do I use it", and the everyday ways of asking it: "what to do here?", "এখানে কী করতে হবে?", "এই পাতা কিসের জন্য?", "এটা কী?".
  const how = /(ব্যবহার|কীভাবে|কিভাবে|কি করব|কী করব|কি করতে|কী করতে|কি করা|কী করা|কি কি|কী কী|কিসের|কীসের|কাজ কী|কাজ কি|সাহায্য|use|how|what|which|explain|guide|কাজ করে|কী আছে|কি আছে|(ki|কী|কি) (korbo|korte|kora)|kisher|ki ache)/.test(normalized)
    || (ws.length <= 4 && /(^|\s)(কী|কি|ki)\??$/.test(normalized));
  // "এটা কীভাবে জানাব?" is about the thing the person names, not about the page: a question with a clear topic of its own is not a page question.
  // The general "what can Jonokotha do" and "help" answers do not count as a topic once the person points at this page.
  const topic = matchIntent(normalized);
  const ownTopic = topic && topic.confidence >= 0.65 && !["about", "help"].includes(topic.intent.id);
  return page && how && !/(রিপোর্ট কীভাবে|কীভাবে রিপোর্ট)/.test(normalized) && !ownTopic;
}

export function renderGuide(guide: Guide, lang: Lang): string {
  const head = `${guide.title[lang]}: ${guide.what[lang]}`;
  const steps = guide.steps.length ? `\n\n${lang === "bn" ? "কীভাবে ব্যবহার করবেন:" : "How to use it:"}\n${guide.steps.map((s, i) => `${lang === "bn" ? toBanglaDigits(String(i + 1)) : i + 1}. ${s[lang]}`).join("\n")}` : "";
  const tip = guide.tip ? `\n\n${lang === "bn" ? "টিপ:" : "Tip:"} ${guide.tip[lang]}` : "";
  return head + steps + tip;
}
