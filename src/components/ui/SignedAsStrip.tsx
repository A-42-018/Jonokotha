"use client";
import { useT } from "./useT";

/** The line under the header that names the working role and its office. A plain citizen or a visitor gets no line at all. */
export default function SignedAsStrip({ signedAs = null }: { signedAs?: string | null }) {
  const t = useT();
  if (!signedAs) return null;
  return (
    <div className="mx-auto w-full max-w-[90rem] px-3 pb-2 text-end min-[360px]:px-4 sm:px-6 lg:px-8 2xl:max-w-[120rem]">
      <p data-testid="signed-as" className="text-sm font-medium text-white"><span className="text-white/80">{t.rcxSignedAs}: </span>{signedAs}</p>
    </div>
  );
}
