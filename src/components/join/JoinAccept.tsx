"use client";
import { useState } from "react";
import Button from "@/components/ui/Button";
import { useT } from "@/components/ui/useT";
import { api } from "@/lib/api-client";

/**
 * The accept button of an invitation the signed-in account may take. It calls the existing accept route for that kind of invitation; the database
 * checks the confirmed email, the single use and the expiry again, and writes the audit entry. Afterwards the person goes to the landing page,
 * which reads the new role from the database and sends them to their own dashboard.
 */
export default function JoinAccept({ token, kind }: { token: string; kind: "office" | "platform" }) {
  const t = useT();
  const [busy, setBusy] = useState(false);
  const [done, setDone] = useState(false);
  const [failed, setFailed] = useState(false);

  async function accept() {
    setBusy(true); setFailed(false);
    try {
      await api(kind === "platform" ? "/invitations/platform/accept" : "/invitations/accept", { body: { token } });
      setDone(true);
    } catch { setFailed(true); } finally { setBusy(false); }
  }

  if (done) {
    return (
      <div role="status" className="space-y-3 rounded-xl border border-civic/30 bg-civic/5 p-4">
        <p className="font-semibold">{t.rjAcceptedTitle}</p>
        <p className="text-muted">{t.rjAcceptedBody}</p>
        {/* A plain link: /auth/landing is a route handler that reads the new role. */}
        <a href="/auth/landing" className="inline-flex min-h-11 w-full items-center justify-center rounded-xl bg-civic px-5 font-semibold text-white hover:bg-civic-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.rjGoHome}</a>
      </div>
    );
  }
  return (
    <div className="space-y-3">
      <p className="text-sm text-muted">{t.rjAcceptHint}</p>
      {failed && <p role="alert" className="rounded-xl border border-danger/40 bg-danger/5 p-3 text-sm">{t.rjAcceptFail}</p>}
      <Button full loading={busy} onClick={() => void accept()}>{busy ? t.rjAccepting : t.rjAccept}</Button>
    </div>
  );
}
