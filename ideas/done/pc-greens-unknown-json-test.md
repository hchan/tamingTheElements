---
status: done
added: 2026-12-02
sim: no
size: S
---

# Restore pc-greens missed-hours unknown JSON test

## Problem

`tests/repo/pc-greens-missed-unknown-json.test.ts` was dropped in a rebase (commit 32e3e50b8) because it called a `mainLogCtx` helper main lacks and expected the old wording "unknown (git log failed". Main's pc:greens now prints "UNKNOWN (RED: ...)" and makes `missedHours` null on a git failure, with no test pinning the JSON path.

## Proposed fix

Re-add the test against main's API: run `main(['--json'], dir)` on a `.scratch/` fixture repo (made with `gitInit`) that has no `main` branch, so the real main-log read fails.

## Test

The test asserts JSON `missedHours: null` plus `missedUnknown` set, and the table footer "missed gate slots: UNKNOWN (RED: git log of main failed" with no "missed gate slots: 0". It fails when the null path is broken (verified by temporarily changing `missedHours` to `slots.length`).
