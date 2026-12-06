import type { Dict } from "@/lib/i18n";

/** WP 7 U8: one honest line next to AI output. The AI suggests; a person decides. */
export default function AiSuggestionNote({ t, className = "" }: { t: Dict; className?: string }) {
  return <p className={`text-sm text-muted ${className}`}><span aria-hidden>✨ </span>{t.tuAiNote}</p>;
}
