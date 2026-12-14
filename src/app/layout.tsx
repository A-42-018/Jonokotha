import type { Metadata, Viewport } from "next";
import { Noto_Sans_Bengali, Source_Sans_3, Source_Serif_4 } from "next/font/google";
import localFont from "next/font/local";
import "./globals.css";
import AccountMenu from "@/components/AccountMenu";
import ConstituencyPicker from "@/components/ConstituencyPicker";
import RegisterSW from "@/components/RegisterSW";
import BottomTabBar from "@/components/ui/BottomTabBar";
import SiteFooter from "@/components/SiteFooter";
import I18nProvider from "@/components/ui/I18nProvider";
import PersonalizationApplier from "@/components/ui/PersonalizationApplier";
import ThemeApplier from "@/components/ui/ThemeApplier";
import { FLAGS as MORE_FLAGS } from "@/lib/flags-more";
import { THEME_BOOT_SCRIPT } from "@/lib/theme";
import QueueSync from "@/components/offline/QueueSync";
import MainShell from "@/components/ui/MainShell";
import OfflineBanner from "@/components/ui/OfflineBanner";
import TopNav from "@/components/ui/TopNav";
import AccessToolbar from "@/components/ui/AccessToolbar";
import QuickSettingsLazy from "@/components/ui/QuickSettingsLazy";
import { ToastProvider } from "@/components/ui/Toast";
import DaduLauncher from "@/components/dadu/DaduLauncher";
import { areaByKey, getArea, getConstituencyId } from "@/lib/constituency-server";
import { signedAs as whoAmI, signedAsText } from "@/lib/signed-as";
import type { MenuRole } from "@/lib/nav-items";
import { DADU } from "@/lib/flags-dadu";
import VoiceNavButton from "@/components/voice/VoiceNavButton";
import { VOICE_NAV } from "@/lib/flags-voice-nav";
import { flagState } from "@/lib/capabilities";
import { currentUser, supabaseServer } from "@/lib/supabase/server";
import { accountAvatar, accountLabel } from "@/lib/accountLabel";
import { dict, getLang } from "@/lib/i18n";
import { rootDict } from "@/lib/client-dict";

// preload: false keeps ~190 KB of font files from competing with the page on slow links. display: swap (redesign §3.2) so the brand
// Bangla font is used on the first visit too; with display: optional most first visits fell back to each device's own Bangla font,
// which read thin and hazy. adjustFontFallback (on by default) sizes the fallback to limit the shift when the font arrives.
// Headings: Anek Bangla cut to the two weights they use (src/app/fonts/README.md). Not preloaded: measured, it made no difference.
// The Bangla file has no stand-in font of its own, so Latin letters fall through to the Latin font after it.
const headBangla = localFont({
  src: "./fonts/anek-bangla-bengali-600-700.woff2", weight: "600 700", variable: "--font-head-bn", display: "swap", preload: false, adjustFontFallback: false,
  declarations: [{ prop: "unicode-range", value: "U+0951-0952, U+0964-0965, U+0980-09E5, U+09F0-09FE, U+1CD0, U+1CD2, U+1CD5-1CD6, U+1CD8, U+1CE1, U+1CEA, U+1CED, U+1CF2, U+1CF5-1CF7, U+200C-200D, U+20B9, U+25CC, U+A8F1" }],
});
// English letters and digits: Source Sans for text, Source Serif for headings, the look of a formal public document. Neither holds Bangla,
// so Bangla text falls through to the fonts after them.
const latin = Source_Sans_3({ variable: "--font-latin", subsets: ["latin"], preload: false, display: "swap" });
const latinHead = Source_Serif_4({ variable: "--font-latin-head", subsets: ["latin"], preload: false, display: "swap" });
// Bangla body text: Noto Sans Bengali, whose digits have the familiar shapes (the face used before drew "১" wrongly). One variable file covers every weight.
const body = Noto_Sans_Bengali({ variable: "--font-body", subsets: ["bengali", "latin"], preload: false, display: "swap" });

/** Title and description follow the page language (the Bangla default, or English when chosen). */
export async function generateMetadata(): Promise<Metadata> {
  const t = dict[await getLang()];
  return { title: `${t.appName} — Jonokotha`, description: t.tagline };
}
export const viewport: Viewport = {
  themeColor: "#0b3d2e",
  width: "device-width",
  initialScale: 1,
  viewportFit: "cover",
};

