import { z } from "zod";
import { runAgent } from "./ai/run";
import { PAPER_READ_V1 } from "./ai/prompts";
import { localProvider } from "./ai/ollama";
import { prepareImage, scanForMalware } from "./media";
import { redactPii, type PiiKind } from "./pii";
import type { AiContext } from "./intake";

/**
 * P5-10: reads a photo of a written complaint into text the person can check and edit. Nothing is stored: not the photo, not the text
 * in the AI log. Phone and ID numbers are removed from the result. There is no OCR fallback: without the model the person types it.
 */
const Out = z.object({ text: z.string().max(3000), legible: z.enum(["all", "partly", "none"]) });
export type PaperRead = { available: true; text: string; legible: "all" | "partly" | "none"; pii_warnings: PiiKind[] } | { available: false; reason: string };

export async function readPaper(file: Uint8Array, ctx: AiContext = {}): Promise<PaperRead> {
  const img = await prepareImage(file);          // re-encoded: no location or camera data goes out
  await scanForMalware(img.bytes);
  if (localProvider()) return { available: false, reason: "no_image_model" };
  const out = await runAgent({
    agent: "transcription", prompt: PAPER_READ_V1, schema: Out, input: "Read the page in the photo.", images: [{ mediaType: "image/jpeg", data: img.bytes.toString("base64") }],
    storeOutput: false, maxTokens: 2000, timeoutMs: 45_000, ...ctx,
    tool: { name: "submit_page_text", description: "Return the text of the page." },
  });
  if (!out.ok) return { available: false, reason: out.reason };
  const { text, found } = redactPii(out.data.text.trim());
  return { available: true, text, legible: text ? out.data.legible : "none", pii_warnings: found };
}
