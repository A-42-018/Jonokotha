import type { SupabaseClient } from "@supabase/supabase-js";
import { flagState } from "./capabilities";
import { flagOrDemo } from "./demo-mode-server";

/** Do pages show the engineer office screens? On when the `work_orders` flag is on, and in the simulated demo. */
export async function workOrdersOn(sb: SupabaseClient): Promise<boolean> {
  const flag = await flagState(sb, "work_orders").catch(() => null);
  return flagOrDemo(flag?.enabled === true);
}
