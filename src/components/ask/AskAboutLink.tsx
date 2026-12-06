"use client";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { useT } from "@/components/ui/useT";
import { aboutHref, type About } from "@/lib/question-about-api";

/** "Ask about this": opens the question form with the project or budget line already named. */
export default function AskAboutLink({ about, label }: { about: About; label?: string }) {
  const t = useT();
  return <Link href={aboutHref(about, label)} className={buttonClass({ variant: "secondary" })}>{t.qaButton}</Link>;
}
