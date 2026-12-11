import { pair } from "./pair";

/** Video and photo gallery on a case page (NT-V1). Page-scoped: group `reportMedia` (see lib/client-dict.ts), loaded on /issue/[ref] and in the office. */
export const mediaGallery = pair(
  {
    mgVideoAlt: "ভিডিও {n}",
    mgPlay: "ভিডিও দেখতে ছুঁয়ে দিন। প্রায় {mb} এমবি ডেটা লাগবে।",
    mgDuration: "{sec} সেকেন্ডের ভিডিও",
    mgNoSound: "এতে শব্দ নেই",
    mgDownload: "ভিডিওটি চলছে না? ডাউনলোড করুন",
    mgSample: "এটি নমুনা, আসল ভিডিও নয়",
    mgUnavailable: "ভিডিওটি এখন দেখানো যাচ্ছে না।",
  },
  {
    mgVideoAlt: "Video {n}",
    mgPlay: "Tap to play. It uses about {mb} MB of data.",
    mgDuration: "{sec} second video",
    mgNoSound: "No sound",
    mgDownload: "Video not playing? Download it",
    mgSample: "This is a sample, not a real video",
    mgUnavailable: "The video cannot be shown right now.",
  },
);
