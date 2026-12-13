/**
 * Input clean-up for the land helper (voice commands and the AI helper): digits, case, and Bangla typed in Latin letters ("Banglish").
 * Pure and client-safe. The Banglish table is ported from LandShield BD (backend/app/services/assistant/normalize.py).
 * The output is for MATCHING only, never shown as a translation.
 */
import { normalizeDigits } from "../digits";

export const BANGLISH: Record<string, string> = {
  report: "রিপোর্ট", ripor: "রিপোর্ট", riport: "রিপোর্ট", problem: "সমস্যা", somossa: "সমস্যা", shomosha: "সমস্যা", samasya: "সমস্যা", complaint: "সমস্যা", ovijog: "সমস্যা", obhijog: "সমস্যা",
  idea: "আইডিয়া", aidia: "আইডিয়া", ideas: "আইডিয়া",
  mp: "এমপি", empi: "এমপি", sangsad: "সংসদ", songsod: "সংসদ",
  poll: "পোল", polls: "পোল", vote: "ভোট", vot: "ভোট",
  rti: "আরটিআই", tothyo: "তথ্য", tathya: "তথ্য", odhikar: "অধিকার",
  help: "সাহায্য", sahajjo: "সাহায্য", shahajjo: "সাহায্য", guide: "গাইড",
  login: "লগইন", signin: "লগইন", logout: "লগআউট",
  privacy: "গোপনীয়তা", gopon: "গোপন", terms: "শর্ত", about: "সম্পর্কে", settings: "সেটিংস", setting: "সেটিংস", home: "হোম", back: "ফিরে",
  notification: "নোটিফিকেশন", notifications: "নোটিফিকেশন", project: "প্রকল্প", projects: "প্রকল্প", prokolpo: "প্রকল্প",
  area: "এলাকা", elaka: "এলাকা", budget: "বাজেট", bajet: "বাজেট",
  contact: "যোগাযোগ", jogajog: "যোগাযোগ", language: "ভাষা", bhasha: "ভাষা", bangla: "বাংলা", english: "ইংরেজি",
  land: "জমি", jomi: "জমি", jami: "জমি", zomi: "জমি", bhumi: "ভূমি", vumi: "ভূমি", namjari: "নামজারি", mutation: "নামজারি", khatian: "খতিয়ান", khotian: "খতিয়ান", dolil: "দলিল", deed: "দলিল", porcha: "পর্চা", mouza: "মৌজা", tahsil: "তহসিল", office: "অফিস", ofis: "অফিস",
  kinbo: "কিনব", kinte: "কিনতে", kena: "কেনা", buy: "কিনতে",
  dhonnobad: "ধন্যবাদ", dhanyabad: "ধন্যবাদ", thanks: "ধন্যবাদ", thank: "ধন্যবাদ", shukriya: "ধন্যবাদ",
  // Everyday local problems, the words citizens type most.
  rasta: "রাস্তা", raasta: "রাস্তা", road: "রাস্তা", bridge: "সেতু", setu: "সেতু", kalvert: "কালভার্ট",
  bhanga: "ভাঙা", vanga: "ভাঙা", venge: "ভেঙে", bhenge: "ভেঙে", gorto: "গর্ত",
  pani: "পানি", paani: "পানি", water: "পানি", jol: "পানি",
  bidyut: "বিদ্যুৎ", biddut: "বিদ্যুৎ", biddyut: "বিদ্যুৎ", bijli: "বিদ্যুৎ", electricity: "বিদ্যুৎ", light: "বাতি", bati: "বাতি",
  drain: "ড্রেন", nala: "নালা", nordoma: "নর্দমা", jolaboddhota: "জলাবদ্ধতা", jolabaddhota: "জলাবদ্ধতা",
  moyla: "ময়লা", moila: "ময়লা", aborjona: "আবর্জনা", garbage: "ময়লা", waste: "ময়লা", gondho: "দুর্গন্ধ",
  nai: "নেই", nei: "নেই", bondho: "বন্ধ", kharap: "খারাপ", jome: "জমে", porishkar: "পরিষ্কার", kon: "কোন", dekhe: "দেখে", ofise: "অফিস",
  gas: "গ্যাস", school: "স্কুল", iskul: "স্কুল", hospital: "হাসপাতাল", haspatal: "হাসপাতাল", bazar: "বাজার", mosha: "মশা",
  // Everyday Banglish question and status words (matching only).
  amar: "আমার", amader: "আমাদের", ami: "আমি", ki: "কী", kibhabe: "কীভাবে", kivabe: "কীভাবে", kibhave: "কীভাবে", kothay: "কোথায়", kothai: "কোথায়", koto: "কত", korbo: "করব", dekhbo: "দেখব", dekhte: "দেখতে", chai: "চাই", janabo: "জানাব", janate: "জানাতে", jante: "জানতে",
  samossa: "সমস্যা", somosya: "সমস্যা", shomossha: "সমস্যা", shomoshya: "সমস্যা",
  obostha: "অবস্থা", abostha: "অবস্থা", holo: "হলো", hoilo: "হলো", pathiyechi: "পাঠিয়েছি", pathaisi: "পাঠিয়েছি", pathalam: "পাঠালাম", uttor: "উত্তর", jobab: "জবাব", prosno: "প্রশ্ন", proshno: "প্রশ্ন",
  notice: "নোটিশ", notices: "নোটিশ", nortis: "নোটিশ", notis: "নোটিশ", ghoshona: "ঘোষণা", password: "পাসওয়ার্ড", pasword: "পাসওয়ার্ড", account: "অ্যাকাউন্ট", bhule: "ভুলে", gechi: "গেছি", data: "ডেটা",
  photo: "ছবি", photos: "ছবি", picture: "ছবি", chobi: "ছবি", lights: "বাতি", streetlight: "বাতি", lamp: "বাতি", complain: "সমস্যা", mucche: "মুছে", muche: "মুছে",
  hello: "হ্যালো", hi: "হ্যালো", hey: "হ্যালো", salam: "সালাম", assalamualaikum: "সালাম", nomoshkar: "নমস্কার",
};
/** Keys of the table that are plain English words (they map to Bangla for matching, but typing them does not make a message Banglish). */
const ENGLISH_KEYS = new Set("notice notices password account data photo photos picture lights lamp complain streetlight report problem complaint idea ideas mp poll polls vote rti help guide login signin logout privacy terms about settings setting home back notification notifications project projects area budget contact language english land mutation deed office buy road bridge water electricity light drain garbage waste gas school hospital thanks thank hello hi hey".split(" "));

