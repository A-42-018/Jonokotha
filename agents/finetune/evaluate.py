"""WP A2: category accuracy on the test set for models served by Ollama on this machine.

python evaluate.py qwen2.5:1.5b jonokotha-intake
Prints one line per model. The keyword fallback's figure comes from `npm run eval` (docs/aibc/eval-latest.md).
"""
import json
import sys
import urllib.request
from pathlib import Path

from train import CATEGORIES, SYSTEM

ROOT = Path(__file__).parent.parent.parent


def ask(model: str, text: str, url: str = "http://127.0.0.1:11434/api/chat") -> str:
    body = {"model": model, "stream": False, "options": {"temperature": 0},
            "format": {"type": "object", "properties": {"category": {"type": "string", "enum": CATEGORIES}}, "required": ["category"]},
            "messages": [{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}]}
    req = urllib.request.Request(url, data=json.dumps(body).encode(), headers={"content-type": "application/json"})
    with urllib.request.urlopen(req, timeout=300) as res:
        return json.loads(json.load(res)["message"]["content"])["category"]


def main(models: list[str]):
    cases = json.loads((ROOT / "tests" / "ai" / "dataset.v0.json").read_text(encoding="utf-8"))["cases"]
    for model in models:
        right, by_lang = 0, {}
        for c in cases:
            try:
                ok = ask(model, c["text"]) == c["category"]
            except (OSError, ValueError, KeyError) as e:
                if isinstance(e, OSError) and "refused" in str(e).lower():
                    raise SystemExit("Ollama is not running on 127.0.0.1:11434.")
                ok = False
            right += ok
            by_lang.setdefault(c["lang"], []).append(ok)
        langs = ", ".join(f"{k} {sum(v)}/{len(v)}" for k, v in sorted(by_lang.items()))
        print(f"{model}: {right}/{len(cases)} ({100 * right / len(cases):.1f}%); {langs}")


if __name__ == "__main__":
    if len(sys.argv) < 2:
        raise SystemExit(__doc__)
    main(sys.argv[1:])
