"use client";
import Link from "next/link";
import { useEffect } from "react";
import State, { btnPrimary, btnSecondary } from "@/components/ui/State";
import { failureKind } from "@/lib/failure";
import { failureLines } from "@/components/ui/FailureNote";
import { useT } from "@/components/ui/useT";

export default function ErrorPage({ error, retry }: { error: unknown; retry: () => void }) {
  const t = useT();
  useEffect(() => { console.error(error); }, [error]);
  const kind = failureKind(error);
  if (kind !== "other") {
    const [what, safe, next] = failureLines(t, kind);
    return (
      <State kind={kind === "offline" ? "offline" : "error"} title={what} body={`${safe} ${next}`} live="assertive">
        <button type="button" onClick={() => retry()} className={btnPrimary}>{t.stRetry}</button>
      </State>
    );
  }
  return (
    <State kind="error" title={t.stErrorTitle} body={t.stErrorBody} live="assertive">
      <button type="button" onClick={() => retry()} className={btnPrimary}>{t.stRetry}</button>
      <Link href="/" className={btnSecondary}>{t.stGoHome}</Link>
    </State>
  );
}
