---
status: in-progress
added: 2026-11-29
size: S
sim: no
---

# hero-unselect e2e red

tests/e2e/hero-unselect.spec.ts was an unrecorded red in the 2026-11-29 nightly. Rerun, diagnose, fix.

## Findings (2026-11-29)

- Read the spec; no cause found by reading alone. Router could not run it: exit 89 (no runner), PC exit 95 (busy lock timeout), Mac load 23-34 over cap. Needs a rerun when the PC is free: `pnpm e2e -- tests/e2e/hero-unselect.spec.ts` x3.
