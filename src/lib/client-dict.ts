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
import { aiSortStrings } from "./strings/aiSort";
import { officeWs } from "./strings/officeWs";
import { referral } from "./strings/referral";
import { sales } from "./strings/sales";
import { finishPlannedOffice } from "./strings/finishPlannedOffice";
import { finishPlannedAdmin } from "./strings/finishPlannedAdmin";
import { trends } from "./strings/trends";
import { reportCard } from "./strings/reportCard";
import { mpWorks } from "./strings/mpWorks";
import { publisher } from "./strings/publisher";
import { triageStrings } from "./strings/triage";
import { videoPlus } from "./strings/videoPlus";
import { about } from "./strings/about";
import { funding } from "./strings/funding";
import { profilePage } from "./strings/profilePage";
import { home } from "./strings/home";
import { results } from "./strings/results";
import { refresh } from "./strings/refresh";
import { homeRedesign } from "./strings/homeRedesign";
import { recordsRedesign } from "./strings/recordsRedesign";
import { locateSeat } from "./strings/locateSeat";
import { homeSections } from "./strings/homeSections";
import { beforeAfter } from "./strings/beforeAfter";
import { readingRedesign } from "./strings/readingRedesign";
import { heroScene } from "./strings/heroScene";
import { areaScore } from "./strings/areaScore";
import { actionCards } from "./strings/actionCards";
import { accountMenu } from "./strings/accountMenu";
import { seatPicker } from "./strings/seatPicker";
import { work } from "./strings/work";
import { workAdmin } from "./strings/workAdmin";
import { docsAdmin } from "./strings/docsAdmin";

/**
 * Which strings the browser receives. Server components read the whole dictionary; only client components need strings
 * in the page data, and the staff workspaces carry about 40% of all text. The root layout therefore leaves the office
 * and admin groups out, and `app/office/layout.tsx` / `app/admin/layout.tsx` add their own group back (nested providers
 * merge). tests/unit/client-dict.test.ts guards the split: no client file outside the workspaces may use a group key.
 */
export type DictGroup = "office" | "admin" | "notices" | "publisher" | "reportMedia" | "sales" | "work";

export const GROUP_PARTS: Record<DictGroup, readonly { bn: object }[]> = {
  office: [office, office11, office15, officeOps, officeWs, officeMedia, officeEvents, liaison, referral, triageStrings, finishPlannedOffice, aiSortStrings],
  admin: [admin, adminConsole, adminPilot, adminRest, triageStrings, govAdmin, noticesAdmin, finishPlannedAdmin, workAdmin, docsAdmin],
  // Notices track (page-scoped): the string files are added by NT-P1 (notices), NT-M2 (publisher) and NT-V1/NT-V2 (reportMedia: the media gallery now, the recorder later).
  notices: [notices, govPages, mpWorks],
  publisher: [publisher],
  reportMedia: [mediaGallery, videoPlus],
  // /for-offices only (BM-4).
  sales: [sales],
  // Engineer office work orders (migration 0320): the office/engineer panels and the citizen's work timeline.
  work: [work],
};

/**
 * Text that only server components read, so no page needs to carry it. tests/unit/client-dict.test.ts follows every import
 * from every client component and fails if browser code starts to read one of these keys; move that file out of this list then.
 */
export const SERVER_ONLY: readonly { bn: object }[] = [
  about, accountMenu, actionCards, areaScore, beforeAfter, funding, heroScene, home, homeRedesign, homeSections,
  locateSeat, profilePage, readingRedesign, recordsRedesign, refresh, reportCard, results, seatPicker, trends,
];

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
  work: keysOf("work"),
};
const SERVER_KEYS = SERVER_ONLY.flatMap((p) => Object.keys(p.bn));
const ROOT_LEFT_OUT = new Set([...(Object.keys(KEYS) as DictGroup[]).flatMap((g) => [...KEYS[g]]), ...SERVER_KEYS]);

function pick(lang: Lang, keep: (k: string) => boolean): Dict {
  return Object.fromEntries(Object.entries(dict[lang]).filter(([k]) => keep(k))) as unknown as Dict;
}

/** The dictionary for the root layout: everything except the workspace groups and the server-only text. */
export function rootDict(lang: Lang): Dict {
  return pick(lang, (k) => !ROOT_LEFT_OUT.has(k));
}

/** The strings one workspace group adds on top of the root. */
export function groupDict(lang: Lang, ...groups: DictGroup[]): Dict {
  const want = new Set(groups.flatMap((g) => [...KEYS[g]]));
  return pick(lang, (k) => want.has(k));
}
