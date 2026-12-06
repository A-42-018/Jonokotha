/**
 * Calm river-village scene (no people) used as a decorative band above the footer. The sky is transparent in the picture, so a soft cream-to-sage
 * gradient (`.jk-scene` in globals.css, themed for dark and high contrast) shows through it. Lazy, below the fold, with its size reserved, so it
 * never delays the first paint or shifts the page. Decoration only: empty alt, hidden from assistive tech and print.
 */
export default function SceneBand({ className = "" }: { className?: string }) {
  const base = "/illustrations/scene/river-village";
  return (
    <div aria-hidden="true" data-testid="scene-band" className={`jk-scene pointer-events-none mt-12 select-none overflow-hidden print:hidden ${className}`}>
      <picture>
        <source type="image/avif" srcSet={`${base}-480.avif 480w, ${base}-960.avif 960w, ${base}-1344.avif 1344w`} sizes="100vw" />
        <source type="image/webp" srcSet={`${base}-480.webp 480w, ${base}-960.webp 960w, ${base}-1344.webp 1344w`} sizes="100vw" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${base}-960.webp`} alt="" width={1344} height={768} loading="lazy" decoding="async" className="mx-auto block h-auto w-full max-w-3xl" />
      </picture>
    </div>
  );
}
