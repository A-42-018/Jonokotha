"use client";
import { useEffect, useRef } from "react";
import { fillNum } from "@/lib/format";
import { useToast } from "@/components/ui/Toast";
import { useLang } from "@/components/ui/useLang";
import { useT } from "@/components/ui/useT";

/** Invisible (the queue code loads with a plain `import()` after the page is up, so it stays out of the first-load JavaScript budget): when the phone comes back online (or the app opens with reports waiting), sends the saved reports. */
export default function QueueSync() {
  const t = useT();
  const lang = useLang();
  const toast = useToast();
  const latest = useRef({ t, lang, toast });
  useEffect(() => { latest.current = { t, lang, toast }; });

  useEffect(() => {
    async function run() {
      if (!navigator.onLine) return;
      const { flushNow, flushWaitingVideos, readQueue } = await import("./queue-store");
      // Videos kept on the phone (NT-V2) go quietly: the page that lists them (my reports) shows any that were refused.
      if (!readQueue().some((q) => q.state === "queued")) { await flushWaitingVideos(); return; }
      const { sent } = await flushNow();
      const { t: tt, lang: l, toast: show } = latest.current;
      for (const s of sent) show("success", fillNum(tt.qSentToast, { ref: s.ref }, l));
    }
    void run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, []);
  return null;
}
