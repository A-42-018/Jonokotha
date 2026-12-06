import CoverageGap from "@/components/office/CoverageGap";
import QueueFlags from "@/components/office/QueueFlags";
import QueueMap from "@/components/office/QueueMap";
import { officePage } from "@/lib/office-page";

export default function Page() {
  return officePage("/office/map", (t) => t.ooTitle, (t) => t.ooLead, (constituency, can) => (
    <div className="space-y-6">
      <QueueMap canAssign={can.assign} />
      <QueueFlags constituency={constituency} />
      <CoverageGap constituency={constituency} />
    </div>
  ));
}
