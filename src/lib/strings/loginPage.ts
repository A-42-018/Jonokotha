import { pair } from "./pair";

/** The sign-in page frame: heading, the welcome panel beside the form on wide screens, and the switch between password and emailed code. */
export const loginPage = pair(
  {
    lgTitle: "সাইন ইন করুন",
    lgTitleNew: "নতুন অ্যাকাউন্ট খুলুন",
    lgSub: "আপনার এলাকার সমস্যা জানাতে ও খোঁজ রাখতে",
    lgOrEmail: "অথবা ইমেইল দিয়ে",
    lgUseCode: "পাসওয়ার্ড ছাড়া ইমেইলে কোড নিয়ে সাইন ইন করুন",
    lgUsePassword: "পাসওয়ার্ড দিয়ে সাইন ইন করুন",
    lgWelcome: "জনকথায় আপনাকে স্বাগতম",
    lgPoint1: "এলাকার সমস্যা সরাসরি আপনার এমপির কাছে জানান",
    lgPoint2: "পাঠানো রিপোর্ট এখন কোন ধাপে আছে, দেখুন",
    lgPoint3: "এলাকার উন্নয়নে আপনার আইডিয়া দিন",
  },
  {
    lgTitle: "Sign in",
    lgTitleNew: "Create an account",
    lgSub: "to report problems in your area and follow them up",
    lgOrEmail: "or with email",
    lgUseCode: "Sign in with an emailed code, no password",
    lgUsePassword: "Sign in with a password",
    lgWelcome: "Welcome to Jonokotha",
    lgPoint1: "Report problems in your area straight to your MP",
    lgPoint2: "See which step each report you sent has reached",
    lgPoint3: "Share your ideas for improving the area",
  },
);
