"use client";
import { useEffect, useState, type ComponentType } from "react";

type Props = { signedIn: boolean };

// The feed brings TanStack Query with it; loading it after first paint keeps the home page's first-load JS inside the budget (tests/e2e/perf.spec.ts).
// A plain `import()` rather than `next/dynamic`: the loader runtime of the latter is about 1 KB gzip in every first load that uses it.
export default function FollowedFeedLazy({ signedIn }: Props) {
  const [Feed, setFeed] = useState<ComponentType<Props> | null>(null);
  useEffect(() => { void import("./FollowedFeed").then((m) => setFeed(() => m.default), () => { /* offline: the feed stays empty */ }); }, []);
  return Feed ? <Feed signedIn={signedIn} /> : <div className="h-24" aria-hidden />;
}
