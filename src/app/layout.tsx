import type { Metadata, Viewport } from "next";
import { Anek_Bangla, Hind_Siliguri } from "next/font/google";
import "./globals.css";
import AccountMenu from "@/components/AccountMenu";
import ConstituencyPicker from "@/components/ConstituencyPicker";
import RegisterSW from "@/components/RegisterSW";
import BottomTabBar from "@/components/ui/BottomTabBar";
import SiteFooter from "@/components/SiteFooter";
import I18nProvider from "@/components/ui/I18nProvider";
import PersonalizationApplier from "@/components/ui/PersonalizationApplier";
import ThemeApplier from "@/components/ui/ThemeApplier";
import QueueSync from "@/components/offline/QueueSync";
import MainShell from "@/components/ui/MainShell";
import OfflineBanner from "@/components/ui/OfflineBanner";
import TopNav from "@/components/ui/TopNav";
import AccessToolbar from "@/components/ui/AccessToolbar";
import QuickSettingsLazy from "@/components/ui/QuickSettingsLazy";
import { ToastProvider } from "@/components/ui/Toast";
import DaduLauncher from "@/components/dadu/DaduLauncher";
import DemoBanner from "@/components/DemoBanner";
import { demoOn } from "@/lib/demo-mode-server";
import { demoText } from "@/lib/demo/text";
import { getArea } from "@/lib/constituency-server";
import { DADU } from "@/lib/flags-dadu";
import { currentUser } from "@/lib/supabase/server";
import { accountAvatar, accountLabel } from "@/lib/accountLabel";
import { dict, getLang } from "@/lib/i18n";
import { rootDict } from "@/lib/client-dict";

// preload: false keeps ~190 KB of font files from competing with the page on slow links. display: swap (redesign §3.2) so the brand
// Bangla font is used on the first visit too; with display: optional most first visits fell back to each device's own Bangla font,
// which read thin and hazy. adjustFontFallback (on by default) sizes the fallback to limit the shift when the font arrives.
// Headings use static weights: 600 for headings, 700 only for the home H1. The variable Anek Bangla file is 156 KB; single weights are far smaller.
const head = Anek_Bangla({ variable: "--font-head", subsets: ["bengali", "latin"], weight: ["600", "700"], preload: false, display: "swap" });
const body = Hind_Siliguri({ variable: "--font-body", subsets: ["bengali", "latin"], weight: ["400", "500", "600"], preload: false, display: "swap" });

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
  const inDemo = await demoOn();
  const areaPromise = getArea();   // started now so it runs while the user lookup waits on the database
  let email: string | null = null;
  let avatar: string | null = null;
  let isStaff = false;
  let userId: string | null = null;
  let role: "citizen" | "staff" | "admin" | null = null;
  try {
    const { user, isStaff: staff, role: r } = await currentUser();
    role = r;
    userId = user?.id ?? null;
    email = accountLabel(user, t.account);   // a Facebook account may have no email
    avatar = accountAvatar(user);
    isStaff = staff;
  } catch { /* Supabase not configured: show signed-out header */ }
  return (
    <html lang={lang} className={`${head.variable} ${body.variable}`}>
      <body className="flex min-h-screen flex-col">
        <I18nProvider lang={lang} dicts={{ [lang]: rootDict(lang) }}>
        {inDemo && <DemoBanner text={demoText.banner[lang]} gallery={demoText.gallery[lang]} exit={demoText.exit[lang]} />}
        <AccessToolbar />
        <QuickSettingsLazy />
        <TopNav
          isStaff={isStaff}
          userId={userId}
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
          <BottomTabBar />
          {DADU.on && <DaduLauncher label={t.ddLaunch} short={t.ddLaunchShort} />}
        </I18nProvider>
      </body>
    </html>
  );
}
