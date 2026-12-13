"use client";
import { useRef, useState } from "react";
import { api, ApiError } from "@/lib/api-client";
import type { Dict } from "@/lib/i18n";

type State = "" | "reading" | "done" | "partly" | "none" | "fail";

/** P5-10: "I wrote it on paper". The photo is read into the text box, where the person checks it before anything else happens. */
export default function PaperScan({ t, onText, onSignIn, note = true }: { t: Dict; onText: (text: string) => void; onSignIn: () => void; /** false when the caller shows `ppNote` itself. */ note?: boolean }) {
  const [state, setState] = useState<State>("");
  const input = useRef<HTMLInputElement>(null);

  async function read(file: File) {
    setState("reading");
    try {
      const form = new FormData();
      form.set("file", file);
      // Through api(): in demo mode the answer is a labelled sample and the photo never leaves the device.
      const { data } = await api<{ available: boolean; text?: string; legible?: "all" | "partly" | "none" }>("/ai/read-paper", { form });
      if (!data?.available) { setState("fail"); return; }
      if (data.legible === "none" || !data.text) { setState("none"); return; }
      onText(data.text);
      setState(data.legible === "partly" ? "partly" : "done");
    } catch (e) {
      if (e instanceof ApiError && e.status === 401) { setState(""); onSignIn(); return; }
      setState("fail");
    }
  }

  const message = { "": "", reading: t.ppReading, done: t.ppDone, partly: `${t.ppDone} ${t.ppPartly}`, none: t.ppNone, fail: t.ppFail }[state];
  return (
    <div className="space-y-1">
      <button type="button" disabled={state === "reading"} onClick={() => input.current?.click()} className="inline-flex min-h-11 items-center gap-2 text-civic underline disabled:opacity-60">
        <span aria-hidden>📄</span>{t.ppButton}
      </button>
      <input ref={input} type="file" accept="image/jpeg,image/png,image/webp" className="sr-only" tabIndex={-1} aria-label={t.ppButton}
        onChange={(e) => { const f = e.target.files?.[0]; e.target.value = ""; if (f) void read(f); }} />
      {note && <p className="text-sm text-muted">{t.ppNote}</p>}
      <p role="status" className="text-sm font-medium">{message}</p>
    </div>
  );
}
