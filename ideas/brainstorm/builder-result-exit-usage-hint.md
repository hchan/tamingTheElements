---
status: idea
added: 2026-12-01
source: builder report c4
---

# builder:result usage text omits --exit

## Problem
`pnpm builder:result` without --exit fails with a usage text that does not mention --exit.

## Evidence
Seen in builder report c4.

## Proposed fix
Add --exit <n> to the usage message (and the error line naming the missing flag).

## Test
tests/repo: run without --exit, assert stderr contains '--exit'.

sim: no
size: S

