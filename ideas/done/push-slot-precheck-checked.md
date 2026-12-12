---
status: done
priority: medium
added: 2026-12-12
sim: no
---

# push-slot reads the precheck with readPrecheckChecked

## Problem
tools/ci/push-slot.ts used `readPrecheck`, so a torn nightly-precheck.json looked like "no precheck": slot 23 waited up to 100 min and could then push on a PC green with the 23:00 result unknown.

## Fix
All callers use `readPrecheckChecked`. After the wait loop `pushSlot` fails closed for every slot: a present-but-unusable file records `precheck file unusable: <why> (<file>)` as the blocker and pushes nothing. A corrupt file also ends the slot 23 wait (and `--probe`) at once. A missing file is unchanged.

## Test
tests/repo/push-slot-precheck-checked.test.ts: torn file on slots 23, 02, 05 (named blocker, no wait, no push); missing file still waits 100 min.
