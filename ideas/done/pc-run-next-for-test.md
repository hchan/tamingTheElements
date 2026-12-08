---
status: done
added: 2026-12-01
---

# Pin nextFor (PC run verdict to next action)

## Problem

`nextFor` in `tools/ci/pc-run.ts` maps a PC run verdict to the coordinator's next action (none, fix, resubmit, report), but no test references it. A change to the mapping, or a new `Verdict` member, would silently alter what the coordinator does with a red or lost run.

## Proposed fix

Add `tests/repo/pc-run-next-for.test.ts` with a `Record<Verdict, PcRunNext>` table (ok none, red fix, not-run and infra-lost resubmit, usage report), so a new verdict fails typecheck until decided.

## Test

The new test iterates every table entry and asserts `nextFor`. Mutation: make `infra-lost` return `report`; the resubmit case fails.
