import { describe, expect, it } from "vitest";
import { actAs, createUser, scalar, tx } from "./fixtures";
import { withClient } from "./helpers";

/** NT-W2 (migration 0311). Needs a database with the migrations applied. */
describe("project import review", () => {
  it("is closed to citizens", async () => {
    await withClient((c) => tx(c, async () => {
      const citizen = await createUser(c);
      await actAs(c, citizen);
      await expect(scalar(c, "select admin_apply_project_import(gen_random_uuid(), '{}'::jsonb)")).rejects.toMatchObject({ code: "42501" });
    }));
  });
});
