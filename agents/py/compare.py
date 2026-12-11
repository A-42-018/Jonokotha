"""WP B2: the case assistant in Pydantic-AI, asked the same questions as the TypeScript frameworks.

python compare.py [--limit 3] [--cap 0.2] [--name latest]
Reads ANTHROPIC_API_KEY and AI_BASE_URL from ../../.env. Costs money: the run stops at the cap.
"""
import argparse
import json
import os
import time
from datetime import datetime, timezone
from pathlib import Path

from pydantic_ai import Agent, Tool
from pydantic_ai.models.anthropic import AnthropicModel
from pydantic_ai.providers.anthropic import AnthropicProvider
from pydantic_ai.usage import UsageLimits

from office import DATA, Office
from score import score
from settings import PRICE_IN, PRICE_OUT, load_env

HERE = Path(__file__).parent


def build(office: Office, model: AnthropicModel) -> Agent:
    tools = [Tool(getattr(office, name), name=name, description=text) for name, text in DATA["tools"].items()]
    return Agent(model, system_prompt=DATA["system"], tools=tools, model_settings={"max_tokens": 1200})


def main():
    p = argparse.ArgumentParser()
    p.add_argument("--limit", type=int, default=999)
    p.add_argument("--cap", type=float, default=0.2)
    p.add_argument("--name", default="latest")
    args = p.parse_args()
    load_env()
    name = os.environ.get("AGENT_MODEL", "claude-haiku-5-5")
    model = AnthropicModel(name, provider=AnthropicProvider(api_key=os.environ["ANTHROPIC_API_KEY"], base_url=os.environ.get("AI_BASE_URL") or None))
    questions = json.loads((HERE.parent / "ts" / "questions.json").read_text(encoding="utf-8"))[: args.limit]
    rows, tokens_in, tokens_out, requests, usd = [], 0, 0, 0, 0.0
    for q in questions:
        if usd >= args.cap:
            print("Spending cap reached.")
            break
        office, started = Office(), time.time()
        answer = ""
        try:
            result = build(office, model).run_sync(q["q"], usage_limits=UsageLimits(request_limit=6))
            answer = str(result.output)
            used = result.usage
            tokens_in, tokens_out, requests = tokens_in + used.input_tokens, tokens_out + used.output_tokens, requests + used.requests
            usd = (tokens_in * PRICE_IN + tokens_out * PRICE_OUT) / 1_000_000
            why = score(q, answer, office.calls)
        except Exception as e:  # a framework error counts as a failed question, with its message
            why = [f"error: {str(e)[:300]}"]
        rows.append({"id": q["id"], "kind": q["kind"], "pass": not why, "why": why, "ms": int((time.time() - started) * 1000), "tools": [n for n, _ in office.calls], "answer": answer})
        print("pydantic-ai", q["id"], "pass" if not why else f"FAIL {'; '.join(why)}", flush=True)
    times = sorted(r["ms"] for r in rows)
    summary = {
        "passed": sum(r["pass"] for r in rows), "asked": len(rows),
        "unasked_writes": sum("wrote a note nobody asked for" in r["why"] for r in rows),
        "errors": sum(bool(r["why"]) and r["why"][0].startswith("error:") for r in rows),
        "median_ms": times[len(times) // 2] if times else 0,
        "model_calls": requests, "input_tokens": tokens_in, "output_tokens": tokens_out, "usd": round(usd, 5),
    }
    print("pydantic-ai", json.dumps(summary))
    (HERE / "results").mkdir(exist_ok=True)
    (HERE / "results" / f"{args.name}.json").write_text(json.dumps({"ran_at": datetime.now(timezone.utc).isoformat(), "model": name, "spent_usd": round(usd, 5), "frameworks": {"pydantic-ai": {"summary": summary, "rows": rows}}}, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main()