export default async function RootLayout({ children }: LayoutProps<"/">) {
  const lang = await getLang();
  const t = dict[lang];
  const areaPromise = getArea();   // started now so it runs while the user lookup waits on the database
  let email: string | null = null;
  let avatar: string | null = null;
  let isStaff = false;
  let userId: string | null = null;
  let role: "citizen" | "staff" | "admin" | null = null;
  let signedRole: string | null = null;
  let workRole: MenuRole = null;   // which menus to show: the job's own pages, or the citizen ones
  try {
    const { user, isStaff: staff, role: r, actor } = await currentUser();
    role = r;
    userId = user?.id ?? null;
    email = accountLabel(user, t.account);   // a Facebook account may have no email
    avatar = accountAvatar(user);
    isStaff = staff;
    // "Role, area" for anyone with a working role (not shown for a plain citizen). The area is the name of the person's own office.
    const me = whoAmI(actor, await getConstituencyId());
    workRole = me?.role ?? (actor?.gov?.length ? "publisher" : null);
    if (me) {
      let area: string | null = null;
      if (me.areaKey) {
        // The remembered lookup (also used by the page) first; the database only when it is not an active area.
        const known = await areaByKey(me.areaKey).catch(() => null);
        if (known) area = lang === "bn" ? known.nameBn : known.nameEn;
        else {
          const { data } = await (await supabaseServer()).from("constituencies").select("name_bn,name_en").eq("key", me.areaKey).maybeSingle();
          area = data ? (lang === "bn" ? data.name_bn : data.name_en) : null;
        }
      }
      signedRole = t[`rcxRole_${me.role}`];
      signedRole = signedAsText(signedRole, area);   // the account menu names the role and its office
    }
  } catch { /* Supabase not configured: show signed-out header */ }
  // Voice navigation needs both switches; a missing database row counts as off.
  let voiceNav = false;
  if (VOICE_NAV) try { voiceNav = (await flagState(await supabaseServer(), "voice_nav"))?.enabled === true; } catch { /* no database: no button */ }
  return (
    // suppressHydrationWarning: the theme script below sets `data-theme` on <html> before React starts, so the server's markup and the page differ by that one attribute.
    <html lang={lang} className={`${headBangla.variable} ${latin.variable} ${latinHead.variable} ${body.variable}`} suppressHydrationWarning>
      {MORE_FLAGS.darkMode && <head><script dangerouslySetInnerHTML={{ __html: THEME_BOOT_SCRIPT }} /></head>}
      <body className="flex min-h-screen flex-col">
        <I18nProvider lang={lang} dicts={{ [lang]: rootDict(lang) }}>
        <a href="#main" className="sr-only focus:not-sr-only focus:fixed focus:start-2 focus:top-2 focus:z-[70] focus:inline-flex focus:min-h-11 focus:items-center focus:rounded-lg focus:bg-white focus:px-4 focus:font-semibold focus:text-civic focus:shadow-lg focus:outline-2 focus:outline-civic">{t.skipToContent}</a>
        <AccessToolbar />
        <QuickSettingsLazy />
        <TopNav
          isStaff={isStaff}
          userId={userId}
          workRole={workRole}
          voice={voiceNav}
          picker={
            <ConstituencyPicker
              selected={await areaPromise}
              signedIn={!!email}
              lang={lang}
              labels={{ open: t.cpOpen, choose: t.cpChoose, none: t.cpNone, title: t.cpTitle, hint: t.cpHint, current: t.cpCurrent, sample: t.cpSample, close: t.cpClose, searchLabel: t.seSearchLabel, searchHint: t.seSearchHint, noResults: t.seNoResults, error: t.seSearchError, searching: t.seSearching, seat: t.seSeatNo, vacant: t.seVacant, ls: { btn: t.lsBtn, busy: t.lsBusy, privacy: t.lsPrivacy, denied: t.lsDenied, unsupported: t.lsUnsupported, failed: t.lsFailed, outside: t.lsOutside, foundSeat: t.lsFoundSeat, foundDistrict: t.lsFoundDistrict, or: t.lsOr } }}
            />
          }
          account={
            <AccountMenu
              email={email}
              avatar={avatar}
              role={role}
              roleText={signedRole}
              work={workRole === "publisher" ? { href: "/publish", label: t.rnPublish } : null}
              labels={{ account: t.account, signIn: t.signIn, signOut: t.signOut, signingOut: t.signingOut, staff: t.staffRole, admin: t.roleAdmin, citizen: t.roleCitizen, profile: t.amProfile, settings: t.stTitle, office: t.officeCta, menu: t.amMenu }}
            />
          }
        />
          <PersonalizationApplier />
          <ThemeApplier />
          <OfflineBanner />
          <RegisterSW />
          <ToastProvider>
            <QueueSync />
            <MainShell footer={<SiteFooter t={t} />}>{children}</MainShell>
          </ToastProvider>
          <BottomTabBar workRole={workRole} />
          {DADU.on && <DaduLauncher label={t.ddLaunch} short={t.ddLaunchShort} />}
          {voiceNav && <VoiceNavButton signedIn={!!userId} />}
        </I18nProvider>
      </body>
    </html>
  );
}
