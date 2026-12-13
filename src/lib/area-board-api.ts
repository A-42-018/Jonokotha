import type { BoardItem, AreaBoardData } from "./area-board";
import { flagState } from "./capabilities";
import { DEMO_CONSTITUENCY } from "./demo-data";
import { demoAreaBoard } from "./demo/notices";
import { demoOn } from "./demo-mode-server";
import { unlabel } from "./unlabel";
import type { Read } from "./notices-api";
import { supabaseServer } from "./supabase/server";

const MISSING = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);

/** One constituency's board. `null` data: no such constituency. Demo mode answers from labelled samples. */
export async function readAreaBoard(key: string): Promise<Read<AreaBoardData | null>> {
  if (await demoOn()) {
    if (key !== DEMO_CONSTITUENCY.id) return { kind: "ok", data: null };
    return { kind: "ok", data: { name_bn: DEMO_CONSTITUENCY.nameBn, name_en: DEMO_CONSTITUENCY.nameEn, unitsLoaded: false, items: demoAreaBoard() as BoardItem[] } };
  }
  try {
    const sb = await supabaseServer();
    if ((await flagState(sb, "gov_notices"))?.enabled === false) return { kind: "planned" };
    const area = await sb.from("constituencies").select("name_bn,name_en").eq("key", key).eq("is_active", true).maybeSingle();
    if (area.error) return MISSING.has(area.error.code ?? "") ? { kind: "planned" } : { kind: "error" };
    if (!area.data) return { kind: "ok", data: null };
    const [board, coverage] = await Promise.all([
      sb.rpc("public_area_board", { p_constituency: key, p_kinds: null, p_include_national: true, p_limit: 51, p_before: null, p_before_ref: null }),
      sb.from("public_area_coverage").select("units_loaded").eq("key", key).maybeSingle(),
    ]);
    if (board.error) return MISSING.has(board.error.code ?? "") ? { kind: "planned" } : { kind: "error" };
    const names = area.data as { name_bn: string; name_en: string };
    return {
      kind: "ok",
      data: { ...names, unitsLoaded: coverage.error ? null : ((coverage.data as { units_loaded: boolean } | null)?.units_loaded ?? null), items: unlabel((board.data ?? []) as BoardItem[]) },
    };
  } catch {
    return { kind: "error" };
  }
}
