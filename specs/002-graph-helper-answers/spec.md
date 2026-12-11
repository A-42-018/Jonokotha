# Feature Specification: The helper says which office deals with a problem

**Feature Branch**: `002-graph-helper-answers`

**Created**: 2026-12-11

**Status**: Draft

**Input**: User description: "Connect the knowledge graph to the app's helper so an answer really uses it, with tests and a measured before/after."

## User Scenarios & Testing *(mandatory)*

### User Story 1 - Ask who deals with a problem (Priority: P1)

A signed-in person asks the helper "Who fixes a broken road in front of my house?" The helper names the office that the project's directory lists for that kind of problem, says that the directory covers Dhaka, and points to the report page.

**Why this priority**: Today the helper names the responsible office for none of the 24 test questions, so a person cannot get this answer at all.

**Independent Test**: Ask the 24 "who deals with this?" questions and count the answers that name the office the directory gives, before and after.

**Acceptance Scenarios**:

1. **Given** a question that contains a word the directory knows, **When** the person asks it, **Then** the answer is built with the matching office as one of its sources.
2. **Given** the same question, **When** the answer names an office, **Then** it also says the directory covers Dhaka and that offices elsewhere may differ.

---

### User Story 2 - Other questions are not changed (Priority: P2)

A person asks how to change the language. No office is mentioned and nothing about the answer changes.

**Why this priority**: An office name on an unrelated question would be wrong and confusing.

**Independent Test**: For a question with no known word, what is sent to the model is the same as before the change.

**Acceptance Scenarios**:

1. **Given** a question with no word the directory knows, **When** it is asked, **Then** no office information is added.

---

### Edge Cases

- A word from two kinds of problem: at most two offices are offered, the one with more matching words first.
- A person outside Dhaka: the answer must not present a Dhaka office as theirs.
- The model is unavailable or switched off: the scripted answer is shown, as today.
- A question that contains a phone number: it is removed before anything else happens.

## Requirements *(mandatory)*

### Functional Requirements

- **FR-001**: The helper MUST find offices for a question by following the links word → kind of problem → office.
- **FR-002**: The helper MUST add what it found, with the words that led there, to the material the answer is written from.
- **FR-003**: That material MUST say the directory was checked for Dhaka only, and when.
- **FR-004**: The helper MUST add nothing when no word matches.
- **FR-005**: The feature MUST NOT change when the answering step is used. (Checked before planning: 23 of the 24 test questions already reach it today.)
- **FR-006**: No web address, phone number or personal detail may be added to the material.
- **FR-007**: The existing switch and sign-in requirement for the answering step MUST stay as they are.

### Key Entities

- **Word**: a word people use for a problem, in Bangla or English.
- **Kind of problem**: one of the twelve categories.
- **Office**: a public body in the directory, with its source and the date it was checked.

## Success Criteria *(mandatory)*

### Measurable Outcomes

- **SC-001**: On the 24 test questions, more answers name the right office than before.
- **SC-002**: No answer on those questions contains a phone number or a web address.
- **SC-003**: For a question with no matching word, the material is identical to before.
- **SC-004**: The result is written down as measured, including the questions it still gets wrong.

## Assumptions

- The word list is not extended for this feature, so the test questions are not used to tune it.
- Routing of real reports to offices is not changed.
- The 24 questions were written by one person and are few; a difference of a few answers can be chance.
