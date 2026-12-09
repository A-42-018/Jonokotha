"use client";
import QueryProvider from "@/components/QueryProvider";
import Tabs from "@/components/ui/Tabs";
import { useT } from "@/components/ui/useT";
import BodiesTable from "./BodiesTable";
import CategoryMap from "./CategoryMap";
import OfficeHolderQueue from "./OfficeHolderQueue";

/** /admin/gov: bodies, office holders and the category map in three tabs. */
export default function GovAdmin() {
  const t = useT();
  return (
    <QueryProvider>
      <Tabs label={t.gvaTitle} tabs={[
        { id: "bodies", label: t.gvaTabBodies, panel: <BodiesTable /> },
        { id: "holders", label: t.gvaTabHolders, panel: <OfficeHolderQueue /> },
        { id: "map", label: t.gvaTabMap, panel: <CategoryMap /> },
      ]} />
    </QueryProvider>
  );
}
