import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { belowFloor, EVAL_FLOORS } from "@/lib/eval-floors";

describe("eval floors", () => {
  it("flags only numeric metrics under their floor", () => {
    expect(belowFloor({ dev_category_pct: 80, dev_routing_pct: 95 })).toEqual(["dev_category_pct"]);
    expect(belowFloor({ dev_category_pct: 90, dev_routing_pct: null })).toEqual([]);
    expect(belowFloor({ heldout_abuse_kept_pct: 1 })).toEqual([]); // no floor until measured over several runs
  });
  it("the workflow script reads the same floors as the code", () => {
    const src = readFileSync("src/lib/eval-floors.ts", "utf8");
    const found = Object.fromEntries([...src.matchAll(/(\w+_pct):\s*(\d+(?:\.\d+)?)/g)].map((m) => [m[1], Number(m[2])]));
    expect(found).toEqual(EVAL_FLOORS);
  });
});
