import type { ReactNode } from "react";
import { groupDict, type DictGroup } from "@/lib/client-dict";
import { getLang } from "@/lib/i18n";
import I18nProvider from "./I18nProvider";

/** Adds a staff workspace's strings to the browser data for everything inside (the root layout leaves them out; see lib/client-dict.ts). */
export default async function GroupDict({ groups, children }: { groups: DictGroup[]; children: ReactNode }) {
  const lang = await getLang();
  return <I18nProvider dicts={{ [lang]: groupDict(lang, ...groups) }}>{children}</I18nProvider>;
}
