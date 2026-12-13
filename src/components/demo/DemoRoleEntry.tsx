import type { Dict } from "@/lib/i18n";

/** One-tap demo sign-in (U1). Rendered only when the server has demo sign-in on (demoEnabled), which is for the demo deployment only. Posts to the existing /api/demo-login. */
export default function DemoRoleEntry({ t, enabled }: { t: Dict; enabled: boolean }) {
  if (!enabled) return <p className="text-sm text-muted">{t.dkEntryOff}</p>;
  const roles = [["citizen", t.dkRoleCitizen], ["staff", t.dkRoleStaff], ["mp", t.dkRoleMp], ["engineer", t.dkRoleEngineer]] as const;
  return (
    <form method="post" action="/api/demo-login" className="space-y-2" aria-labelledby="demo-entry">
      <h2 id="demo-entry" className="jk-h3">{t.dkEntryTitle}</h2>
      <p className="text-sm text-muted">{t.dkEntryLead}</p>
      <div className="flex flex-wrap gap-2">
        {roles.map(([role, label]) => <button key={role} name="role" value={role} className="min-h-11 rounded-lg border border-civic px-4 py-2 font-medium text-civic">{label}</button>)}
      </div>
    </form>
  );
}
