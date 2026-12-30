---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# Tester mode still wrote the Survival, Daily, Ladder and Bonus Stage records

## Goal

With tester mode on and "Keep cheat progress" off, a cheated fight leaves no trace in the player's real progress
(docs/TESTER-MODE.md), including the browser records outside the save.

## Outcome

The Survival best, Daily Challenge best, Ladder rung and Bonus Stage medals now read and write through
`tester.recordStorage`, a page-memory overlay over the browser store while the throwaway slot is in use. The screens still
show the tester run's results; turning tester mode off (or a reload) drops them. Test:
`src/game/app/tester-records.test.ts` (one case per record, each failing on the old code).

Objectives live in the save (throwaway slot already) and no replay is recorded in tester mode.
