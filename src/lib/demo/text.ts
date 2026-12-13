import type { Bi } from "./util";
import { bi } from "./util";

/** Texts of the demo banner and hub that are used outside the hub page. */
export const demoText: Record<"banner" | "short" | "staff" | "staffShort" | "gallery" | "exit" | "account" | "accountNote", Bi> = {
  banner: bi("সিমুলেটেড ডেমো মোড: সব তথ্য নমুনা, কোডে তৈরি; ডাটাবেসে কিছু যায় না বা আসে না।", "Simulated demo mode: all data is example data made in code. Nothing is read from or saved to the database."),
  short: bi("ডেমো: সব তথ্য নমুনা, কিছু জমা হয় না", "Demo: sample data, nothing is saved"),
  // The office, admin and publishing pages have no sample data: they show the account's real data, and saving is off.
  staff: bi("ডেমো চালু আছে: এই কাজের পাতায় আসল তথ্য দেখায়, কিন্তু কিছুই জমা হয় না।", "Demo mode is on: this staff page shows real data, and nothing you do is saved."),
  staffShort: bi("ডেমো চালু: তথ্য আসল, কিছু জমা হয় না", "Demo on: real data, saving is off"),
  gallery: bi("ডেমো তালিকা", "Demo list"),
  exit: bi("ডেমো বন্ধ করুন", "Exit demo"),
  account: bi("নমুনা অ্যাকাউন্ট", "Sample account"),
  accountNote: bi("ডেমোর নমুনা অ্যাকাউন্ট। এখানে যা দেখছেন তার কোনোটি আসল নয়।", "The demo's sample account. Nothing shown here is real."),
};
