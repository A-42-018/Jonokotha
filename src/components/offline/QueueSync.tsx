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
      const { sendWaiting } = await import("./send-waiting");
      await sendWaiting((ref) => {
        const { t: tt, lang: l, toast: show } = latest.current;
        show("success", fillNum(tt.qSentToast, { ref }, l));
      });
    }
    void run();
    window.addEventListener("online", run);
    return () => window.removeEventListener("online", run);
  }, []);
  return null;
}
