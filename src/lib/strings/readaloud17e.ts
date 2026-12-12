import { pair } from "./pair";

/** WP 17e: note when read-aloud audio comes from an outside speech provider. WP 9: staff hint for a photo that matches another report. Draft for native Bangla review. */
export const readaloud17e = pair(
  {
    raOutside: "এই শোনানো হচ্ছে বাইরের একটি কণ্ঠ-সেবা দিয়ে। শুধু এই পাতার সবার সামনের লেখাটি, ব্যক্তিগত তথ্য মুছে পাঠানো হয়েছে।",
    raProviderNote: "বাংলা উচ্চারণ ফোনে কেমন শোনায়, তা এখনও মাপা হয়নি।",
    spmTitle: "একই ছবি",
    spmLead: "এই কেসের একটি ছবি আরেকটি রিপোর্টের ছবির সঙ্গে হুবহু মেলে। এটা শুধু একটি ইঙ্গিত। একই সমস্যা কি না, আপনি দেখে ঠিক করুন। কিছু নিজে থেকে বদলায় না।",
    spmItem: "{ref} রিপোর্টে একই ছবি আছে",
    spmError: "ছবি মেলানো গেল না।",
  },
  {
    raOutside: "This is being read by an outside speech service. Only the public text on this page is sent, with personal details removed.",
    raProviderNote: "How the Bangla voice sounds on phones has not been measured yet.",
    spmTitle: "Same photo",
    spmLead: "A photo on this case matches a photo on another report exactly. This is only a hint. You decide whether it is the same problem. Nothing changes by itself.",
    spmItem: "Same photo on report {ref}",
    spmError: "Could not check the photos.",
  },
);
