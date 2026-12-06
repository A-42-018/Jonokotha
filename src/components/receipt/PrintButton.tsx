"use client";
import Button from "@/components/ui/Button";
import { useT } from "@/components/ui/useT";

/** Prints the page with the device's own Bangla font. Everything marked `jk-no-print` stays off the paper. */
export default function PrintButton({ label }: { label?: string }) {
  const t = useT();
  return <Button className="jk-no-print" onClick={() => window.print()}>{label ?? t.prPrint}</Button>;
}
