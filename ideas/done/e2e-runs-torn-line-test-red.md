---
status: done
added: 2026-12-02
sim: no
---
# e2e-runs torn-line test red on main

## Problem
`tests/repo/e2e-runs.test.ts` "main names the history file on stderr for a torn line and for a missing file" fails: it expects a stderr warning for a missing history file, but 2817566ce made ENOENT silent (no history yet is normal; only other read errors warn and exit 1).

## Proposed fix
Update the test to the intended behaviour: a missing file gives exit 0 and empty stderr; the torn line still names the file and line.

## Test
`corepack pnpm exec vitest run tests/repo/e2e-runs.test.ts`.
