import { pair } from "./pair";

/** The monthly trend on /transparency (WP D). Read by a server component only. */
export const trends = pair(
  {
    trnTitle: "মাসে মাসে",
    trnLead: "গত ছয় মাসের প্রতি মাসে কতটি সমস্যা জানানো হয়েছে। তার মধ্যে এখন পর্যন্ত কতটি সমাধান হয়েছে।",
    trnMonth: "মাস",
    trnReported: "জানানো হয়েছে",
    trnSolved: "সমাধান হয়েছে",
    trnFew: "৫-এর কম",
    trnNotShown: "দেখানো হয়নি",
    trnHidden: "কারও পরিচয় যেন বোঝা না যায়, তাই কিছু সংখ্যা দেখানো হয় না। খুব ছোট সংখ্যা, আর যা থেকে ছোট সংখ্যা বের করা যায়।",
    trnEmpty: "মাসের হিসাব দেখানোর মতো যথেষ্ট রিপোর্ট এখনো নেই।",
    trnFail: "মাসের হিসাব এখন আনা গেল না।",
    trnChart: "মাস অনুযায়ী জানানো ও সমাধান হওয়া সমস্যার চার্ট। একই সংখ্যা নিচের তালিকায় আছে।",
  },
  {
    trnTitle: "Month by month",
    trnLead: "Problems reported in each of the last six months, and how many of those are solved by now.",
    trnMonth: "Month",
    trnReported: "Reported",
    trnSolved: "Solved",
    trnFew: "Fewer than 5",
    trnNotShown: "Not shown",
    trnHidden: "So that nobody can be picked out, we hide very small numbers, and numbers that would give one away.",
    trnEmpty: "There are not enough reports yet to show a monthly trend.",
    trnFail: "The monthly figures could not be loaded.",
    trnChart: "Chart of problems reported and solved by month. The same numbers are in the table below.",
  },
);
