import { pair } from "./pair";

/** The report wizard's card layout: the quick-start box title and its chip, the divider, the manual category heading and the footer bar. */
export const reportPage = pair(
  {
    rpQuickTitle: "সবচেয়ে সহজ: নিজের ভাষায় বলুন",
    rpAutoFill: "ধাপ ১ থেকে ৩ নিজে ভরে যায়",
    rpOr: "অথবা",
    rpPickManual: "অথবা নিজে একটি ধরন বেছে নিন",
    rpSelected: "বেছে নেওয়া হয়েছে:",
    rpContinue: "এবার {step}",
    rpDraftSignIn: "লেখা থেকে খসড়া বানাতে সাইন ইন করতে হয়। আপনার লেখা এই ফোনে রাখা আছে, ফিরে এসে পাবেন। চাইলে নিচে নিজে ধরন বেছে এগোতে পারেন।",
    rpDraftSignInGo: "সাইন ইন করে খসড়া বানান",
  },
  {
    rpQuickTitle: "Quickest way: tell us in your own words",
    rpAutoFill: "Fills in steps 1 to 3",
    rpOr: "or",
    rpPickManual: "Or pick a category yourself",
    rpSelected: "Selected:",
    rpContinue: "Continue to {step}",
    rpDraftSignIn: "Making a draft from your words needs you to sign in. What you wrote stays on this phone and is here when you return. You can also pick a category below and carry on yourself.",
    rpDraftSignInGo: "Sign in to make the draft",
  },
);
