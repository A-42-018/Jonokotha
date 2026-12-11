# Fine-tuning a small open model for intake

**Status, 11 December 2026: trained once and measured. The result is poor, and the model is not worth using.** The app does not use it.

## What it was meant to do

Teach a small open model one narrow job: choose the category of a report written in Bangla, English or Banglish. A model that small can run on an office computer, with no report leaving it (`local-llm.md`).

It would not replace the drafting model: the app's intake also writes a title and a description. This is the classification step only.

## Data

| | |
|---|---|
| Training | `agents/data/intake-train.jsonl`: 310 invented reports (143 Bangla, 96 English, 71 Banglish), about 26 per category, built by `agents/data/make_train.py` |
| Validation | A tenth of the above, held back by the script |
| Test | `tests/ai/dataset.v0.json` (118 cases), never used in training. The builder drops any training text that shares more than half its words with a test text |

The training text comes from one author's templates. It is far less varied than real reports, so expect the model to do better on the validation split than in real use.

## What happened

On an NVIDIA RTX 3060 (12 GB), Windows 11. Base model: Qwen 2.5 1.5B Instruct (Apache-2.0 licence). QLoRA: the base held in 4 bits, a LoRA adapter of rank 16, 279 training and 31 held-back examples, 4 passes, 72 steps, **two and a half minutes**. The loss on the held-back examples fell after every pass: 1.20, 0.82, 0.74, 0.69.

## Results

Both models were scored the same way: given the report, which of the twelve possible answers does the model find most likely.

| Category right | Qwen 1.5B untouched | Fine-tuned | Keyword rule (no AI) |
|---|---|---|---|
| **118 test cases** | 54.2% (64) | **56.8% (67)** | **61.0% (72)** |
| Bangla (66) | 47.0% (31) | 45.5% (30) | 66.7% |
| English (37) | 67.6% (25) | 75.7% (28) | 59.5% |
| Banglish (15) | 53.3% (8) | 60.0% (9) | 40.0% |
| 31 held-back examples, written like the training data | 25.8% (8) | 48.4% (15) | not measured |

- **Three more cases out of 118 is within chance.** Bangla, which matters most, did not improve.
- It did learn something: on examples written like its training data it nearly doubled. It did not carry that over to the test cases, and even on its own kind of example it is right less than half the time.
- The likely reason is the data: a few hundred sentences from one author's templates, unlike the test sentences.
- To try again would need thousands of varied reports labelled by people, especially in Bangla.

## Repeat it

Needs an NVIDIA GPU (8 GB is enough), about 10 GB of disk and a copy of the base model. Run from `agents/finetune`.

Check the data (no downloads):

```powershell
python train.py --dry-run
```

Install, train and score:

```powershell
python -m pip install -r requirements.txt
```

```powershell
$env:USE_HUB_KERNELS='NO'; python train.py --model C:\models\Qwen2.5-1.5B-Instruct
```

```powershell
$env:USE_HUB_KERNELS='NO'; python evaluate.py C:\models\Qwen2.5-1.5B-Instruct out\merged
```

`USE_HUB_KERNELS=NO` stops the training library from fetching extra GPU code from the internet.

**Not done:** the trained model was never run in Ollama. Ollama 0.40.21 refused to import it (`unsupported MLX architecture`), and converting it with llama.cpp's `convert_hf_to_gguf.py` was not worth doing for a model this weak. `Modelfile` is there for when it is.
