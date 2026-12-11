import os
from pathlib import Path

# Published price of claude-haiku-5-5 per million tokens; a gateway may charge differently.
PRICE_IN, PRICE_OUT = 0.10, 0.50


def load_env(path: Path = Path(__file__).parent.parent.parent / ".env") -> None:
    """Only the two model settings are read from the project's .env; nothing else enters this process."""
    for line in path.read_text(encoding="utf-8").splitlines():
        key, eq, value = line.partition("=")
        if eq and key.strip() in {"ANTHROPIC_API_KEY", "AI_BASE_URL"}:
            os.environ.setdefault(key.strip(), value.strip().strip('"').strip("'"))
