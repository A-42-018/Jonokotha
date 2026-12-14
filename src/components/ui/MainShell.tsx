"use client";
import type { ReactNode } from "react";
import { usePathname } from "next/navigation";
import { cx } from "./cx";
import { tabBarHidden } from "./nav";
import TutorialButton from "@/components/help/TutorialButton";
import { tutorialFor } from "@/lib/tutorials";

/**
 * Page container. Browsing and workspace pages use the full desktop width (capped at 90rem, matching the header, so a 1920px screen keeps readable line lengths and one left edge); forms and reading pages keep a narrow column.
 * On phones it reserves room for the fixed bottom tab bar (64px bar + raised button + safe area).
 */
export default function MainShell({ children, footer }: { children: ReactNode; footer?: ReactNode }) {
  const path = usePathname();
  // Workspace and browsing pages use the full desktop width; forms and reading pages keep a centred narrow column.
  const wide = path === "/" || ["/office", "/dev/screens/office", "/dev/screens/case", "/dev/screens/announcements", "/dev/screens/admin-verification", "/dev/screens/admin-moderation", "/dev/screens/admin-notices", "/dev/screens/admin-notice-sources", "/dev/screens/admin-gov", "/dev/screens/admin-project-imports", "/dev/screens/office-events", "/admin", "/area", "/ideas", "/login", "/issue", "/me"].some((p) => path === p || path.startsWith(`${p}/`)) && !path.startsWith("/ideas/new");
  const bar = !tabBarHidden(path);
  const video = tutorialFor(path);   // the "watch the video" button of this page, if it has a tutorial
  return (
    <>
      <main
        id="main"
        className={cx(
          // min-h: the footer starts below the first screen, so lists that load after hydration do not push it (layout shift) while it is in view.
          "mx-auto min-h-[calc(100svh-4rem)] w-full px-4 pt-6 sm:px-6",
          wide ? "max-w-[90rem] 2xl:max-w-[120rem] lg:px-8" : ["/ideas/new", "/ask", "/ask/inbox", "/help", "/help/contact", "/help/channels", "/settings", "/about", "/accessibility", "/projects", "/commitments", "/budget", "/budgeting", "/consultations", "/polls", "/priorities", "/transparency", "/transparency/decisions", "/themes", "/metrics", "/open-data", "/mp-records", "/challenge", "/volunteer", "/rti", "/dev/screens/rti", "/privacy", "/terms", "/docs"].includes(path) || ["/projects/", "/commitments/", "/budgeting/", "/consultations/"].some((p) => path.startsWith(p)) ? "max-w-5xl" : ["/notifications", "/mp", "/mp/method"].includes(path) ? "max-w-4xl" : "max-w-3xl",
          footer || !bar ? "pb-6" : "pb-[calc(6rem+env(safe-area-inset-bottom))] lg:pb-6",
        )}
      >
        {video && <TutorialButton key={video.id} id={video.id} className="-mt-2 mb-3" />}
        {children}
      </main>
      {/* The footer is full width, so it sits after <main>, not inside it; on phones a green spacer under it clears the fixed bottom tab bar. */}
      {footer && (
        <div className="mt-auto">
          {footer}
          {bar && <div aria-hidden className="h-[calc(5rem+env(safe-area-inset-bottom))] bg-[#092f25] lg:hidden print:hidden" />}
        </div>
      )}
    </>
  );
}
