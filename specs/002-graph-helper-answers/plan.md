# Implementation Plan: The helper says which office deals with a problem

**Branch**: `plan-build` | **Date**: 2026-12-11 | **Spec**: [spec.md](spec.md)

**Input**: Feature specification from `/specs/002-graph-helper-answers/spec.md`

## Summary

The graph already exists (`scripts/lib/graph.mjs`: word → category → office). Before the helper asks the model, walk the graph with the (redacted) question. If an office is found, add one more entry to the numbered entries the model must answer from. The entry says which words led there, when the directory was checked and that it covers Dhaka only.

## Technical Context

**Language/Version**: TypeScript 5, Next.js 16

**Primary Dependencies**: none new

**Storage**: none new. The graph is built in memory from `src/lib/category-terms.json` and the checked agency list in `src/lib/demo-data.ts`

**Testing**: Vitest unit tests; one paid measurement run (`vitest.graph-helper.config.mts`)

**Performance Goals**: no network call and no database query added

**Constraints**: no web address or phone number in the entry; the system prompt is not changed

## Constitution Check

| Principle | How the plan keeps it |
|---|---|
| I. People decide, AI assists | The helper only informs. Report routing is not touched |
| II. The database decides | No new data access |
| III. Privacy first | The graph sees the question after personal details are removed |
| IV. Say only what is true | The entry carries the check date and the Dhaka limit; the measurement is published as it comes out |
| V. Tested before done | Unit tests for the entry and for "nothing added" |

No violations.

## Design decisions

- **In-code agency list, not the database table.** It is the list whose coverage and check date are known, so the sentence about Dhaka stays true.
- **At most two offices.** More would make the answer a list.
- **Neo4j is not used at run time.** The graph has 58 nodes; walking it in memory needs no server. The same graph loads into Neo4j (`scripts/lib/graph-neo4j.mjs`).
- **When the model is called is unchanged** (FR-005).

## Project Structure

```text
src/lib/helper/offices.ts          new: graph walk -> one entry, or nothing
src/lib/ai/helper.ts               adds that entry
tests/unit/helper-offices.test.ts  new
tests/ai/graph-helper.run.ts       new: before/after on the 24 questions
docs/aibc/graph-rag.md             what was measured
```
