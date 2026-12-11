# Reporting through volunteers: a guide for an NGO partner

Some people cannot use the app. A trained volunteer can file a report for them. This is built (switched off by default); no partner has been approached.

## How it works

1. The volunteer makes an ordinary account and applies for **one area**, accepting the conduct rules.
2. The MP office's manager approves or declines.
3. For each report the volunteer reads the consent text aloud (or uses a signed paper, or the kiosk screen) and records which.
4. The report goes in marked as assisted. The person's identity is not stored.
5. Updates reach the volunteer, who tells the person.

A volunteer sees only the reports they entered, and there is a daily limit.

## What we ask of a partner

- Name one coordinator.
- Choose volunteers who live in the area and are not working for a political party's campaign.
- Train them for one hour: consent first, write what the person says, no promises about results, never charge.
- Go back to the person with the answer.

## Switching it on

Set `NEXT_PUBLIC_FLAG_ASSISTED=1` and the matching server feature flag ([feature flags](../runbooks/feature-flags.md)). If the volunteer uses paper, they can photograph the page and have it read into the form; they must tell the person the photo is sent to an AI to be read.
