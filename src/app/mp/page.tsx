import MpFinder from "@/components/mp/MpFinder";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("navFindMp");

export default function FindMp() {
  return <MpFinder />;
}
