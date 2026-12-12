import { fill } from "@/components/ui/cx";
import ZoomImage from "@/components/ui/ZoomImage";
import { DEMO_PHOTOS } from "@/lib/demoPhotos";
import type { Dict, Lang } from "@/lib/i18n";

/** The labelled stand-in photo of a sample case on the office case page (the public issue page shows the same one). Nothing for a real report. */
export default function SampleCasePhoto({ refId, t, lang }: { refId: string; t: Dict; lang: Lang }) {
  const photo = DEMO_PHOTOS[refId];
  if (!photo) return null;
  return (
    <figure className="space-y-1">
      <div className="relative aspect-[4/3] max-w-md overflow-hidden rounded-xl bg-[#eef4ee]">
        <ZoomImage src={photo.src} alt={photo.alt[lang]} width={640} height={480} loading="lazy" decoding="async" className="absolute inset-0 size-full object-cover" buttonClassName="absolute inset-0 block" />
        <span className="pointer-events-none absolute bottom-2 start-2 rounded-full bg-black/70 px-2 py-0.5 text-xs font-medium text-white">{t.arDemoPhoto}</span>
      </div>
      <figcaption className="text-xs text-muted">
        <a href={photo.source} target="_blank" rel="noopener noreferrer" className="underline">{fill(t.ipPhotoBy, { author: photo.author, licence: photo.licence })}<span className="sr-only"> ({t.shNewTab})</span></a>
      </figcaption>
    </figure>
  );
}
