/**
 * Page switch of the voice navigation button, read at build time like `flags-more.ts`. Off by default: with it unset nothing renders.
 * The server has its own switch (`voice_nav` in feature_flags, added off by migration 0318); a missing row counts as off.
 * Written out in full so Next can inline it.
 */
export const VOICE_NAV = process.env.NEXT_PUBLIC_FLAG_VOICE_NAV === "1";
