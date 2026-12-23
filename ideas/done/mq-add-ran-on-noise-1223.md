---
status: done
priority: low
added: 2026-12-23
---

# mq-add prints 'no ran-on line found' on every builder-lite or measurement branch; make it say what evidence it expected or stay quiet when no e2e was owed

## Problem

mq-add printed `mq-add: no ran-on line found` for every branch without an e2e run (measurement-only, tooling), and builders reported it as a Minor. Nothing depends on the line (best effort, never fails the add).

## Proposed fix

tools/ci/mq-add-ran-on.ts prints the not-found line only when the diff vs main touches tests/e2e, src/game or src/ui, and then names the files it looked in; otherwise nothing. No exit code changes.

## Test

tests/repo/mq-add-ran-on-quiet.test.ts (e2eOwed and ranOnReport(dir, owed)).

## Outcome

Done: the line is printed only when the diff touches e2e specs, src/game or src/ui, and names its sources. Test: tests/repo/mq-add-ran-on-quiet.test.ts.
