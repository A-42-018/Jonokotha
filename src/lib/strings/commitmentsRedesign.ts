import { pair } from "./pair";

/** Words added by the redesigned commitments pages and public budget page. */
export const commitmentsRedesign = pair(
  {
    ctrLatest: "তালিকার সর্বশেষ হালনাগাদ: {date}।",
    ctrNone: "এই অবস্থায় কোনো প্রতিশ্রুতি নেই।",
    ctrDates: "সময়",
    ctrDone: "পূরণ হয়েছে বলে জানানো: {date}",
    ctrPolicy: "যাচাই নিয়ে",
    bgrFilters: "বেছে দেখুন",
    bgrCsv: "এলাকার অঙ্কগুলো নামান (সিএসভি)",
    bgrWrongTitle: "কোনো অঙ্ক ভুল মনে হলে?",
    bgrWrongBody: "আগে পাশের নথিটি খুলে মিলিয়ে দেখুন। তারপরও না মিললে অঙ্কের নিচের “এই বিষয়ে প্রশ্ন করুন” চেপে অফিসকে জানান।",
  },
  {
    ctrLatest: "List last updated: {date}.",
    ctrNone: "No commitment has this status.",
    ctrDates: "Dates",
    ctrDone: "Reported as delivered: {date}",
    ctrPolicy: "About checking",
    bgrFilters: "Narrow the list",
    bgrCsv: "Download this area's figures (CSV)",
    bgrWrongTitle: "Does a figure look wrong?",
    bgrWrongBody: "First open the document named beside it and compare. If it still does not match, press “Ask about this” under the figure to tell the office.",
  },
);
