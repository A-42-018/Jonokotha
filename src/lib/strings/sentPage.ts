import { pair } from "./pair";

/** The "report sent" screen: the copy button on the number, the three-step timeline, the receipt panel's short lines and the two actions. */
export const sentPage = pair(
  {
    snCopy: "কপি করুন",
    snShare: "শেয়ার",
    snToday: "আজ",
    snFiled: "পাঠানো হয়েছে",
    snAck: "অফিসের সাড়া",
    snUpdate: "পরবর্তী আপডেট",
    snAbout: "প্রায় {time}",
    snScan: "রসিদ আসল কি না দেখতে স্ক্যান করুন",
    snPrint: "রসিদ ছাপুন / পিডিএফ",
    snNoPersonal: "রসিদে আপনার ব্যক্তিগত তথ্য থাকে না।",
    snProgress: "সমস্যার অগ্রগতি দেখুন",
    snAnother: "আরেকটি সমস্যা জানান",
    snTimelineAria: "সময়ের লক্ষ্য, ধাপে ধাপে",
  },
  {
    snCopy: "Copy",
    snShare: "Share",
    snToday: "Today",
    snFiled: "Filed",
    snAck: "Office reply",
    snUpdate: "Next update",
    snAbout: "About {time}",
    snScan: "Scan to verify the receipt",
    snPrint: "Print receipt / PDF",
    snNoPersonal: "The receipt carries none of your personal details.",
    snProgress: "See your report's progress",
    snAnother: "Report another problem",
    snTimelineAria: "Time targets, step by step",
  },
);
