import { pair } from "./pair";

/** Words added by the redesigned welcome, receipt check, new password and two-step pages. */
export const authRedesign = pair(
  {
    auChipPrivate: "নাম ও ইমেইল সবার সামনে যায় না",
    auChipBrowse: "অ্যাকাউন্ট ছাড়াই ঘুরে দেখা যায়",
    auVerifyLead: "সমস্যা নম্বর আর যাচাইয়ের কোড দিয়ে দেখুন রসিদটি আসল কি না।",
    auQrHint: "রসিদের কিউআর কোড ফোনের ক্যামেরায় ধরলে ঘর দুটো নিজে থেকেই পূরণ হয়ে যায়।",
    auResetLead: "এমন পাসওয়ার্ড দিন যা আপনার মনে থাকবে, কিন্তু অন্য কেউ আন্দাজ করতে পারবে না।",
    auRules: "পাসওয়ার্ডের শর্ত",
    auRuleLength: "অন্তত ৮ অক্ষর",
    auRuleMatch: "দুটি পাসওয়ার্ড মিলেছে",
    auRuleDone: "হয়েছে",
    auRuleNot: "এখনো হয়নি",
    auCodeSafe: "এই কোড কাউকে বলবেন না। ফোনে বা মেসেজে কেউ চাইলেও দেবেন না।",
  },
  {
    auChipPrivate: "Your name and email stay private",
    auChipBrowse: "Look around without an account",
    auVerifyLead: "Enter the reference and check code to see whether a receipt is genuine.",
    auQrHint: "Point your phone camera at the receipt's QR code and both boxes are filled in for you.",
    auResetLead: "Choose a password you can remember and nobody else can guess.",
    auRules: "Password rules",
    auRuleLength: "At least 8 characters",
    auRuleMatch: "Both passwords match",
    auRuleDone: "done",
    auRuleNot: "not yet",
    auCodeSafe: "Never share this code, even if someone asks for it by phone or message.",
  },
);
