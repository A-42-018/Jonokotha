import { notFound } from "next/navigation";
import EventsOffice from "@/components/office/ws/EventsOffice";
import { FLAGS_NT } from "@/lib/flags-nt";
import { officePage } from "@/lib/office-page";

export default async function Page() {
  if (!FLAGS_NT.areaEvents) notFound();
  return officePage("/office/events", (t) => t.aeoTitle, (t) => t.aeoLead, (c) => <EventsOffice constituency={c} />);
}
