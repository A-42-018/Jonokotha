import { z } from "zod";
import { ApiError, auditAdminRead, fromDbError, parse, rpc, type Ctx, type Result } from "./api";
import { flagState } from "./capabilities";

/**
 * Setting up engineer offices (platform administrator only): which agencies carry out work, who has an account in them and
 * which invitations are waiting. Inviting, cancelling and suspending reuse the existing office routes; the database decides.
 */
const requireAdmin = (c: Ctx) => { if (c.actor?.role !== "admin") throw new ApiError("forbidden", "Administrators only."); };

interface Area { key: string; name_bn: string; name_en: string }
interface Member { id: string; user_id: string; agency_id: string | null; status: string; created_at: string; constituencies: Area | null }
interface Invite { id: string; email: string; agency_id: string | null; expires_at: string; constituencies: Area | null }

export async function listEngineerOffices(c: Ctx): Promise<Result> {
  requireAdmin(c);
  await auditAdminRead(c, "engineer_offices", null);   // names and invited e-mail addresses are personal data
  const [agencies, members, invites, areas] = await Promise.all([
    c.sb.from("agencies").select("id,key,name_bn,name_en,categories,source,url,checked_at,executes_work").order("name_en").limit(500),
    c.sb.from("office_members").select("id,user_id,agency_id,status,created_at,constituencies(key,name_bn,name_en)").eq("office_role", "agency_liaison").in("status", ["active", "suspended"]).order("created_at").limit(1000),
    c.sb.from("office_invitations").select("id,email,agency_id,expires_at,constituencies(key,name_bn,name_en)").eq("office_role", "agency_liaison").eq("status", "pending").gt("expires_at", new Date().toISOString()).order("created_at").limit(500),
    c.sb.from("constituencies").select("key,name_bn,name_en").eq("is_active", true).order("name_en").limit(500),
  ]);
  const failed = agencies.error ?? members.error ?? invites.error ?? areas.error;
  if (failed) throw fromDbError(failed);
  const people = (members.data ?? []) as unknown as Member[];
  const names = new Map<string, string>();
  if (people.length) {
    const p = await c.sb.from("profiles").select("id,display_name").in("id", people.map((m) => m.user_id));
    if (p.error) throw fromDbError(p.error);
    for (const r of (p.data ?? []) as { id: string; display_name: string | null }[]) if (r.display_name?.trim()) names.set(r.id, r.display_name.trim());
  }
  const waiting = (invites.data ?? []) as unknown as Invite[];
  return {
    data: {
      enabled: (await flagState(c.sb, "work_orders"))?.enabled === true,
      areas: areas.data ?? [],
      agencies: ((agencies.data ?? []) as unknown as { id: string; key: string | null }[]).filter((a) => a.key).map((a) => ({
        ...a,
        accounts: people.filter((m) => m.agency_id === a.id).map((m) => ({ id: m.id, name: names.get(m.user_id) ?? null, status: m.status, since: m.created_at, area: m.constituencies })),
        invitations: waiting.filter((i) => i.agency_id === a.id).map((i) => ({ id: i.id, email: i.email, expires_at: i.expires_at, area: i.constituencies })),
      })),
    },
  };
}

export async function setEngineerOffice(c: Ctx): Promise<Result> {
  requireAdmin(c);
  const b = parse(z.strictObject({ key: z.string().max(60).regex(/^[a-z0-9-]+$/, "invalid"), executes_work: z.boolean() }), c.body);
  return { data: await rpc(c.sb, "admin_set_agency_executes", { p_key: b.key, p_on: b.executes_work }) };
}
