/**
 * Build-time flags of the notices track (NT). Everything defaults to off. They are kept out of `flags.ts` so that the first-load
 * JavaScript of every page only carries the one `notices` flag (see `.claude/notices-track-plan.md`, section 1 rule 5). Import this file only
 * from the screens that use a flag.
 * Set NEXT_PUBLIC_FLAG_<NAME>=1, or NEXT_PUBLIC_FLAG_NOTICES_TRACK=1 to switch on all of them at once.
 * Each variable is written out in full: Next.js only replaces `process.env.NEXT_PUBLIC_X` when it appears literally.
 */
const all = process.env.NEXT_PUBLIC_FLAG_NOTICES_TRACK === "1";

export const FLAGS_NT = {
  govDirectory: all || process.env.NEXT_PUBLIC_FLAG_GOV_DIRECTORY === "1",
  publisher: all || process.env.NEXT_PUBLIC_FLAG_PUBLISHER === "1",
  mpWorks: all || process.env.NEXT_PUBLIC_FLAG_MP_WORKS === "1",
  /** The office screen for area events (NT-W1). The server flag area_events has to be on as well. */
  areaEvents: all || process.env.NEXT_PUBLIC_FLAG_AREA_EVENTS === "1",
  areaBoard: all || process.env.NEXT_PUBLIC_FLAG_AREA_BOARD === "1",
  videoRecorder: all || process.env.NEXT_PUBLIC_FLAG_VIDEO_RECORDER === "1",
  videoShrink: all || process.env.NEXT_PUBLIC_FLAG_VIDEO_SHRINK === "1",
  videoWebcodecs: all || process.env.NEXT_PUBLIC_FLAG_VIDEO_WEBCODECS === "1",
  govAdmin: all || process.env.NEXT_PUBLIC_FLAG_GOV_ADMIN === "1",
  homeNotices: all || process.env.NEXT_PUBLIC_FLAG_HOME_NOTICES === "1",
} as const;
