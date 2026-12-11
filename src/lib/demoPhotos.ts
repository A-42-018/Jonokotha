import { SAMPLE_PHOTOS } from "./demoSamplePhotos";

/**
 * Demo-only stand-in photos for the reports on the area page. The public issue list carries no photos, so for the demo each of these
 * reports shows a freely licensed photo of the same kind of problem from Wikimedia Commons, always marked "sample photo" in the UI.
 * They are not the citizens' own pictures. Files are in public/demo/issues (resized and cropped to 640×480 WebP; the CC BY-SA licences
 * apply to these adapted copies too). Remove an entry when the real report gets a real photo.
 * `at` is a sample map position for a report saved without one; it is shown as "sample location" and is used only when the report has
 * no position of its own. The photos of the sample cases are in demoSamplePhotos.ts.
 */
export type DemoPhoto = {
  src: string;
  alt: { bn: string; en: string };
  author: string;
  licence: string;
  licenceUrl: string;
  source: string;
  at?: { lat: number; lng: number };
};

const BY_SA_4 = "https://creativecommons.org/licenses/by-sa/4.0/";

export const DEMO_PHOTOS: Record<string, DemoPhoto> = {
  ...SAMPLE_PHOTOS,
  "JK-2026-1005": {
    src: "/demo/issues/JK-2026-1005.webp",
    alt: { bn: "বৃষ্টির দিনে দোকানের সামনের রাস্তায় পানি জমা অনেক গর্ত, পাশে একটি মোটরসাইকেল", en: "Water-filled potholes on a road in front of shops on a rainy day, with a motorbike beside them" },
    author: "Slyronit", licence: "CC BY-SA 4.0", licenceUrl: BY_SA_4,
    source: "https://commons.wikimedia.org/wiki/File:Potholed_road_outside_Kolkata_Airport.jpg",
    at: { lat: 23.7465, lng: 90.376 },
  },
  "JK-2026-1004": {
    src: "/demo/issues/JK-2026-1004.webp",
    alt: { bn: "গ্রামের রাস্তায় বড় গর্তে বৃষ্টির পানি জমে আছে", en: "Rainwater standing in large potholes on a village road" },
    author: "KEmel49", licence: "CC BY-SA 4.0", licenceUrl: BY_SA_4,
    source: "https://commons.wikimedia.org/wiki/File:Potholes_on_road.jpg",
    at: { lat: 23.744, lng: 90.379 },
  },
  "JK-2026-1003": {
    src: "/demo/issues/JK-2026-1003.webp",
    alt: { bn: "রাতে রাস্তার পাশের একটি বাতি নিভে আছে, দূরের বাতিগুলো জ্বলছে", en: "At night one street lamp by the road is dark while the lamps further on are lit" },
    author: "Andy (geograph.org.uk)", licence: "CC BY-SA 2.0", licenceUrl: "https://creativecommons.org/licenses/by-sa/2.0/",
    source: "https://commons.wikimedia.org/wiki/File:Broken_Street_Light_Stevenage_(The_White_Way_Lamppost_26)_-_geograph.org.uk_-_8268947.jpg",
    at: { lat: 23.7392, lng: 90.3655 },
  },
  "JK-2026-1002": {
    src: "/demo/issues/JK-2026-1002.webp",
    alt: { bn: "ঘরের মাঝখান দিয়ে যাওয়া খোলা নালায় নোংরা পানি জমে আছে, পাড় বস্তা দিয়ে আটকানো", en: "Dirty water standing in an open drain between houses, its banks held up with sandbags" },
    author: "SuSanA Secretariat (photo by Ashley Wheaton)", licence: "CC BY 2.0", licenceUrl: "https://creativecommons.org/licenses/by/2.0/",
    source: "https://commons.wikimedia.org/wiki/File:Drain_in_Kalibari_community_(3682826791).jpg",
  },
  "JK-2026-1001": {
    src: "/demo/issues/JK-2026-1001.webp",
    alt: { bn: "রাস্তা ভেঙে বড় গর্ত হয়েছে, ভেতরে আবর্জনা", en: "The road has broken open into a large hole with rubbish inside" },
    author: "Rrthakur22", licence: "CC BY-SA 4.0", licenceUrl: BY_SA_4,
    source: "https://commons.wikimedia.org/wiki/File:Broken_Roads_in_India%27s_Capital_New_Delhi.jpg",
    at: { lat: 23.7348, lng: 90.3842 },
  },
};
