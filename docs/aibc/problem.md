# Problem statement

**Project:** Jonokotha (জনকথা) — AIBC 2026, Competition 1, CivicSphere AI.

## Problem
Citizens in Bangladesh have no simple, trackable way to tell their elected
representative about neighbourhood problems (roads, drains, water, power,
waste). Reports travel by phone calls, personal contacts and social media; they
get lost, duplicated, or reach the wrong agency, and the citizen never learns
what happened. MP offices have no structured view of what their area needs.

## Who it affects
- Citizens, especially those with low bandwidth, limited literacy or no
  English: they need to report in plain spoken Bangla from a phone.
- MP offices and staff: they need a triaged queue, not a flood of messages.
- Service agencies: they receive vague, misrouted complaints.

## Our approach
A Bangla-first, mobile-first installable web app (PWA). A citizen types or
speaks a problem; an AI Intake Agent drafts the title, category and area; the
citizen edits and submits. The office sees an AI summary, similar cases and a
cited agency suggestion. **Staff approve every outward action**; the citizen
sees a public status timeline with a reference ID.

## Scope of the preliminary slice
Sign-in, constituency selection, report (type/speak), reference ID, public
issue page, office queue with AI panel, staff approval, bn/en interface, and a
clearly labelled demo constituency with agencies linked to official sources.

## Local and global context
**In Bangladesh**, official channels already exist, but none of them is a
trackable line from a citizen to their own MP's office about a local problem:
the government Grievance Redress System (GRS) takes complaints about public
offices, and the 333 helpline gives government information and services
(masterplan §17.6 lists both as sources; `docs/aibc/pilot/data-sources.md`).
Jonokotha refers citizens to these channels rather than replacing them. Their
current addresses and numbers are **not yet verified in this repository**: two
people must check them before they are shown (`data-sources.md`, pilot entry
checklist in `pilot/pilot-plan.md`).

**Elsewhere**, the team reviewed 32 civic-tech platforms from many countries
(masterplan §2.10; research sheet `docs/research/Your_MP_Global_Civic_Tech_Platforms.xlsx`):
map-based problem reporting, grievance tracking with a reference number,
writing to a representative, public questions to representatives, and open
standards such as Open311. None of them combines reporting, MP-office case
work, a human-reviewed AI core and a Bangla-first, low-bandwidth design.
Jonokotha adapts ideas from them and copies nothing. This is the team's own
desk review: no figure about those platforms (users, cities, results) is
quoted here, because none has been re-checked against the platform's own source.

## Evidence status
- **Scale of the problem: no statistic is cited yet.** This document describes
  the problem qualitatively on purpose. A number will be added only with a
  source that can be opened (sign-off row `7.4` in `signoffs.md`).
- **Interviews and surveys: not yet done.** No citizen or office staff member
  has been interviewed or surveyed, and no interview claim is made anywhere in
  the project. The kit to do it is ready: an office interview guide (5
  interviews), a Bangla citizen survey (10 to 20 people) and a results template
  (`docs/business/validation-kit/`). Results will record who, when, how many and
  consent (sign-off row `7.5`).
