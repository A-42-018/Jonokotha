import type { SupabaseClient } from "@supabase/supabase-js";
import type { NoticeParser } from "../ingest/parsers";
import type { GovKind, HolderTitle } from "../gov-rules";
import { BANGLADESH } from "./bd";

/**
 * Country adapters (B5.12; masterplan §2.8.4, §31 #21). A country is configuration: locale, currency, date format, administrative levels,
 * identity checks, notification channels and emergency numbers, plus the small code-side rules (phone format, numerals) in one file per country.
 * Shared modules call `adapterFor` and never mention a country. The database holds the same configuration (country_adapters, 0036) and the
 * active country (app_settings.country_code); the code-side adapters below are what the database cannot express.
 */
export interface AdminLevel { level: string; name_en: string; name_bn?: string }
/**
 * How a country's government is shaped (NT-X1). Declared here so a second country starts from configuration: the domain suffixes are also DATA in the
 * database (gov_source_domains, 0304), and the kind and title lists are also check constraints (0302). tests/unit/country-gov.test.ts keeps Bangladesh's
 * entry equal to both. Type imports only: this module is in browser code, so it must not pull the parsers in.
 */
export interface CountryGov {
  bodyKinds: readonly GovKind[];
  holderTitles: readonly HolderTitle[];
  /** Official government domain suffixes, as the allowlist stores them (a leading dot means subdomains only). */
  domainSuffixes: readonly string[];
  /** Which collector parsers this country's official pages are read with. */
  noticeParsers: readonly NoticeParser[];
}
export interface CountryAdapter {
  gov: CountryGov;
  code: string; nameEn: string; nameNative: string;
  defaultLocale: string; locales: string[]; currency: string; dateFormat: string; timezone: string;
  adminLevels: AdminLevel[];
  identityChecks: string[]; notificationChannels: string[]; emergencyNumbers: Record<string, string>;
  /** Normalises a phone number typed by a person to E.164, or null when it is not valid for this country. */
  normalizePhone(input: string): string | null;
  /** Digits as written by default in this country's primary locale. */
  numerals: "bn" | "en";
}

const REGISTRY: Record<string, CountryAdapter> = { [BANGLADESH.code]: BANGLADESH };
export const registerAdapter = (a: CountryAdapter) => { REGISTRY[a.code] = a; };
export const knownCountries = () => Object.keys(REGISTRY);

export function adapterFor(code: string | null | undefined): CountryAdapter {
  const a = REGISTRY[(code ?? "").toUpperCase()];
  if (!a) throw new Error(`No country adapter for "${code}"`);
  return a;
}

/** The active country: the database setting, else the COUNTRY_CODE environment variable, else Bangladesh (the first adapter). */
export async function activeCountry(sb: SupabaseClient): Promise<CountryAdapter> {
  const { data } = await sb.rpc("active_country");
  const code = typeof data === "string" ? data : process.env.COUNTRY_CODE ?? "BD";
  return REGISTRY[code.toUpperCase()] ?? BANGLADESH;
}

// Client-side display helpers (F5.12/F5.16), kept alongside the server adapter registry (B5.12).
export * from "./ui";
