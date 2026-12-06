"use client";
import { useT } from "@/components/ui/useT";

/**
 * Says "baseline only" next to the duplicate list when the server matched by shared words because no embeddings key is set (WP 17d).
 * Shows nothing for the model search. Mount it beside the duplicate list with the `mode` the duplicates route returns.
 */
export default function DuplicateModeNote({ mode }: { mode?: "embeddings" | "baseline" }) {
  const t = useT();
  if (mode !== "baseline") return null;
  return <p role="note" className="text-sm text-muted">{t.dupBaseline}</p>;
}
