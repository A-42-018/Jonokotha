"use client";
import { useEffect, useState, type ComponentType } from "react";
import { useT } from "@/components/ui/useT";

type Props = { error: unknown; retry: () => void };

/** Only needed when something breaks, so the full screen (illustration, the plain-language failure lines) is a separate chunk fetched when this renders,
 * outside every page's first-load JavaScript (tests/e2e/perf.spec.ts). Until it arrives, or if it cannot (offline), a short message and the retry button show. */
export default function ErrorPage(props: Props) {
  const t = useT();
  const [View, setView] = useState<ComponentType<Props> | null>(null);
  useEffect(() => { console.error(props.error); }, [props.error]);
  useEffect(() => { void import("@/components/ui/RootErrorView").then((m) => setView(() => m.default), () => { /* keep the short message */ }); }, []);
  if (View) return <View {...props} />;
  return (
    <section role="alert" className="mx-auto flex max-w-md flex-col items-center gap-3 py-8 text-center">
      <h1 className="text-xl font-semibold">{t.stErrorTitle}</h1>
      <button type="button" onClick={() => props.retry()} className="inline-flex min-h-11 items-center justify-center rounded-lg bg-civic px-5 font-semibold text-white hover:bg-civic-dark focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-civic">{t.stRetry}</button>
    </section>
  );
}
