/**
 * Panorama above the footer (owner's artwork): a pink palace and an old mosque, an arched bridge over a river with lotus flowers, and a village
 * with palms. The sky is transparent, so a soft cream-to-sage gradient (`.jk-scene` in globals.css, themed for dark and high contrast) shows through,
 * and the river meets the footer's top line. Phones crop it to the middle (the bridge) at a readable height. From 1024px it is 15vw tall, about three
 * quarters of its natural height: only the empty sky at the top is cut, so the band no longer fills half a wide screen. Lazy, below the fold, with its size
 * reserved, so it never delays the first paint or shifts the page. Decoration only: empty alt, hidden from assistive tech and print.
 */
export default function SceneBand({ className = "" }: { className?: string }) {
  const base = "/illustrations/footer/footer-panorama";
  const set = (ext: string) => `${base}-720.${ext} 720w, ${base}-1440.${ext} 1440w, ${base}-2160.${ext} 2160w, ${base}-2986.${ext} 2986w`;
  return (
    <div aria-hidden="true" data-testid="scene-band" className={`jk-scene pointer-events-none mt-12 select-none overflow-hidden pt-8 print:hidden lg:pt-4 ${className}`}>
      <picture>
        <source type="image/avif" srcSet={set("avif")} sizes="100vw" />
        <source type="image/webp" srcSet={set("webp")} sizes="100vw" />
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src={`${base}-1440.webp`} alt="" width={2986} height={600} loading="lazy" decoding="async" className="block h-32 w-full object-cover object-[50%_100%] sm:h-auto lg:h-[15vw]" />
      </picture>
    </div>
  );
}
