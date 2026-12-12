import { pair } from "./pair";

/** Home "before and after" compare slider. The pictures are illustrations: the copy must never present them as a real case, a promise or a result. */
export const beforeAfter = pair(
  {
    baTitle: "সমস্যা মেটার আগে ও পরে",
    baLead: "দাগটি ডানে-বাঁয়ে সরিয়ে দুটি ছবি মিলিয়ে দেখুন।",
    baGroup: "একই রাস্তার আগের ও পরের ছবির তুলনা",
    baSlider: "আগের ও পরের ছবির ভাগ",
    baValue: "{before}% আগে, {after}% পরে",
    baBefore: "আগে",
    baAfter: "পরে",
    baCaption: "উদাহরণের ছবি: একটি সমস্যা মেটার আগে ও পরে রাস্তা কেমন হতে পারে। এটি আসল ঘটনা নয়, কোনো কথা দেওয়াও নয়।",
  },
  {
    baTitle: "Before and after a fix",
    baLead: "Drag the line left or right to compare the two pictures.",
    baGroup: "Comparison of the same street before and after",
    baSlider: "Share of the before and after pictures",
    baValue: "{before}% before, {after}% after",
    baBefore: "Before",
    baAfter: "After",
    baCaption: "Example picture: how a street can look before and after a problem is fixed. This is not a real case and not a promise.",
  },
);
