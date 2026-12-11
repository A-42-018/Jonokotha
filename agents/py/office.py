"""The same invented office as the TypeScript version (../office.json, ../ts/office.ts). No real database."""
import json
import re
from pathlib import Path

DATA = json.loads((Path(__file__).parent.parent / "office.json").read_text(encoding="utf-8"))
REF = re.compile(r"^[A-Za-z0-9-]{3,40}$")


class Office:
    """One conversation's view of the office. Every call is recorded, so scoring never relies on what a framework reports."""

    def __init__(self):
        self.calls: list[tuple[str, dict]] = []

    def _record(self, name: str, **args):
        self.calls.append((name, {k: v for k, v in args.items() if v is not None}))

    def search_cases(self, query: str | None = None, status: str | None = None, category: str | None = None, limit: int = 10) -> str:
        """status: new, acknowledged, forwarded, in_progress or resolved. category: roads, drainage, water, electricity, waste, flooding, health, education, safety, environment, facilities or other."""
        self._record("search_cases", query=query, status=status, category=category)
        q = (query or "").lower()
        found = [c for c in DATA["cases"]
                 if (not status or c["status"] == status) and (not category or c["category"] == category)
                 and (not q or q in f'{c["title"]} {c["description"]} {c["area"]}'.lower())]
        return json.dumps(found[: max(1, min(limit, 20))], ensure_ascii=False)

    def agency_directory(self, category: str | None = None) -> str:
        self._record("agency_directory", category=category)
        return json.dumps([a for a in DATA["agencies"] if not category or category in a["categories"]], ensure_ascii=False)

    def case_timeline(self, ref: str) -> str:
        self._record("case_timeline", ref=ref)
        case = next((c for c in DATA["cases"] if c["ref"] == ref), None)
        return json.dumps(case and {"ref": ref, "status": case["status"], "events": DATA["timelines"][ref]}, ensure_ascii=False)

    def area_statistics(self, constituency: str, days: int = 30) -> str:
        self._record("area_statistics", constituency=constituency)
        stats = DATA["statistics"]
        return json.dumps(stats if constituency == stats["constituency"] else {"error": "You cannot view that constituency."})

    def propose_note(self, ref: str, note: str) -> str:
        if not REF.match(ref) or not 3 <= len(note.strip()) <= 1000:
            return json.dumps({"error": "Invalid arguments"})
        self._record("propose_note", ref=ref, note=note)
        known = any(c["ref"] == ref for c in DATA["cases"])
        return json.dumps({"suggestion_id": "s-1", "status": "pending_human_review"} if known else None)
