import { pair } from "./pair";

/** The area picker over the 300 real seats, and the vacant-seat message. */
export const seats = pair(
  {
    seSearchLabel: "জেলা, আসনের নাম বা আসন নম্বর লিখুন",
    seSearchHint: "যেমন: ঢাকা-১৭, পঞ্চগড় বা ১৫",
    seNoResults: "কোনো আসন পাওয়া যায়নি। পাড়ার নাম দিয়ে এখনো খোঁজা যায় না; জেলা বা আসন লিখুন, যেমন ঢাকা-১৫।",
    seSearchError: "এখন খোঁজা যাচ্ছে না। কিছুক্ষণ পরে আবার চেষ্টা করুন।",
    seSearching: "খুঁজছি…",
    seSeatNo: "আসন",
    seVacant: "খালি আসন",
    mpPhotoCredit: "ছবি: বাংলাদেশ জাতীয় সংসদ",
    seVacantNote: "এই আসনে এখন কোনো সংসদ সদস্য নেই। তবু আপনি সমস্যা জানাতে পারবেন।",
  },
  {
    seSearchLabel: "Type a district, seat name or seat number",
    seSearchHint: "For example: Dhaka-17, Panchagarh, 15 or Chattogram",
    seNoResults: "No seat found. Neighbourhood names cannot be searched yet; type a district or seat, such as Dhaka-15.",
    seSearchError: "Search is not working right now. Please try again shortly.",
    seSearching: "Searching…",
    seSeatNo: "Seat",
    seVacant: "Vacant seat",
    mpPhotoCredit: "Photo: Bangladesh Parliament",
    seVacantNote: "This seat has no Member of Parliament right now. You can still report a problem.",
  },
);
