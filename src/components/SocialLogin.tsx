"use client";
import { useEffect, useState } from "react";
import { supabaseBrowser } from "@/lib/supabase/client";
import { fill } from "@/components/ui/cx";
import { useT } from "@/components/ui/useT";

type Provider = "google" | "facebook";

/**
 * "Continue with Google / Facebook". Supabase Auth runs the OAuth round trip; /auth/callback turns the returned code into a session and goes on to `next`.
 * The providers are switched on in the Supabase project (Authentication > Providers), not here. The public auth settings say which are on,
 * so a provider that is off shows a plain note instead of sending the person to an error page.
 */
export default function SocialLogin({ next = "/report" }: { next?: string }) {
  const t = useT();
  const [on, setOn] = useState<Partial<Record<Provider, boolean>> | null>(null);
  const [off, setOff] = useState<Provider | null>(null);
  const [busy, setBusy] = useState<Provider | null>(null);

  useEffect(() => {
    const url = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const key = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY;
    if (!url || !key) return;
    let live = true;
    fetch(`${url}/auth/v1/settings`, { headers: { apikey: key } })
      .then((r) => (r.ok ? r.json() : null))
      .then((s: { external?: Partial<Record<Provider, boolean>> } | null) => { if (live && s?.external) setOn(s.external); })
      .catch(() => { /* unknown: let the button try */ });
    return () => { live = false; };
  }, []);

  async function go(provider: Provider) {
    if (on && on[provider] === false) { setOff(provider); return; }
    setOff(null); setBusy(provider);
    const redirectTo = `${window.location.origin}/auth/callback?next=${encodeURIComponent(next)}`;
    const { error } = await supabaseBrowser().auth.signInWithOAuth({ provider, options: { redirectTo } });
    // On success the browser is already leaving for the provider; an error here means it never left.
    if (error) { setBusy(null); setOff(provider); }
  }

  const btn = "jk-lift inline-flex min-h-12 w-full items-center justify-center gap-2.5 rounded-xl border border-line bg-white px-3 font-semibold text-foreground hover:bg-slate-50 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic disabled:opacity-60";
  return (
    <div className="grid grid-cols-2 gap-3">
      {/* Short visible names; the accessible name is the full "Continue with …", which starts with the visible word. */}
      <button type="button" onClick={() => void go("google")} disabled={busy !== null} aria-busy={busy === "google" || undefined} aria-label={t.slGoogle} className={`${btn} jk-sl-google`}>
        <svg aria-hidden viewBox="0 0 48 48" className="size-5 shrink-0">
          <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
          <path fill="#FF3D00" d="m6.3 14.7 6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
          <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2A11.9 11.9 0 0 1 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
          <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3a12 12 0 0 1-4.1 5.6l6.2 5.2C36.9 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
        </svg>
        {t.slGoogleName}
      </button>
      <button type="button" onClick={() => void go("facebook")} disabled={busy !== null} aria-busy={busy === "facebook" || undefined} aria-label={t.slFacebook} className={`${btn} jk-sl-google`}>
        <svg aria-hidden viewBox="0 0 24 24" className="size-5 shrink-0 text-[#1877F2]" fill="currentColor">
          <path d="M24 12a12 12 0 1 0-13.9 11.9v-8.4H7.1V12h3V9.4c0-3 1.8-4.7 4.5-4.7 1.3 0 2.7.2 2.7.2v3h-1.5c-1.5 0-2 .9-2 1.9V12h3.4l-.5 3.5h-2.9v8.4A12 12 0 0 0 24 12z" />
        </svg>
        {t.slFacebookName}
      </button>
      {off && <p role="status" className="col-span-2 rounded-xl border border-amber/50 bg-amber/10 p-3 text-sm">{fill(t.slOff, { provider: off === "google" ? t.slGoogleName : t.slFacebookName })}</p>}
    </div>
  );
}
