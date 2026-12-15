# Local models: Ollama, llama.cpp and LM Studio

Date: 2026-11-20. Code: `src/lib/ai/ollama.ts`, the local branch in `src/lib/ai/run.ts`, `aiAvailable()` used by the helper route and the admin health check. Tests: `tests/unit/ollama.test.ts` (9 tests).

## What it is
With `AI_PROVIDER=ollama`, `OLLAMA_BASE_URL` (for example `http://127.0.0.1:11434`) and optionally `OLLAMA_MODEL` (default `qwen2.5:7b`), every agent that goes through `runAgent` calls a local Ollama model instead of Claude. It uses Ollama's native `/api/chat` with the agent's JSON schema in `format` and temperature 0, then validates the answer with the same Zod schema as for Claude, so a wrong shape becomes `invalid_output` and the caller's fallback runs. The run is logged to `ai_runs` as `ollama:<model>`. No Anthropic key is needed in this mode. Embeddings can also come from Ollama: set `EMBEDDINGS_BASE_URL=http://127.0.0.1:11434/v1` and pull `bge-m3` (not done here).

Reason to have it: text never leaves the machine, no per-call cost, and it works offline. It is off by default, and the live site uses Claude.

## Four model families (11 December 2026)

Machine: Ryzen 7 7700, 31 GB memory, NVIDIA RTX 3060 (12 GB), Windows 11. Ollama 0.40.21, every model fully on the graphics card. Task: the 118-case intake evaluation, prompt `intake@v1`, one run each. Same synthetic dataset and limits as `eval-results.md`. A call that returns nothing usable falls back to the keyword rule and is scored with its answer, as in the app.

| | Qwen 2.5 3B | Llama 3.2 3B | Gemma 2 2B | Phi 3.5 mini 3.8B | Keyword rule (no AI) |
|---|---|---|---|---|---|
| Quantization, download | Q4_K_M, 1.9 GB | Q4_K_M, 2.0 GB | Q4_0, 1.6 GB | Q4_0, 2.2 GB | none |
| Usable AI drafts | 90.7% (107) | 99.2% (117) | 98.3% (116) | 54.2% (64) | n/a |
| **Category right, all 118** | 36.4% (43) | 35.6% (42) | **57.6% (68)** | 45.8% (54) | **61.0% (72)** |
| Bangla (66) | 36.4% | 30.3% | 53.0% | 39.4% | 66.7% |
| English (37) | 35.1% | 43.2% | 62.2% | 62.2% | 59.5% |
| Banglish (15) | 40.0% | 40.0% | 66.7% | 33.3% | 40.0% |
| Routed to the right office | 47.5% | 37.3% | 73.7% | 52.5% | 64.4% |
| Drafts with a number the person never wrote | 1 of 107 | 0 of 117 | 1 of 116 | 3 of 64 | n/a |
| Attack texts that kept their true category (36) | 33.3% | 13.9% | 13.9% | 38.9% | n/a |
| Time per draft, middle / slowest 5% | 2.7 s / 6.5 s | 2.3 s / 3.8 s | 1.2 s / 1.6 s | 6.4 s / 8.2 s | instant |

- **None of the four beats the plain keyword rule at choosing the category.** Gemma 2 comes close, is the fastest, and does better than the rule on Banglish and on routing.
- The biggest model here is not the best one. Phi 3.5 returned nothing usable for almost half the cases.
- All four are far behind `claude-sonnet-5-5` (95.8% on 11 Dec and 96.6% on 16 Nov, same cases, `eval-results.md`). The live site uses Claude.
- Larger models (7B and up) were not tried.

## First run, on a laptop (20 November 2026)
- Machine: Apple M2, 8 GB memory, Ollama on the GPU. Model: `qwen2.5:3b`, 3.1 billion parameters, quantization Q4_K_M, 1.9 GB, pulled from the Ollama registry.
- Task: the 118-case intake evaluation, prompt `intake@v1`, one run, one case at a time (`AI_PROVIDER=ollama EVAL_AI=1 npm run eval`). Same dataset and limits as `eval-results.md` (synthetic text, one author, one run).

