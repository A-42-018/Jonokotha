# Fine-tuning a small open model for intake

**Status, 11 December 2026: the kit is written and the data step runs. No model has been trained, so there are no results.** Training needs several gigabytes of downloads (the model's weights and the GPU build of PyTorch), which were not permitted on the machine this was written on. Nothing below should be quoted as measured.

## What it would do

Teach a small open model one narrow job: choose the category of a report written in Bangla, English or Banglish. A model that small can run on an office computer, with no report leaving it (`local-llm.md`).

It would not replace the drafting model: the app's intake also writes a title and a description. This is the classification step only.

## Data

| | |
|---|---|
| Training | `agents/data/intake-train.jsonl`: 310 invented reports (143 Bangla, 96 English, 71 Banglish), about 26 per category, built by `agents/data/make_train.py` |
| Validation | A tenth of the above, held back by the script |
| Test | `tests/ai/dataset.v0.json` (118 cases), never used in training. The builder drops any training text that shares more than half its words with a test text |

The training text comes from one author's templates. It is far less varied than real reports, so expect the model to do better on the validation split than in real use.

## Steps

Needs an NVIDIA GPU (8 GB is enough for 1.5B in 4-bit), about 10 GB of disk, [Ollama](https://ollama.com) and a copy of [llama.cpp](https://github.com/ggml-org/llama.cpp) for the conversion. Run from `agents/finetune`.

Check the data (no downloads):

```powershell
python train.py --dry-run
```

Install and train:

```powershell
python -m pip install -r requirements.txt
```

```powershell
python train.py --model Qwen/Qwen2.5-1.5B-Instruct
```

Convert the merged model to GGUF and shrink it (paths are to your llama.cpp copy):

```powershell
python llama.cpp/convert_hf_to_gguf.py out/merged --outfile out/jonokotha-intake-f16.gguf --outtype f16
```

```powershell
llama.cpp/llama-quantize out/jonokotha-intake-f16.gguf out/jonokotha-intake-q4_k_m.gguf Q4_K_M
```

```powershell
ollama create jonokotha-intake -f Modelfile
```

Measure it beside the untouched model:

```powershell
ollama pull qwen2.5:1.5b
```

```powershell
python evaluate.py qwen2.5:1.5b jonokotha-intake
```

## How to judge the result

| Compare with | Category accuracy on the 118 cases |
|---|---|
| Keyword fallback (no AI), measured 16 November 2026 | 61.0% (72/118) |
| Qwen 2.5 1.5B untouched | not measured |
| Fine-tuned | not measured |

Worth using only if the fine-tuned model clearly beats **both**, in Bangla and Banglish as well as English. A few cases either way is noise at this size. Report the numbers whichever way they come out.

Check the licence of the base model before shipping a model made from it.
