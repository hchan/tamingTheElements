---
status: idea
added: 2026-12-02
---

# Re-run the 5 nightly reds on current main

## Problem

The nightly e2e at 2d88847 had 5 reds. Each has a fix on main since then:

- tests/e2e/online-result.spec.ts:201 and :304: storage-notice pin, 3163a41.
- tests/e2e/responsive.spec.ts:87 at 2560x1440: d31e94f.
- tests/e2e/responsive.spec.ts:87 at 3440x1440: d31e94f.
- tests/e2e/status-ring.spec.ts:78 timeout: split in dbc5473.

"Fix means verified on main": the specs must be re-run on main through the PC router.

## Proposed fix

Verification only. Run the three spec files in one router job on main 45edcde and record the result. No code change.

## Test

`corepack pnpm e2e -- tests/e2e/online-result.spec.ts tests/e2e/responsive.spec.ts tests/e2e/status-ring.spec.ts`

## Result

(pending)
