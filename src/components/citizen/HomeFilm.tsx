"use client";
import { useState } from "react";

/** The film about the whole site, on YouTube. Change only this id when a new film replaces it (and the poster pictures home-film-*). */
export const HOME_FILM_ID = "L5Jsuhe4GhY";

const ART = "/illustrations/home/home-film";
const set = (ext: "avif" | "webp") => [640, 1280].map((w) => `${ART}-${w}.${ext} ${w}w`).join(", ");
const SIZES = "(min-width: 64rem) 50rem, 100vw";

/**
 * Our own poster with a play button. Nothing is asked from YouTube until the person presses play: the page stays light on slow phones and
 * YouTube learns nothing about people who only visit the page. hl=en: with hl=bn YouTube lays its automatic captions over the film's own
 * Bangla subtitles. Without JavaScript the button is a plain link to the film.
 */
export default function HomeFilm({ label, title }: { label: string; title: string }) {
  const [on, setOn] = useState(false);
  if (on) {
    return (
      <iframe
        ref={(f) => f?.focus()}
        src={`https://www.youtube-nocookie.com/embed/${HOME_FILM_ID}?autoplay=1&rel=0&playsinline=1&hl=en`}
        title={title}
        allow="autoplay; encrypted-media; fullscreen; picture-in-picture"
        referrerPolicy="strict-origin-when-cross-origin"
        allowFullScreen
        className="block aspect-video w-full border-0 bg-black"
      />
    );
  }
  return (
    <a
      href={`https://www.youtube.com/watch?v=${HOME_FILM_ID}`}
      onClick={(e) => { if (e.metaKey || e.ctrlKey || e.shiftKey) return; e.preventDefault(); setOn(true); }}
      aria-label={label}
      className="group relative block aspect-video w-full overflow-hidden bg-[#0b3d2e] focus-visible:outline-4 focus-visible:-outline-offset-4 focus-visible:outline-[#f2a33a]"
    >
      <picture className="contents">
        <source type="image/avif" srcSet={set("avif")} sizes={SIZES} />
        <img src={`${ART}-1280.webp`} srcSet={set("webp")} sizes={SIZES} alt="" width={1280} height={720} loading="lazy" decoding="async" className="size-full object-cover" />
      </picture>
      <span aria-hidden className="absolute inset-0 flex items-center justify-center">
        <span className="flex size-16 items-center justify-center rounded-full bg-[#c2410c] text-white shadow-[0_10px_30px_rgb(0_0_0/.45)] ring-4 ring-white transition-transform group-hover:scale-110 motion-reduce:transition-none motion-reduce:group-hover:scale-100 sm:size-20 lg:size-24">
          <svg viewBox="0 0 24 24" className="ms-1 size-8 sm:size-10 lg:size-12" fill="currentColor"><path d="M7 4.8v14.4a1 1 0 0 0 1.5.86l12-7.2a1 1 0 0 0 0-1.72l-12-7.2A1 1 0 0 0 7 4.8Z" /></svg>
        </span>
      </span>
    </a>
  );
}
