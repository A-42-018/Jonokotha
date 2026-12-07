import Link from "next/link";
import type { Dict } from "@/lib/i18n";

/**
 * The quiet, always-there line on report, ask and help pages. Not a banner: small text with the number as a tap-to-call link.
 * `pill`: the same two links in a soft red pill, for the report card's title row.
 */
export default function EmergencyNote({ t, withLink = true, pill = false }: { t: Dict; withLink?: boolean; pill?: boolean }) {
  if (pill) {
    return (
      <p className="jk-em-pill inline-flex flex-wrap items-center gap-x-2 rounded-full bg-danger/10 px-4 text-sm" data-testid="emergency-note">
        <a href="tel:999" className="inline-flex min-h-11 items-center gap-2 font-medium text-danger focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">
          <svg aria-hidden viewBox="0 0 24 24" className="size-4 shrink-0" fill="currentColor"><path d="M6.6 10.8a15.1 15.1 0 0 0 6.6 6.6l2.2-2.2a1 1 0 0 1 1-.25 11.4 11.4 0 0 0 3.6.57 1 1 0 0 1 1 1V20a1 1 0 0 1-1 1A17 17 0 0 1 3 4a1 1 0 0 1 1-1h3.5a1 1 0 0 1 1 1c0 1.25.2 2.46.57 3.6a1 1 0 0 1-.25 1z" /></svg>
          {t.emNote}
        </a>
        {withLink && <Link href="/help#emergency" className="inline-flex min-h-11 items-center text-foreground underline underline-offset-2">{t.emNoteMore}</Link>}
      </p>
    );
  }
  return (
    <p className="text-sm text-muted" data-testid="emergency-note">
      <a href="tel:999" className="inline-flex min-h-11 items-center font-medium text-danger underline underline-offset-2 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.emNote}</a>
      {withLink && <> <Link href="/help#emergency" className="inline-flex min-h-11 items-center underline underline-offset-2">{t.emNoteMore}</Link></>}
    </p>
  );
}
