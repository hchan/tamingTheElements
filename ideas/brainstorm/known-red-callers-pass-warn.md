---
status: idea
added: 2026-12-01
source: builder report c4
---

# known-red callers should carry the corrupt state into status

## Problem
loadKnownRed (tools/ci/known-red.ts) warns via console.error only; callers that write status files lose the corrupt-file signal.

## Evidence
Branch worktree-agent-a751ba16a186b4847.

## Proposed fix
Return the warning with the loaded list and have status-writing callers include it in their status/verdict (red or unknown, not silently empty).

## Test
tests/repo: corrupt known-red.json yields a status file with the corrupt flag.

sim: no
size: S

