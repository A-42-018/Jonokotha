"use client";
import type { Dict } from "@/lib/i18n";
import type { FailureKind } from "@/lib/failure";
import { buttonClass } from "./Button";

const KEYS = {
  offline: ["fpFlOffline", "fpFlOfflineSafe", "fpFlOfflineNext"],
  limit: ["fpFlLimit", "fpFlLimitSafe", "fpFlLimitNext"],
  server: ["fpFlServer", "fpFlServerSafe", "fpFlServerNext"],
  signin: ["fpFlSignin", "fpFlSigninSafe", "fpFlSigninNext"],
  other: ["fpFlOther", "fpFlOtherSafe", "fpFlOtherNext"],
} as const satisfies Record<FailureKind, readonly (keyof Dict)[]>;

/** The three plain lines of a failure: what happened, that nothing is lost, the one next step. */
export const failureLines = (t: Dict, kind: FailureKind): [string, string, string] => KEYS[kind].map((k) => t[k] as string) as [string, string, string];

/**
 * A failure in plain words (f-failstates): what happened, that nothing you wrote is lost, and exactly one next step.
 * `safe` replaces the standard "nothing is lost" line where the page can say something more exact (for example "your draft is on this phone").
 * Give `onRetry` for a retry button, or `signInHref` for the sign-in case; with neither, the next step is only the sentence.
 */
export default function FailureNote({ t, kind, onRetry, signInHref, safe, busy = false, className = "" }: {
  t: Dict; kind: FailureKind; onRetry?: () => void; signInHref?: string; safe?: string; busy?: boolean; className?: string;
}) {
  const [what, saf, next] = failureLines(t, kind);
  return (
    <div role="alert" className={`jk-failure space-y-2 rounded-xl border border-amber/60 bg-amber/10 p-3 text-start ${className}`}>
      <p className="font-semibold">{what}</p>
      <p className="text-sm">{safe ?? saf}</p>
      <p className="text-sm">{next}</p>
      {kind === "signin" && signInHref ? (
        <a href={signInHref} className={buttonClass({ variant: "primary" })}>{t.fpFlSigninGo}</a>
      ) : onRetry ? (
        <button type="button" disabled={busy} onClick={onRetry} className={buttonClass({ variant: "primary" })}>{t.stRetry}</button>
      ) : null}
    </div>
  );
}
