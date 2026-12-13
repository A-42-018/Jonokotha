import { flagState } from "./capabilities";
import { demoOn } from "./demo-mode-server";
import { demoMpWorks } from "./demo/mp-works";
import type { MpWorks, Step } from "./mp-works-view";
import type { Read } from "./notices-api";
import { supabaseServer } from "./supabase/server";

const MISSING = new Set(["42P01", "42883", "PGRST202", "PGRST205"]);
export interface MpWorksPage { name_bn: string; name_en: string; works: MpWorks; steps: Step[] }

/** One MP's works for the server page. `null` data: no such verified MP. Demo mode answers from example records. */
export async function readMpWorks(id: string): Promise<Read<MpWorksPage | null>> {
  if (!/^[A-Za-z0-9-]{1,64}$/.test(id)) return { kind: "ok", data: null };
  if (await demoOn()) return { kind: "ok", data: { name_bn: "কল্পনগরের সংসদ সদস্য", name_en: "Member for Kolponagar", ...demoMpWorks("sample") } };
  try {
    const sb = await supabaseServer();
    if ((await flagState(sb, "mp_works"))?.enabled === false) return { kind: "planned" };
    if (!/^[0-9a-f-]{36}$/i.test(id)) return { kind: "ok", data: null };
    const res = await sb.rpc("public_mp_works", { p_rep: id });
    if (res.error) return MISSING.has(res.error.code ?? "") ? { kind: "planned" } : { kind: "error" };
    if (!res.data) return { kind: "ok", data: null };
    const works = res.data as MpWorks;
    const refs = [...works.ongoing, ...works.upcoming, ...works.recently_completed].map((w) => w.ref);
    const [rep, steps] = await Promise.all([
      sb.from("representatives").select("full_name,full_name_bn").eq("id", id).maybeSingle(),
      refs.length ? sb.from("public_project_milestones").select("project_ref,id,title,due_date,status,note").in("project_ref", refs).order("due_date", { ascending: true }).limit(500) : null,
    ]);
    const r = rep.data as { full_name: string; full_name_bn: string | null } | null;
    return { kind: "ok", data: { name_bn: r?.full_name_bn || r?.full_name || "", name_en: r?.full_name || "", works, steps: (steps?.data ?? []) as Step[] } };
  } catch {
    return { kind: "error" };
  }
}
