"""WP A2: category accuracy on the test set, for model folders on disk or models served by Ollama on this machine.

python evaluate.py path/to/base-model out/merged     weights loaded with transformers (needs an NVIDIA GPU)
python evaluate.py qwen2.5:1.5b                      a model in Ollama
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


def from_folder(folder: str):
    """The same question to weights on disk. The answer is whichever of the twelve possible JSON replies the model finds most likely."""
    import torch
    from transformers import AutoModelForCausalLM, AutoTokenizer

    tok = AutoTokenizer.from_pretrained(folder)
    model = AutoModelForCausalLM.from_pretrained(folder, dtype=torch.float16, device_map="cuda").eval()
    replies = [tok(json.dumps({"category": c}) + "<|im_end|>", add_special_tokens=False).input_ids for c in CATEGORIES]

    def answer(text: str) -> str:
        prompt = tok.apply_chat_template([{"role": "system", "content": SYSTEM}, {"role": "user", "content": text}], tokenize=False, add_generation_prompt=True)
        start = tok(prompt, add_special_tokens=False).input_ids
        rows = [start + r for r in replies]
        width = max(map(len, rows))
        ids = torch.tensor([r + [tok.eos_token_id] * (width - len(r)) for r in rows], device=model.device)
        mask = torch.tensor([[1] * len(r) + [0] * (width - len(r)) for r in rows], device=model.device)
        with torch.no_grad():
            logp = model(input_ids=ids, attention_mask=mask).logits.float().log_softmax(-1)
        scores = [logp[i, len(start) - 1:len(r) - 1].gather(-1, ids[i, len(start):len(r)].unsqueeze(-1)).sum().item() for i, r in enumerate(rows)]
        return CATEGORIES[scores.index(max(scores))]

    return answer


def main(models: list[str]):
    cases = json.loads((ROOT / "tests" / "ai" / "dataset.v0.json").read_text(encoding="utf-8"))["cases"]
    for model in models:
        answer = from_folder(model) if Path(model).is_dir() else lambda text: ask(model, text)
        right, by_lang = 0, {}
        for c in cases:
            try:
                ok = answer(c["text"]) == c["category"]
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
