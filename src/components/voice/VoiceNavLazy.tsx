"use client";
import { useEffect, useRef, useState, type ComponentType } from "react";
import { OPEN_VOICE } from "@/components/ui/toolEvents";
import { whenIdle } from "@/components/ui/whenIdle";

/**
 * Voice navigation's button and its listeners load once the page is idle (a plain `import()`), so they are not part of every page's first-load JavaScript
 * (tests/e2e/perf.spec.ts). If the header tools button or Alt+Shift+V asks for it before it has arrived, it is loaded at once and the request is replayed
 * when the button is ready, so nothing is lost.
 */
export default function VoiceNavLazy({ signedIn }: { signedIn: boolean }) {
  const [Button, setButton] = useState<ComponentType<{ signedIn: boolean }> | null>(null);
  const asked = useRef<HTMLElement | null | undefined>(undefined);   // undefined: nobody asked yet; null: asked from the keyboard

  useEffect(() => {
    let off = false;
    const load = () => void import("./VoiceNavButton").then((m) => { if (!off) setButton(() => m.default); }, () => { /* offline: the same navigation is in the menus */ });
    const cancel = whenIdle(load);
    const onOpen = (e: Event) => { asked.current = (e as CustomEvent<HTMLElement | null>).detail ?? null; load(); };
    const onKey = (e: KeyboardEvent) => { if (e.altKey && e.shiftKey && !e.ctrlKey && !e.metaKey && e.code === "KeyV" && !e.repeat) { e.preventDefault(); asked.current = null; load(); } };
    window.addEventListener(OPEN_VOICE, onOpen);
    document.addEventListener("keydown", onKey);
    return () => { off = true; cancel(); window.removeEventListener(OPEN_VOICE, onOpen); document.removeEventListener("keydown", onKey); };
  }, []);

  // The button's own listeners exist once it has rendered (children's effects run first), so a request kept above is handed to it now.
  useEffect(() => {
    if (!Button || asked.current === undefined) return;
    const opener = asked.current;
    asked.current = undefined;
    window.dispatchEvent(new CustomEvent(OPEN_VOICE, { detail: opener }));
  }, [Button]);

  return Button ? <Button signedIn={signedIn} /> : null;
}
