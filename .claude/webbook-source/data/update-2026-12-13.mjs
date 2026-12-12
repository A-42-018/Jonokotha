// Changes of 13 December 2026: branch user-fixes, merged into main. Applied after the 12 December changes.
import "./update-2026-12-12.mjs";
import a from "./a.mjs"; import b from "./b.mjs"; import c from "./c.mjs"; import d from "./d.mjs";
import e from "./e.mjs"; import f from "./f.mjs"; import g from "./g.mjs";

const ALL = [a, b, c, d, e, f, g].flat();
const get = (id) => { const x = ALL.find((y) => y.id === id); if (!x) throw new Error("no entry " + id); return x; };
const addEv = (x, more) => { x.ev = x.ev ? x.ev + " · " + more : more; };
const addNote = (id, en, bn, ev) => { const x = get(id); if (ev) addEv(x, ev); x.note = [(x.note ? x.note[0] + " " : "") + en, (x.note ? x.note[1] + " " : "") + bn]; };

/** The helper is now Mina. */
{
  const x = get("f-dadu");
  x.name = ["Mina, the friendly helper", "মিনা, সহায়ক বন্ধু"];
  x.what = [x.what[0].replace("(জমির দাদু)", "(মিনা)"), x.what[1].replace("(জমির দাদু)", "(মিনা)")];
}
addNote("f-dadu", "On 13 December 2026 the character changed from Jomir Dadu to Mina, our own woman character, with female voices. It also understands more everyday Banglish.",
  "১৩ ডিসেম্বর ২০২৬ থেকে চরিত্রটি জমির দাদুর বদলে মিনা, আমাদের নিজস্ব নারী চরিত্র, নারী কণ্ঠসহ। এটি দৈনন্দিন বাংলিশ আরও ভালো বোঝে।");

/** The header chip was removed, so it is no longer built. */
Object.assign(get("e-trustchip"), { st: "planned", wp: "WP 7", ev: "", miss: null, where: "",
  note: ["The chip was built on 12 December and removed from the header on 13 December to keep the header simple. The trust page is still there.", "চিহ্নটি ১২ ডিসেম্বর তৈরি হয়েছিল, হেডার সহজ রাখতে ১৩ ডিসেম্বর সরানো হয়েছে। আস্থার পাতাটি আগের মতোই আছে।"] });

/** Smaller changes. */
addNote("b-photos", "Problem photos now have a magnifier under the mouse and a full-screen viewer that zooms.",
  "সমস্যার ছবিতে এখন মাউসের নিচে বড় করে দেখা ও পুরো পর্দায় জুম করা যায়।", "src/components/ui/ZoomImage.tsx");
addNote("f-lang", "The header has a Bangla/English switch. Citizen, office and admin screens use plainer Bangla words, and a test keeps the old words out; no native reader has checked them yet.",
  "হেডারে বাংলা/ইংরেজি সুইচ আছে। নাগরিক, অফিস ও অ্যাডমিন পর্দায় সহজ বাংলা শব্দ, আর পুরোনো শব্দ ঠেকাতে একটি পরীক্ষা আছে; কোনো মাতৃভাষী পাঠক এখনো দেখেননি।", "src/components/ui/TopNav.tsx");
