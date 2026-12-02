---
status: idea
added: 2026-12-02
---
# writeGateResult swallows write errors silently

## Problem
`writeGateResult` catches every error ("evidence only"), so an unwritable `.scratch` or a failing rev-parse leaves a missing or stale gate-result.json with no signal. The coordinator then sees a stale or absent verdict. The write is also not atomic (plain writeFileSync), so a reader can see a half-written file.

## Proposed fix
Return a boolean or print one stderr line on failure (still never throw), and write via temp file plus rename. Flip the `it.fails` tagged KNOWN-BUG:gate-result-write-silent in tests/repo/gate-result-write.test.ts. tools/ci/gate.ts is frozen; this touches only gate-result.ts.

## Test
The pinned `it.fails` case becomes a normal `it`.
