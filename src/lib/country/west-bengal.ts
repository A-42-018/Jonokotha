import { normalizeDigits } from "../digits";
import type { CountryAdapter } from "./index";
import type { CountryConfig } from "./ui";

/**
 * The second-country pack, a DRAFT: West Bengal, India, a Bangla-speaking state next to Bangladesh (J-3, docs/global-readiness.md).
 * It shows that a new country is configuration and not new logic. It holds only the shape of the place: no emergency numbers, no areas,
 * no offices, no people, because each of those needs a checked source. It is deliberately NOT in the adapter registry
 * (`adapterFor("IN")` throws) and nothing in the app can switch it on. No partner or office there is claimed.
 */
export const WEST_BENGAL: CountryAdapter = {
  code: "IN", nameEn: "India (West Bengal)", nameNative: "ভারত (পশ্চিমবঙ্গ)",
  defaultLocale: "bn", locales: ["bn", "en"], currency: "INR", dateFormat: "dd/MM/yyyy", timezone: "Asia/Kolkata",
  adminLevels: [
    { level: "district", name_en: "District", name_bn: "জেলা" }, { level: "subdivision", name_en: "Subdivision", name_bn: "মহকুমা" },
    { level: "block", name_en: "Block or municipality", name_bn: "ব্লক বা পৌরসভা" }, { level: "ward", name_en: "Gram panchayat or ward", name_bn: "গ্রাম পঞ্চায়েত বা ওয়ার্ড" },
  ],
  identityChecks: ["email_code"], notificationChannels: ["in_app", "web_push", "email"], emergencyNumbers: {},
  numerals: "bn",
  gov: {
    bodyKinds: ["ministry", "department", "directorate", "agency", "authority", "commission", "district_administration", "other"],
    holderTitles: ["minister", "state_minister", "head_of_government"],
    domainSuffixes: [".gov.in", ".nic.in"],
    noticeParsers: ["rss", "atom", "link_list_pdf", "json_list", "ckan"],
  },
  /** Indian mobile numbers: ten digits starting 6 to 9, written with +91, 91, 0 or nothing in front. */
  normalizePhone(input) {
    const m = normalizeDigits(input).replace(/[\s()-]/g, "").match(/^(?:\+91|91|0)?([6-9]\d{9})$/);
    return m ? `+91${m[1]}` : null;
  },
};

/** How the screens would format things there. Kept here, not in `ADAPTERS`, so it costs the browser nothing until the pack is real. */
export const WEST_BENGAL_UI: CountryConfig = {
  code: "IN",
  name: { bn: "ভারত (পশ্চিমবঙ্গ)", en: "India (West Bengal)" },
  timezone: "Asia/Kolkata",
  locale: { bn: "bn-IN", en: "en-IN" },
  speechLocale: { bn: "bn-IN", en: "en-IN" },
  currency: { code: "INR", symbol: "₹" },
  grouping: "indian",
  /** An approximate outer box around the state; real boundaries would come from a licensed source. */
  bbox: { minLat: 21.4, maxLat: 27.3, minLng: 85.7, maxLng: 89.9 },
  hierarchy: [
    { bn: "জেলা", en: "District" },
    { bn: "ব্লক বা পৌরসভা", en: "Block or municipality" },
    { bn: "গ্রাম পঞ্চায়েত বা ওয়ার্ড", en: "Gram panchayat or ward" },
  ],
  costBands: {
    s: { bn: "কম (১ লাখ রুপির নিচে)", en: "Low (under 1 lakh rupees)" },
    m: { bn: "মাঝারি (১–১০ লাখ রুপি)", en: "Medium (1–10 lakh rupees)" },
    l: { bn: "বেশি (১০ লাখ রুপির বেশি)", en: "High (over 10 lakh rupees)" },
  },
};
