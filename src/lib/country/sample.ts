import { normalizeDigits } from "../digits";
import type { CountryAdapter } from "./index";

/**
 * A made-up SAMPLE country, to show that a second country is configuration and not new logic (WP 16 d). It is not a real place:
 * the code "XX" is reserved by ISO 3166 for private use and the currency "XXX" means "no currency". It carries no emergency numbers,
 * no administrative units and no data of any kind, because a real country needs sourced ones. It is deliberately NOT in the adapter
 * registry (`adapterFor("XX")` throws) and cannot be switched on. The user chooses the real second country (roadmap WP 18).
 */
export const SAMPLE_COUNTRY: CountryAdapter = {
  code: "XX", nameEn: "Sample country (not a real place)", nameNative: "Sample country (not a real place)",
  defaultLocale: "en", locales: ["en"], currency: "XXX", dateFormat: "yyyy-MM-dd", timezone: "UTC",
  adminLevels: [{ level: "region", name_en: "Region" }, { level: "district", name_en: "District" }, { level: "ward", name_en: "Ward" }],
  identityChecks: ["email_code"], notificationChannels: ["in_app", "email"], emergencyNumbers: {},
  numerals: "en",
  /** No domain is official for a place that does not exist, so nothing could be collected for it; only the generic feed parsers apply. */
  gov: { bodyKinds: ["ministry", "department", "agency", "other"], holderTitles: ["minister", "head_of_government"], domainSuffixes: [], noticeParsers: ["rss", "atom"] },
  /** The only rule that is true everywhere: E.164, a plus sign and 8 to 15 digits. A real country adds its own numbering plan. */
  normalizePhone(input) {
    const d = normalizeDigits(input).replace(/[\s()-]/g, "");
    return /^\+[1-9]\d{7,14}$/.test(d) ? d : null;
  },
};
