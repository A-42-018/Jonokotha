import { pair } from "./pair";

/** Text added by the redesign of the announcement composer, the admin screens and the no-access screen (b7*). */
export const adminRedesign = pair(
  {
    b7AdminOnly: "শুধু অ্যাডমিন দলের জন্য",
    b7AdminBody: "অ্যাডমিন কনসোল খুলতে অ্যাডমিন অ্যাকাউন্টে সাইন ইন করুন।",
    b7AdminAudit: "অ্যাডমিনের সিদ্ধান্ত অডিট লগে লেখা থাকে।",
    b7NoAccessAdmin: "এই পাতা শুধু অ্যাডমিন দলের জন্য। আপনি সে দলের হলে সঠিক অ্যাকাউন্টে সাইন ইন করুন।",
    b7AnPublished: "প্রকাশিত ঘোষণা",
    b7AnPreviewEmpty: "শিরোনাম ও ঘোষণা লিখলে এখানে দেখা যাবে।",
    b7AnPrivacy: "কারও ফোন নম্বর, ঠিকানা বা আইডি নম্বর লিখবেন না।",
    b7VfSourceNeeded: "যাচাই করতে হলে এই লিংক লাগবে।",
    b7ModInQueue: "তালিকায় আছে",
    b7ModAll: "সব",
    b7ModFilter: "তালিকা বাছাই",
    b7ModNone: "এই ভাগে কিছু নেই।",
    b7ModCapped: "সবচেয়ে পুরোনো {n}টি দেখানো হচ্ছে।",
  },
  {
    b7AdminOnly: "For the admin team only",
    b7AdminBody: "Sign in with an admin account to open the admin console.",
    b7AdminAudit: "Admin decisions are recorded in the audit log.",
    b7NoAccessAdmin: "This page is for the admin team only. If you are on it, sign in with the right account.",
    b7AnPublished: "Published announcements",
    b7AnPreviewEmpty: "Your title and announcement will appear here.",
    b7AnPrivacy: "Don't write anyone's phone number, address or ID number.",
    b7VfSourceNeeded: "This link is needed to verify.",
    b7ModInQueue: "In the queue",
    b7ModAll: "All",
    b7ModFilter: "Filter the queue",
    b7ModNone: "Nothing in this group.",
    b7ModCapped: "Showing the oldest {n}.",
  },
);
