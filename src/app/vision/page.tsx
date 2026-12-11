import type { Metadata } from "next";
import Link from "next/link";
import Neighbourhood from "@/components/vision/Neighbourhood";
import { CATEGORIES } from "@/lib/categories";
import { dict, getLang } from "@/lib/i18n";
import { vision } from "@/lib/strings/vision";

export async function generateMetadata(): Promise<Metadata> {
  const v = vision[await getLang()];
  return { title: v.vsTitle, description: v.vsLead };
}

/** Licences of the three outside models require this wherever the scene is shown (docs/vision/CREDITS.md). */
const CREDITS = [
  ["Coconut Palm", "evolveduk", "https://sketchfab.com/3d-models/coconut-palm-26e787f2ff2e4c0fb004c3b0210805a3"],
  ["Rickshaw", "Indian theft auto", "https://sketchfab.com/3d-models/rickshaw-cf0ed3955bea45119ccacde916a6d54a"],
  ["Modern LED Solar Street Light FREE Low Poly", "LordSamueliSolo / Lady Lion Studios", "https://sketchfab.com/3d-models/modern-led-solar-street-light-free-low-poly-1a7b3b671f1149268af9aab207e3fbee"],
] as const;

/** "The neighbourhood we want": an imagined clean neighbourhood in 3D; each marker leads to a report of that type. */
export default async function Vision() {
  const lang = await getLang();
  const t = dict[lang];
  const v = vision[lang];
  // the model has a marker for every problem type except "other"
  const types = CATEGORIES.filter((c) => c !== "other");

  return (
    <div className="space-y-5">
      <div className="space-y-1">
        <h1 className="jk-h1">{v.vsTitle}</h1>
        <p className="text-muted">{v.vsLead}</p>
        <p className="text-sm text-muted">{v.vsSample}</p>
      </div>

      {/* wider than the text column on a large screen */}
      <div className="lg:relative lg:left-1/2 lg:w-[min(calc(100vw-4rem),72rem)] lg:-translate-x-1/2">
        <Neighbourhood
          names={types.map((c) => [c, t.cats[c]])}
          labels={{
            scene: v.vsSceneAria, hint: v.vsHint, load: v.vsLoad, loading: v.vsLoading, failed: v.vsFailed, retry: v.vsRetry,
            play: v.vsPlay, pause: v.vsPause, all: v.vsViewAll, top: v.vsViewTop, street: v.vsViewStreet, controls: v.vsControlsAria,
            report: v.vsReport, close: v.vsClose, posterAlt: v.vsPosterAlt,
          }}
        />
      </div>

      {/* the same links without 3D, for keyboards, screen readers and phones that cannot draw it */}
      <section aria-labelledby="vision-types" className="space-y-2">
        <h2 id="vision-types" className="text-lg font-semibold text-foreground">{v.vsListTitle}</h2>
        <ul className="flex flex-wrap gap-2">
          {CATEGORIES.map((c) => (
            <li key={c}>
              <Link href={`/report?category=${c}`} className="jk-card inline-flex min-h-11 items-center px-4 text-[0.9375rem] font-medium text-foreground focus-visible:outline-3 focus-visible:outline-offset-2 focus-visible:outline-civic">
                {t.cats[c]}
              </Link>
            </li>
          ))}
        </ul>
      </section>

      <footer className="text-xs text-muted">
        <p>{v.vsCredits}:</p>
        <ul lang="en">
          {CREDITS.map(([name, author, href]) => (
            <li key={name}>
              <a href={href} target="_blank" rel="noopener noreferrer" className="underline">{name}</a> – {author}
            </li>
          ))}
        </ul>
        <a href="https://creativecommons.org/licenses/by/4.0/" target="_blank" rel="noopener noreferrer" className="underline" lang="en">CC BY 4.0</a>
      </footer>
    </div>
  );
}
