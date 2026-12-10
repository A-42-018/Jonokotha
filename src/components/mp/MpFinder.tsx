"use client";
import Link from "next/link";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { useT } from "@/components/ui/useT";
import QueryProvider from "../QueryProvider";
import AreaPicker from "./AreaPicker";

export default function MpFinder() {
  return <QueryProvider><FinderInner /></QueryProvider>;
}

/** "আপনার এমপি কে?" Works without an account. The picker shows every possible constituency when unsure and the citizen confirms. */
function FinderInner() {
  const t = useT();
  return (
    <AreaPicker mode="find" intro={
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <h1 className="jk-h1">{t.mpFindTitle}</h1>
          <p className="text-muted">{t.mpFindLead}</p>
        </div>
        <Link href="/mp/method" className={cx(buttonClass({ variant: "ghost" }), "jk-sand !rounded-full")}>{t.mrHowLink}</Link>
      </div>
    } />
  );
}
