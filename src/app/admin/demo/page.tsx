import { DemoDataPanel } from "@/components/admin/console/AdminRest";
import { adminPage } from "@/lib/admin-page";
import { isProductionEnv } from "@/lib/admin-config";

// On a production server no control is drawn at all: the page says so in text.
export default function Page() {
  const prod = isProductionEnv();
  return adminPage("/admin/demo", (t) => t.acDemoTitle, (t) => t.acDemoLead, (t) => prod
    ? <p className="rounded-xl border border-amber/60 bg-amber/10 p-3">{t.ddProd}</p>
    : <DemoDataPanel />);
}
