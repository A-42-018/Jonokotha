import { pair } from "./pair";

/**
 * Strings of the "finish the planned entries" work: the sample menu and AI wording on the report page.
 * Draft wording for native Bangla review (docs/aibc/signoffs.md, group 3).
 */
export const finishPlanned = pair(
  {
    // Try an example (a-example)
    fpExTitle: "উদাহরণ দেখুন",
    fpExHint: "একটি নমুনা বেছে নিন, ওপরের ঘরে বসে যাবে। এতে আসল অভিযোগ জমা হয় না।",
    fpExLabel1: "রাস্তায় গর্ত",
    fpExText1: "পাড়ার বাজারের কাছে রাস্তায় বড় গর্ত। রাতে মোটরসাইকেল পড়ে যাচ্ছে। দ্রুত মেরামত দরকার।",
    fpExLabel2: "কলে পানি নেই",
    fpExText2: "আমাদের পাড়ায় তিন দিন ধরে কলে পানি আসছে না। বাচ্চা ও বয়স্ক মানুষদের খুব কষ্ট হচ্ছে।",
    fpExLabel3: "ড্রেন বন্ধ",
    fpExText3: "ড্রেন বন্ধ হয়ে গেছে, একটু বৃষ্টিতেই রাস্তায় পানি জমে যায়। দুর্গন্ধও হচ্ছে।",
    fpExLabel4: "রাস্তার বাতি নষ্ট",
    fpExText4: "স্কুলের সামনের রাস্তার বাতিগুলো এক সপ্তাহ ধরে জ্বলছে না। সন্ধ্যার পর চলাচল ভয়ের।",
    fpExActive: "এটি নমুনা লেখা। এটি সংরক্ষণ হয় না এবং অভিযোগ হিসেবে পাঠানো যায় না। আসল সমস্যা জানাতে নিজের কথায় লিখুন।",
    fpExClear: "নমুনা মুছে দিন",
    fpExSendBlocked: "ঘরে এখনও নমুনা লেখা আছে। ধাপ ১-এ নিজের কথা লিখে তারপর পাঠান।",
    // What the AI does, at the moment of use (a-ailabel)
    fpAiVoiceNote: "আপনি যা বলেন, তা লেখায় বদলায় আপনার ব্রাউজারের নিজের কণ্ঠ-সেবা; শব্দ চেনার জন্য সেবাটি শব্দ ব্রাউজার প্রস্তুতকারকের সার্ভারে পাঠাতে পারে। জনকথা শব্দ জমা রাখে না; শুধু ঘরে দেখা লেখাটাই থাকে। সেবাটি শব্দ কতদিন রাখে তা সেই সেবার নিয়ম, আমাদের নয়।",
    fpAiDraftNote: "“খসড়া তৈরি করুন” চাপলে আপনার লেখা (ফোন নম্বর, ইমেইল ও পরিচয়ের নম্বর ঢেকে) একটি বাইরের এআই সেবায় যায়। সেটি শুধু শিরোনাম, ধরন ও জায়গার পরামর্শ দেয়। পাঠানোর আগে আপনি দেখে বদলাতে পারবেন। আপনার লেখা কতদিন থাকে তা গোপনীয়তার পাতায় আছে।",
    fpAiPrivacyLink: "গোপনীয়তার পাতা",
  },
  {
    fpExTitle: "Try an example",
    fpExHint: "Pick a sample and it fills the box above. This does not file a real report.",
    fpExLabel1: "Hole in the road",
    fpExText1: "A big hole in the road near the neighbourhood market. Motorbikes fall in it at night. It needs repair soon.",
    fpExLabel2: "No water from the tap",
    fpExText2: "The tap in our neighbourhood has had no water for three days. Children and older people are suffering.",
    fpExLabel3: "Blocked drain",
    fpExText3: "The drain is blocked. After a little rain the road fills with water. There is also a bad smell.",
    fpExLabel4: "Street lights out",
    fpExText4: "The street lights on the road in front of the school have not worked for a week. Walking after dark is frightening.",
    fpExActive: "This is sample text. It is not saved and cannot be sent as a report. To report a real problem, write it in your own words.",
    fpExClear: "Clear the sample",
    fpExSendBlocked: "The box still holds the sample text. Write the problem in your own words in step 1, then send.",
    fpAiVoiceNote: "Your browser's own speech service turns what you say into text, and to do that it may send the sound to the browser maker's servers. Jonokotha does not keep the sound; only the text you see in the box stays. How long that service keeps the sound is set by that service, not by us.",
    fpAiDraftNote: "When you press Create draft, your words (with phone numbers, emails and ID numbers hidden) go to an outside AI service. It only suggests a title, a type and a place. You review and change it before sending. How long your text is kept is on the privacy page.",
    fpAiPrivacyLink: "Privacy page",
  },
);
