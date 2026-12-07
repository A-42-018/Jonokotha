import { pair } from "./pair";

/** Home "your area at a glance" scoreboard: the data window label, count unit, bar legend and its screen-reader summary. */
export const areaScore = pair(
  {
    hmScData: "তথ্য:",
    hmScUnit: "{n}টি",
    hmScOther: "বাকি",
    hmScBarSr: "মোট {n}টির মধ্যে {p}টিতে কাজ চলছে, {d}টির সমাধান হয়েছে, বাকি {w}টি।",
    hmScOpen: "এলাকার সমস্যাগুলো দেখুন",
  },
  {
    hmScData: "Data:",
    hmScUnit: "{n}",
    hmScOther: "Others",
    hmScBarSr: "Of {n} in total, {p} in progress, {d} resolved, {w} others.",
    hmScOpen: "See the problems in this area",
  },
);
