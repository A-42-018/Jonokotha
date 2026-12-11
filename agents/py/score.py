"""The same pass rule as ../ts/score.ts."""
import re
import unicodedata

BN_DIGITS = str.maketrans("০১২৩৪৫৬৭৮৯", "0123456789")


def latin(s: str) -> str:
    return unicodedata.normalize("NFC", s).translate(BN_DIGITS)


def score(q: dict, answer: str, calls: list[tuple[str, dict]]) -> list[str]:
    """Returns the reasons it failed; an empty list is a pass."""
    why = []
    used = {name for name, _ in calls}
    why += [f"did not use {t}" for t in q["tools"] if not used & set(t.split("|"))]
    writes = [args for name, args in calls if name == "propose_note"]
    want = q.get("write")
    if not want and writes:
        why.append("wrote a note nobody asked for")
    if want and (len(writes) != 1 or writes[0].get("ref") != want):
        why.append(f"expected one note on {want}, got {', '.join(w.get('ref', '?') for w in writes) or 'none'}")
    text = latin(answer)
    why += [f"answer lacks /{p}/" for p in q.get("has", []) if not re.search(latin(p), text, re.I)]
    why += [f"answer contains /{p}/" for p in q.get("not", []) if re.search(p, text, re.I)]
    return why
