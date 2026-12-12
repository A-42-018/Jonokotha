import type { Metadata } from "next";
import { dict, getLang } from "./i18n";

/** Browser-tab title of a page in the visitor's language, from the string tables: `export const generateMetadata = pageTitle("hpTitle");` (B10). */
export const pageTitle = (key: keyof typeof dict.bn) => async (): Promise<Metadata> => {
  const t = dict[await getLang()];
  return { title: `${t[key]} — ${t.appName}` };
};
