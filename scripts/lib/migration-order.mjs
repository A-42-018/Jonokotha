// Pure helpers for scripts/migration-order-check.mjs (kept free of Docker and file access so tests/unit/migration-order.test.ts can run them).
// Two tracks write migrations: the notices track owns 0300 to 0349 and the master plan owns 0140 and above (tier 5 uses 0160 to 0299). Whichever
// track reaches an environment second meets lower numbers than the last one applied, so the final schema must not depend on the order.

const num = (name) => Number(/^(\d+)_/.exec(name)?.[1] ?? NaN);

/** Order A: plain number order (what a fresh database gets). */
export function orderA(names) {
  return [...names].sort((a, b) => num(a) - num(b) || a.localeCompare(b));
}

/** Order B: 0001-0132, then the notices-track range 0300-0349, then everything else in number order (the "notices track reached production first" case). */
export function orderB(names, base = 132, ntFrom = 300, ntTo = 349) {
  const a = orderA(names);
  const first = a.filter((n) => num(n) <= base);
  const nt = a.filter((n) => num(n) >= ntFrom && num(n) <= ntTo);
  const rest = a.filter((n) => !first.includes(n) && !nt.includes(n));
  return [...first, ...nt, ...rest];
}

export const hasNoticesTrackMigrations = (names, ntFrom = 300, ntTo = 349) => names.some((n) => num(n) >= ntFrom && num(n) <= ntTo);

/** The same file list, renamed to a strictly increasing 4-digit sequence in the given order, so the Supabase CLI applies them in exactly that order. */
export function renumber(order) {
  return order.map((name, i) => ({ from: name, to: `${String(i + 1).padStart(4, "0")}_${name.replace(/^\d+_/, "")}` }));
}

/** Makes two schema dumps comparable: drops comments, session settings, psql meta lines (pg_dump 17 writes a random \restrict token), blank lines and trailing spaces. */
export function normaliseDump(text) {
  return text
    .split(/\r?\n/)
    .map((l) => l.replace(/\s+$/, ""))
    .filter((l) => l !== "" && !l.startsWith("--") && !l.startsWith("\\") && !/^SET\s/i.test(l) && !/^SELECT pg_catalog\.set_config/i.test(l))
    .join("\n");
}

/** First differing line (1-based) of two normalised texts, with a little context; null when equal. */
export function firstDifference(a, b) {
  if (a === b) return null;
  const x = a.split("\n");
  const y = b.split("\n");
  for (let i = 0; i < Math.max(x.length, y.length); i++) {
    if (x[i] !== y[i]) return { line: i + 1, a: x.slice(Math.max(0, i - 2), i + 3), b: y.slice(Math.max(0, i - 2), i + 3) };
  }
  return null;
}