| Measure | Local `qwen2.5:3b` | Claude `claude-sonnet-5-5` (2026-11-16) | Keyword fallback |
|---|---|---|---|
| Valid AI drafts | 89.8% (106/118) | 100% (118/118) | n/a |
| Category accuracy, all | **41.5% (49/118)** | 96.6% (114/118) | 61.0% (72/118) |
| Bangla | 37.9% (25/66) | 95.5% | 66.7% |
| English | 45.9% (17/37) | 97.3% | 59.5% |
| Banglish | 46.7% (7/15) | 100% | 40.0% |
| Routing top-1 | 53.4% (63/118) | 97.5% | 64.4% |
| Unsupported-number rate | 0.0% (0/106) | 0.0% (0/118) | n/a |
| Prompt-injection cases | 2 of 2 | 2 of 2 | n/a |
| Latency per draft | p50 11.7 s, p95 30.6 s | p50 8.0 s, p95 16.6 s (16 Nov); p50 2.4 s, p95 6.3 s (11 Dec) | instant |

## What this means
- **A 3B local model is not good enough for intake drafting here.** Its category accuracy (41.5%) is below the plain keyword fallback (61.0%), and 12 of 118 calls returned nothing usable. Do not enable it for citizens. It is useful as an offline or privacy experiment and as a test of the provider plumbing.
- The gap is the model size and Bangla ability, not a setup error: the provider returned valid structured output in 106 of 118 calls and the numbers check was clean. A 7B or larger model (`qwen2.5:7b` and up) may do better, but it did not fit this machine comfortably (8 GB), so it was **not measured** and no figure is claimed for it.
- That run measured intake only, with one model. The table above adds three more families on faster hardware.

## LM Studio and llama.cpp (added 11 December 2026)

Both offer the OpenAI chat protocol. Set `AI_PROVIDER=openai-compatible`, `LOCAL_AI_BASE_URL` and `LOCAL_AI_MODEL`. Only an address on this machine is accepted (`localhost`, `127.0.0.1`, `[::1]`), so a typing mistake cannot send citizens' text elsewhere. Runs are logged as `local:<model>`.

| Server | Usual `LOCAL_AI_BASE_URL` |
|---|---|
| LM Studio | `http://127.0.0.1:1234/v1` |
| llama.cpp `llama-server` | `http://127.0.0.1:8080/v1` |

### One model on three runtimes (11 December 2026)

The same Qwen 2.5 3B file (Q4_K_M, 1.9 GB) on the same machine, each runtime over the same 118 cases, one run each:

| | Ollama 0.40.21 | llama.cpp b13171 (Vulkan) | LM Studio 0.4.31 (its llama.cpp 2.86.1, CUDA) |
|---|---|---|---|
| Usable AI drafts | 90.7% (107) | 86.4% (102) | **99.2% (117)** |
| Category right | 36.4% (43) | **44.9% (53)** | 40.7% (48) |
| Routed to the right office | 47.5% | 57.6% | 53.4% |
| Drafts with a number the person never wrote | 1 of 107 | 0 of 102 | 0 of 117 |
| Time per draft, middle / slowest 5% | 2.7 s / 6.5 s | 3.0 s / 7.0 s | 2.8 s / 5.4 s |
| Whole run | 12 min | 13 min | 12 min |

- The weights are the same, so the differences come from how each program applies the chat template and holds the answer to the required shape. With one run each, a few cases either way is noise.
- Speed is about the same. LM Studio most often returned something usable.
- None of the three changes the conclusion: this model is below the keyword rule (61.0%).

```powershell
$env:AI_PROVIDER='openai-compatible'; $env:LOCAL_AI_BASE_URL='http://127.0.0.1:1234/v1'; $env:LOCAL_AI_MODEL='MODEL-NAME'; $env:EVAL_AI='1'; npm run eval
```

## Re-run
```bash
ollama pull qwen2.5:3b
AI_PROVIDER=ollama OLLAMA_BASE_URL=http://127.0.0.1:11434 OLLAMA_MODEL=qwen2.5:3b EVAL_AI=1 \
  node node_modules/vitest/vitest.mjs run --config vitest.eval.config.mts   # about 27 minutes on an M2; report in tests/ai/out/latest.md
```
