---
status: done
added: 2026-12-02
sim: no
size: S
---

# File finished builders' follow-ups as ideas (batch 0425)

## Problem

Follow-ups named in finished builders' reports were never filed as ideas files, so they are lost once the report is gone.

## Proposed fix

One idea file per item under ideas/brainstorm/, after reading the cited file to confirm each claim; false claims are skipped.

## Test

`ls ideas/*/<slug>.md` for each slug filed.
