import { describe, expect, it } from "vitest";
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join, relative, sep } from "node:path";
import { HANDLERS } from "@/lib/jobs";

// The schedule file must match what the cron routes and jobs need. Vercel Hobby runs a cron at most once a day, so every entry here must be daily
// (a fixed minute and hour, nothing else); faster runs belong to the GitHub workflows, which are off unless SCHEDULES_ON is set.
const root = process.cwd();
const vercel = JSON.parse(readFileSync(join(root, "vercel.json"), "utf8")) as { crons: { path: string; schedule: string }[] };

function routes(dir: string, out: string[] = []): string[] {
  for (const e of readdirSync(dir, { withFileTypes: true })) {
    const p = join(dir, e.name);
    if (e.isDirectory()) routes(p, out); else if (e.name === "route.ts") out.push("/" + relative(join(root, "src/app"), dir).split(sep).join("/"));
  }
  return out;
}
const internal = routes(join(root, "src/app/api/internal"));
const otherTriggers = [".github/workflows", "workflows/n8n"].flatMap((d) => {
  const abs = join(root, d);
  return existsSync(abs) ? readdirSync(abs).map((f) => readFileSync(join(abs, f), "utf8")) : [];
}).join("\n");

describe("cron schedule", () => {
  it("finds the internal routes", () => { expect(internal.length).toBeGreaterThanOrEqual(8); });

  it("lists only routes that exist", () => {
    for (const c of vercel.crons) expect(internal, c.path).toContain(c.path);
  });

  it("is daily at most (Vercel Hobby limit)", () => {
    for (const c of vercel.crons) {
      const f = c.schedule.trim().split(/\s+/);
      expect(f.length, c.path).toBe(5);
      expect(f[0], c.path).toMatch(/^\d+$/); expect(f[1], c.path).toMatch(/^\d+$/);
      expect(f.slice(2), c.path).toEqual(["*", "*", "*"]);
    }
  });

  it("has no path twice", () => { expect(new Set(vercel.crons.map((c) => c.path)).size).toBe(vercel.crons.length); });

  it("gives every internal route a trigger: the schedule file, a workflow, or the n8n flow", () => {
    const scheduled = new Set(vercel.crons.map((c) => c.path));
    for (const r of internal) expect(scheduled.has(r) || otherTriggers.includes(r), `${r} has no trigger`).toBe(true);
  });

  it("schedules the daily routes the jobs depend on", () => {
    const scheduled = vercel.crons.map((c) => c.path);
    for (const r of ["/api/internal/maintenance", "/api/internal/jobs/run", "/api/internal/notifications/deliver", "/api/internal/audit/fingerprint"]) expect(scheduled).toContain(r);
  });

  it("runs the still-fixed reminder inside the poll_maintenance job, which the daily jobs/run cron enqueues", async () => {
    const calls: string[] = [];
    const sb = { rpc: async (n: string) => { calls.push(n); return { data: 0, error: null }; } };
    await HANDLERS.poll_maintenance(sb as never, {});
    expect(calls).toContain("send_fix_reminders");
  });
});
