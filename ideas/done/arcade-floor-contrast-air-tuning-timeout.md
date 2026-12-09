---
status: done
added: 2026-12-02
sim: no | size: S | blocked-by: PC gate freeze lift
priority: medium
---

# Arcade air tuning shot times out in locator.screenshot

## Problem

`tests/e2e/arcade-floor-contrast-shots.spec.ts:52` ("border and veil tuning shots on the arcade air stage") timed out at 60 s inside `locator.screenshot` twice on the PC (short lane job 20261202-055853), on a branch with the ground-shadow change. Not verified on main, so it is unknown whether the branch or the spec is at fault.

## Proposed fix

Rerun the spec on main through the e2e router. If main is also red, cut the screenshot area (clip to the arena) or raise that test's timeout. If main is green, the ground-shadow branch made the air stage render slower; look at that diff first.

## Test

`pnpm e2e -- tests/e2e/arcade-floor-contrast-shots.spec.ts` on main and on the branch in the same router job; copy both `e2e ran on:` lines.

## Done

Superseded: main already fixed the spec after the nightly sha (shot-specs-timeout-red-fix, a4cb51ceb split the air tuning test; 22ecf8be4). On c7e7fa5 the old air tuning test timed out once at 60 s and passed on retry (flaky); with a 180 s timeout 3 PC runs gave 8 passed each (runs tested the uncommitted pre-merge tree). No spec change kept.
