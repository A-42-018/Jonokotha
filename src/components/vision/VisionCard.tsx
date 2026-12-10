import Link from "next/link";
import { vision } from "@/lib/strings/vision";

/** Home page entry to the 3D neighbourhood. A picture and a link only: no 3D code is loaded here. */
export default function VisionCard({ lang }: { lang: "bn" | "en" }) {
  const v = vision[lang];
  return (
    <section aria-labelledby="home-vision">
      <Link
        href="/vision"
        className="jk-card jk-raise group grid overflow-hidden focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic motion-reduce:transition-none motion-reduce:hover:translate-y-0 sm:grid-cols-[minmax(0,1.4fr)_minmax(0,1fr)]"
      >
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/illustrations/vision/poster.webp" alt="" width={960} height={576} loading="lazy" decoding="async" className="aspect-[5/3] size-full object-cover" />
        <span className="flex flex-col justify-center gap-2 p-5 lg:p-7">
          <h2 id="home-vision" className="text-[1.375rem] font-semibold leading-snug text-foreground lg:text-[1.75rem]">{v.vsTitle}</h2>
          <span className="text-[0.9375rem] leading-relaxed text-ink-2">{v.vsHomeBody}</span>
          <span className="inline-flex min-h-11 items-center gap-2 font-semibold text-civic">
            {v.vsHomeCta}<span aria-hidden className="transition-transform group-hover:translate-x-1 motion-reduce:transition-none">→</span>
          </span>
          {/* credit for the CC BY models in the picture; the full links are on the page itself */}
          <span lang="en" className="text-[0.6875rem] text-muted">3D: evolveduk, Indian theft auto, LordSamueliSolo (CC BY 4.0)</span>
        </span>
      </Link>
    </section>
  );
}
