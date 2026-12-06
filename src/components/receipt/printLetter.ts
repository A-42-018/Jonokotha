import { toLetterHtml, type LetterInput } from "@/lib/csv";

/** Opens the print-ready letter in a new window and starts printing. The QR generator loads only when a QR is asked for. */
export async function printLetter(l: LetterInput): Promise<boolean> {
  const qr = l.qrUrl ? (await import("@/lib/receipt/qr")).qrSvg(l.qrUrl) : undefined;
  const w = window.open("", "_blank");
  if (!w) return false;
  w.document.open(); w.document.write(toLetterHtml(l, qr)); w.document.close();
  w.focus(); w.print();
  return true;
}
