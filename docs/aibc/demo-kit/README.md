# Demo kit (WP 12, first pass)

Everything a presenter needs for the three-minute pitch and the live demo. Written from the repository only: nothing here claims a user, a partner, a pilot office, a price or a result that the repository does not hold.

| File | What it is |
|---|---|
| `one-pager.md` | One-page summary |
| `architecture.md` | Architecture diagram (Mermaid) with a plain reading |
| `qa.md` | Q&A sheet: why AI, hallucination, privacy, Bangla quality, adoption, who pays, real versus planned |
| `pitch-script.md` | Three-minute pitch, timed, every claim tied to a page or file |
| `recording-checklist.md` | Checklist for recording the backup video (the video itself is not made) |

On screen: `/demo` carries the guided three-minute tour (six numbered steps, each labelled), a one-tap demo sign-in (only where the server turns it on), and a scripted replay of one case. Code: `src/lib/demo/tour.ts`, `src/components/demo/`, strings in `src/lib/strings/demoKit.ts`, tests in `tests/unit/demo-kit.test.ts`.

## What is real, sample, demo and planned

| Item | Status | Note |
|---|---|---|
| The report, case page, office and docs screens | live (the real build) | The simulated cases behind demo mode are code, see next row |
| Demo mode cases `JKD-...` (`src/lib/demo/`) | demo | Made in code; nothing read from or written to the database; the yellow banner shows on every page |
| Replay on `/demo` | demo | A script. Not a recording of a real event or a real person |
| Demo sign-in buttons | demo, test site only | Appear only when `DEMO_LOGIN=true` and a password are set on the server (`src/lib/demo.ts`). Must be off, and the demo accounts removed, at real launch (`docs/runbooks/demo-data.md`) |
| AI evaluation numbers | measured, synthetic | 118 invented cases from one author, one run. Say so whenever a number is quoted (`docs/aibc/eval-results.md`) |
| Pilot with a real office, real citizens, cost per case | planned, not done | `docs/aibc/pilot/pilot-plan.md` says no office is signed up |
| SMS and WhatsApp reporting | planned, not connected | Labelled that way on the home page |
| Public meetings, appeals admin panel, search synonyms, sending of nudges, staff priority-setting screen, evidence file upload | planned, not live | Cut line (PM, WP 14): everything built stays; these are not built or not switched on. Screens say "not switched on yet". Never present them as working |
| Reviews: counsel, native Bangla, security test, screen reader | not done | `docs/aibc/signoffs.md` rows are empty |
| Recorded backup video | not made | Checklist only |
