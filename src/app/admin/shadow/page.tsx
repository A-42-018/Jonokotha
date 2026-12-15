import ShadowPanel from "@/components/admin/ShadowPanel";
import { adminPage } from "@/lib/admin-page";

// WP 4 shadow mode: a back-test of the triage suggestion on closed cases. Admins only; it never changes a case.
// Not yet in the admin side menu (see src/lib/admin-sections.ts): reach it at /admin/shadow.
export default function Page() {
  return adminPage("/admin/shadow", (t) => t.tgsTitle, (t) => t.tgsLead, () => <ShadowPanel />);
}
