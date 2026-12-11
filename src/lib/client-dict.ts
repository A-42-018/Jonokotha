import { dict, type Dict, type Lang } from "./i18n";
import { admin } from "./strings/admin";
import { adminConsole } from "./strings/adminConsole";
import { adminPilot } from "./strings/adminPilot";
import { adminRest } from "./strings/adminRest";
import { liaison } from "./strings/liaison";
import { mediaGallery } from "./strings/mediaGallery";
import { notices } from "./strings/notices";
import { noticesAdmin } from "./strings/noticesAdmin";
import { office } from "./strings/office";
import { office11 } from "./strings/office11";
import { office15 } from "./strings/office15";
import { govAdmin } from "./strings/govAdmin";
import { govPages } from "./strings/govPages";
import { officeEvents } from "./strings/officeEvents";
import { officeMedia } from "./strings/officeMedia";
import { officeOps } from "./strings/officeOps";
import { officeWs } from "./strings/officeWs";
import { referral } from "./strings/referral";
import { sales } from "./strings/sales";
import { trends } from "./strings/trends";
import { reportCard } from "./strings/reportCard";
import { mpWorks } from "./strings/mpWorks";
import { publisher } from "./strings/publisher";
import { triageStrings } from "./strings/triage";
import { videoPlus } from "./strings/videoPlus";

/**
 * Which strings the browser receives. Server components read the whole dictionary; only client components need strings
 * in the page data, and the staff workspaces carry about 40% of all text. The root layout therefore leaves the office
 * and admin groups out, and `app/office/layout.tsx` / `app/admin/layout.tsx` add their own group back (nested providers
 * merge). tests/unit/client-dict.test.ts guards the split: no client file outside the workspaces may use a group key.
 */
export type DictGroup = "office" | "admin" | "notices" | "publisher" | "reportMedia" | "sales";

export const GROUP_PARTS: Record<DictGroup, readonly { bn: object }[]> = {
  office: [office, office11, office15, officeOps, officeWs, officeMedia, officeEvents, liaison, referral, triageStrings],
  admin: [admin, adminConsole, adminPilot, adminRest, triageStrings, govAdmin, noticesAdmin],
  // Notices track (page-scoped): the string files are added by NT-P1 (notices), NT-M2 (publisher) and NT-V1/NT-V2 (reportMedia: the media gallery now, the recorder later).
  notices: [notices, govPages, mpWorks],
  publisher: [publisher],
  reportMedia: [mediaGallery, videoPlus],
  // /for-offices only (BM-4). `trends` and `reportCard` are read by server components, so they are only listed to stay out of every page's data.
  sales: [sales, trends, reportCard],
};

/** Group keys that a client component outside the workspaces still reads (ui/ConfirmAction). They stay in the root. */
const ALWAYS = new Set(["cpCancel"]);

const keysOf = (g: DictGroup) => new Set(GROUP_PARTS[g].flatMap((p) => Object.keys(p.bn)).filter((k) => !ALWAYS.has(k)));
const KEYS: Record<DictGroup, Set<string>> = {
  office: keysOf("office"),
  admin: keysOf("admin"),
  notices: keysOf("notices"),
  publisher: keysOf("publisher"),
  reportMedia: keysOf("reportMedia"),
  sales: keysOf("sales"),
};
const ROOT_LEFT_OUT = new Set((Object.keys(KEYS) as DictGroup[]).flatMap((g) => [...KEYS[g]]));

function pick(lang: Lang, keep: (k: string) => boolean): Dict {
  return Object.fromEntries(Object.entries(dict[lang]).filter(([k]) => keep(k))) as unknown as Dict;
}

/** The dictionary for the root layout: everything except the workspace groups. */
export function rootDict(lang: Lang): Dict {
  return pick(lang, (k) => !ROOT_LEFT_OUT.has(k));
}

/** The strings one workspace group adds on top of the root. */
export function groupDict(lang: Lang, ...groups: DictGroup[]): Dict {
  const want = new Set(groups.flatMap((g) => [...KEYS[g]]));
  return pick(lang, (k) => want.has(k));
}
