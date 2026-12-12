"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import Button from "@/components/ui/Button";
import Input from "@/components/ui/Input";
import { useT } from "@/components/ui/useT";
import { inviteTokenFrom } from "@/lib/landing";

/** "I have an invitation": paste the link or the code from the email; the invitation page (/join/…) then reads it. Nothing is sent from here. */
export default function InviteEntry() {
  const t = useT();
  const router = useRouter();
  const [text, setText] = useState("");
  const [err, setErr] = useState("");
  return (
    <details className="jk-sand rounded-2xl px-4 py-3">
      <summary className="inline-flex min-h-11 cursor-pointer items-center font-semibold text-civic">{t.rlHaveInvite}</summary>
      <form noValidate className="mt-3 space-y-3" onSubmit={(e) => {
        e.preventDefault();
        const token = inviteTokenFrom(text);
        if (!token) { setErr(t.rlInviteBad); return; }
        router.push(`/join/${token}`);
      }}>
        <Input label={t.rlInviteLabel} hint={t.rlInviteHint} dir="ltr" autoComplete="off" value={text} onChange={(e) => { setText(e.target.value); setErr(""); }} error={err} />
        <Button type="submit" full disabled={!text.trim()}>{t.rlInviteOpen}</Button>
      </form>
    </details>
  );
}
