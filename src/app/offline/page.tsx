import { AlertStrip, HelpIcon } from "@/components/help/HelpParts";
import { buttonClass } from "@/components/ui/Button";
import { cx } from "@/components/ui/cx";
import { dict, getLang } from "@/lib/i18n";
import { pageTitle } from "@/lib/page-title";

export const generateMetadata = pageTitle("stOfflineTitle");

/**
 * What the service worker shows when a page cannot be fetched (public/sw.js). It must work with no connection, so it uses only plain
 * links and the one illustration the worker stores. The address bar still holds the page that failed, so the empty link retries it.
 */
export default async function Offline() {
  const t = dict[await getLang()];
  return (
    <section className="jk-card mx-auto flex max-w-lg flex-col items-center gap-3 p-5 text-center sm:p-7">
      <div className="jk-sand rounded-2xl p-3">
        {/* eslint-disable-next-line @next/next/no-img-element */}
        <img src="/illustrations/state-offline.svg" alt="" width={1024} height={1024} className="w-32" />
      </div>
      <h1 className="jk-h1">{t.stOfflineTitle}</h1>
      <p className="text-muted">{t.stOfflineBody}</p>
      <p>{t.rdDraft}</p>
      <a href="" className={cx(buttonClass({ full: true, size: "lg" }), "jk-cta jk-cta-green mt-1 !rounded-full")}>
        <HelpIcon name="reset" />
        {t.rdRetry}
      </a>
      <div className="w-full text-start">
        <AlertStrip><a href="tel:999" className="inline-block underline">{t.rdEmergency}</a></AlertStrip>
      </div>
    </section>
  );
}
