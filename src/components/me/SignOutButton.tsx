"use client";
import { useRouter } from "next/navigation";
import { useState } from "react";

/** Sign out from the profile page's side menu. The Supabase client is loaded only when pressed. */
export default function SignOutButton({ label, busyLabel, className }: { label: string; busyLabel: string; className?: string }) {
  const router = useRouter();
  const [busy, setBusy] = useState(false);
  async function signOut() {
    setBusy(true);
    const { supabaseBrowser } = await import("@/lib/supabase/client");
    await supabaseBrowser().auth.signOut();
    router.push("/");
    router.refresh();
  }
  return (
    <button type="button" disabled={busy} aria-busy={busy || undefined} onClick={signOut} className={className}>
      {busy ? busyLabel : label}
    </button>
  );
}
