import ThemesOffice from "@/components/themes/ThemesOffice";
import { officePage } from "@/lib/office-page";

export default function Page() {
  return officePage("/office/themes", (t) => t.vtOfTitle, (t) => t.vtOfLead, (c) => <ThemesOffice constituency={c} />);
}
