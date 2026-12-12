import { describe, expect, it } from "vitest";
import { DELETE, GET, POST } from "@/app/api/v1/[...path]/route";

describe("unknown /api/v1 paths", () => {
  it("answer a JSON 404 in the shared error format", async () => {
    for (const h of [GET, POST, DELETE]) {
      const res = h(new Request("http://x.test/api/v1/no/such/thing"));
      expect(res.status).toBe(404);
      expect(res.headers.get("content-type")).toMatch(/json/);
      const j = await res.json();
      expect(j).toMatchObject({ code: "not_found" });
      expect(j.request_id).toBeTruthy();
    }
  });
});
