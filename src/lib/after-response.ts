import { after } from "next/server";

/**
 * Runs slow follow-up work (an AI summary, an embedding, a delivery) after the answer has been sent, so the person is not kept waiting for it.
 * Never throws and never changes the answer. Outside a request (unit tests, scripts) there is no "after the answer", so the work is done
 * first and the returned promise resolves when it has finished; inside a request the returned promise is already resolved.
 */
export function afterResponse(task: () => Promise<unknown>): Promise<void> {
  const safe = async () => { try { await task(); } catch { /* a follow-up failing must never reach the person */ } };
  try { after(safe); return Promise.resolve(); } catch { return safe(); }
}
