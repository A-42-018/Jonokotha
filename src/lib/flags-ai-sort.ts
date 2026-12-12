/**
 * Page switch of the office's AI priority sort, read at build time like `flags-more.ts`. Off by default: the queue looks and behaves as before.
 * The server has its own switch (`ai_priority_sort` in feature_flags, added off by migration 0317). Written out in full so Next can inline it.
 */
export const AI_SORT = process.env.NEXT_PUBLIC_FLAG_AI_SORT === "1";
