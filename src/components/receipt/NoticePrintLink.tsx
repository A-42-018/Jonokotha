import { buttonClass } from "@/components/ui/Button";
import { dict, getLang } from "@/lib/i18n";

/** For WP 3: `<NoticePrintLink kind="idea" reportRef={idea.ref} />` on an idea or consultation page links to its print-ready noticeboard page. */
export default async function NoticePrintLink({ kind, reportRef }: { kind: "idea" | "consultation"; reportRef: string }) {
  const t = dict[await getLang()];
  return <a className={buttonClass({ variant: "secondary" })} href={`/print/${kind}/${encodeURIComponent(reportRef)}`}>{t.prPrint}</a>;
}