/** A greeting on its own is answered in the page language: "hi" on a Bangla page gets Bangla. */
const GREETINGS = new Set("hi hello hey thanks thank".split(" "));

const GLUE = new Set("ami amar apnar ki kivabe kibhabe kothay kotha koto ache achhe nai chai korbo korte koren kori dekhbo dekhte janbo jante bolen bolun kemne keno hobe lagbe dorkar lagse lagche legeche agun kamreche kamrayse nai nei ase hoy hoi na hoyeche hoise hoye gese geche korbo jabo diben dao chay kothai koi kobe amader amra ekta kono onek khub kharap bondho ta ti er r o ar kore".split(" "));
const BENGALI = /[ঀ-৿]/;
const LATIN_WORD = /[a-z]+/g;

/** Trim, NFC, drop zero-width marks, Bangla digits to ASCII, lowercase Latin, one space. */
export function clean(text: string): string {
  return normalizeDigits((text ?? "").normalize("NFC").replace(/[​-‍﻿]/g, "")).replace(/\s+/g, " ").trim().toLowerCase();
}

/** `clean` plus the Banglish and English-keyword table, so "namjari kharcha" reads like "নামজারি খরচ". */
export function normalize(text: string): string {
  return clean(text).replace(LATIN_WORD, (w) => BANGLISH[w] ?? w).normalize("NFC");
}

/** Matching form: long vowels fold to short, so কী/কি and ভূমি/ভুমি match either way. */
export const fold = (s: string): string => s.normalize("NFC").replace(/ী/g, "ি").replace(/ূ/g, "ু");

/** Words of normalised text: Latin or digit runs, and Bengali runs. */
export const tokens = (s: string): string[] => fold(s).match(/[a-z0-9]+|[ঀ-৿]+/g) ?? [];

/** The language to answer in: Bangla script means bn; Latin means en unless it is Banglish or only a greeting (then the page language). */
export function replyLang(text: string, page: "bn" | "en"): "bn" | "en" {
  const raw = clean(text);
  if (BENGALI.test(raw)) return "bn";
  const words = raw.match(LATIN_WORD) ?? [];
  if (words.length === 0 || words.some((w) => GLUE.has(w)) || words.every((w) => GREETINGS.has(w))) return page;
  return words.every((w) => w in BANGLISH && !ENGLISH_KEYS.has(w)) ? page : "en";
}
