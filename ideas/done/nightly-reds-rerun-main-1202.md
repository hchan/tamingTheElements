---
status: done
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

e2e ran on: PC (queue job raw-20261202-131337-short-15bbe1, short lane, sha d20742b = snapshot of HEAD 5843c4f, 2026-12-02T05:46-08:00) -> exit 0

Router summary: 37 passed, 0 failed, 0 skipped, 0 flaky (21m45s). Verdict: PUSH OK.

- online-result.spec.ts (formerly :201 and :304, now :204 and :307 after the pin edit): pass (9 of 9).
- responsive.spec.ts:88 at 2560x1440 and 3440x1440 (formerly :87): pass (also 1920x1080 and 2560x1440 dsf2).
- status-ring.spec.ts:78 (split in dbc5473) and the 109 tile tests: pass, including reduced motion.

All five reds are verified fixed on main. Log: .scratch/nightly-reds-rerun-main-1202/e2e.log
