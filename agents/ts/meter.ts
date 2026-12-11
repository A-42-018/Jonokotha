// Counts what each model call used, whichever framework made it, by watching the HTTP traffic. Refuses further calls
// once the estimated cost reaches the cap. Prices are the published per-million-token rates; a gateway may charge differently.

export const PRICES: Record<string, { input: number; output: number }> = {
  "claude-haiku-5-5": { input: 0.1, output: 0.5 },
  "claude-sonnet-5-5": { input: 2, output: 10 },
};

export interface Usage { calls: number; input: number; output: number; usd: number }

export function startMeter(model: string, capUsd: number) {
  const price = PRICES[model];
  if (!price) throw new Error(`No price known for ${model}; add it to PRICES before spending.`);
  const total: Usage = { calls: 0, input: 0, output: 0, usd: 0 };
  const real = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const url = typeof input === "string" ? input : input instanceof URL ? input.href : input.url;
    if (!/\/messages(\?|$)/.test(url)) return real(input, init);
    if (total.usd >= capUsd) throw new Error(`Spending cap of $${capUsd} reached.`);
    const res = await real(input, init);
    const body = await res.clone().text();
    total.calls += 1;
    // Plain JSON carries one usage object; a stream carries it in events. The largest figure of each kind is the call's total.
    const largest = (key: string) => Math.max(0, ...[...body.matchAll(new RegExp(`"${key}"\\s*:\\s*(\\d+)`, "g"))].map((m) => Number(m[1])));
    const inTok = largest("input_tokens") + largest("cache_creation_input_tokens") + largest("cache_read_input_tokens");
    const outTok = largest("output_tokens");
    total.input += inTok;
    total.output += outTok;
    total.usd += (inTok * price.input + outTok * price.output) / 1_000_000;
    return res;
  };
  return { total, snapshot: (): Usage => ({ ...total }), stop: () => { globalThis.fetch = real; } };
}
