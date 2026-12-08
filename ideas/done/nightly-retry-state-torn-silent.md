---
status: done
added: 2026-12-02
sim: no
size: S
priority: medium
---

# nightly precheck retry: corrupt retry-state file silently resets the retry cap

blocked-by: freeze until after 02:00 push

## Problem

submitRetryOn in tools/ci/nightly-e2e.ts (line 172) calls readRetryState; a torn or corrupt retry-state file reads as undefined, so `same` is false and retriesDone restarts at 0. The retry cap is reset with no log line, so a corrupt file can cause unlimited retries. Owner rule: a silent check is a red.

## Proposed fix

Make readRetryState distinguish missing from corrupt: on a parse error print one line (`nightly: retry state unreadable (<file>): <reason>; counting it as one retry used`) and return a count of 1 (safe direction: fewer retries). Missing-file behaviour unchanged.

## Test

Test in the nightly-e2e retry tests: a garbage retry-state file produces the log line and the decision uses retriesDone >= 1; a missing file logs nothing. Fails today because nothing is logged.
