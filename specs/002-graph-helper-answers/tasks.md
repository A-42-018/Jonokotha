# Tasks: The helper says which office deals with a problem

**Input**: [spec.md](spec.md), [plan.md](plan.md)

## Phase 1: User Story 1 - Ask who deals with a problem (P1)

**Goal**: the answer is written with the matching office as a source.

**Independent Test**: the 24 "who deals with this?" questions, before and after.

- [x] T001 [US1] Unit test: a question with a known word gives one entry naming the office, the word, the check date and the Dhaka limit, in `tests/unit/helper-offices.test.ts`
- [x] T002 [US1] Build the graph walk and the entry in `src/lib/helper/offices.ts`
- [x] T003 [US1] Add the entry to what the model is given in `src/lib/ai/helper.ts`
- [x] T004 [US1] Measure before and after with a real model in `tests/ai/graph-helper.run.ts`

## Phase 2: User Story 2 - Other questions are not changed (P2)

**Goal**: nothing is added when no word matches.

**Independent Test**: what the model is given is the same as before.

- [x] T005 [US2] Unit test: no known word, no entry, in `tests/unit/helper-offices.test.ts`

## Phase 3: Polish

- [x] T006 Write the measured result in `docs/aibc/graph-rag.md`
- [x] T007 Run typecheck, lint, the tests, the offline evaluation and the build

## Order

T001 before T002 (the test fails first), then T003, T004. T005 with T001. T006 after T004.
