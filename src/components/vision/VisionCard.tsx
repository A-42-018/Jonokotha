import Link from "next/link";
import VisionClip from "./VisionClipLazy";
import { CLIP_PINS } from "./clip-pins";
import { dict } from "@/lib/i18n";
import { vision } from "@/lib/strings/vision";

/** Home page entry to the 3D neighbourhood. A short recorded clip and a link: no 3D code is loaded here. */
export default function VisionCard({ lang }: { lang: "bn" | "en" }) {
  const v = vision[lang];
  return (
    <section aria-labelledby="home-vision">
      {/* The link below is stretched over the whole card; the pause button sits above it. */}
      <div className="jk-card jk-raise group relative grid overflow-hidden motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]">
        <VisionClip names={CLIP_PINS.map((p) => dict[lang].cats[p.category])} play={v.vsPlay} pause={v.vsPause} />
        <div className="flex flex-col justify-center gap-2 p-5 lg:p-7">
          <h2 id="home-vision" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{v.vsTitle}</h2>
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">{v.vsHomeBody}</p>
          <p className="text-[0.9375rem] leading-relaxed text-ink-2">{v.vsHomeHint}</p>
          <Link href="/vision" className="inline-flex min-h-11 items-center gap-2 font-semibold text-civic after:absolute after:inset-0 after:rounded-[inherit] focus-visible:outline-none focus-visible:after:outline-3 focus-visible:after:-outline-offset-3 focus-visible:after:outline-civic">
            {v.vsHomeCta}<span aria-hidden className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none">→</span>
          </Link>
          {/* credit for the CC BY models in the clip; the full links are on the page itself */}
          <p lang="en" className="text-[0.6875rem] text-muted">3D: evolveduk, Indian theft auto, LordSamueliSolo (CC BY 4.0)</p>
        </div>
      </div>
    </section>
  );
}
