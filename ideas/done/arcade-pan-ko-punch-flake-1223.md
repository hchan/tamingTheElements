---
status: done
added: 2026-12-23
priority: medium
size: S
sim: no
class: bug
---
# Fix arcade-pan KO camera punch flake

tests/e2e/arcade-pan.spec.ts:161 "Arcade: the KO punches the camera in past the pan framing, then eases back to it" failed in nightly run 1692962 (12-23), flaked or failed in 5 of 6 full runs since 12-22 and flaked once on an idle PC (`--repeat-each 3`, first try 47.4 s, retry passed).

Goal: find the cause (a timing assumption; wait on a condition, not a raw timeout) and fix it in the spec or the code under test, without editing tests/e2e/support.

Acceptance: `corepack pnpm e2e:flake -- tests/e2e/arcade-pan.spec.ts --repeat 20` on the PC passes 20 of 20 with no retries, and the next 3 nightlies show it clean. Evidence and per-night table: [e2e-load-flakes-watch-1222](../brainstorm/e2e-load-flakes-watch-1222.md).

## Outcome

Spec: tests/e2e/arcade-pan.spec.ts ("KO punches the camera in"). Cause: the return check used toBeCloseTo(before.camZoom, 2) (0.005), but `before` is only settled to within 0.004 of the target, and the post-KO zoom settles in the same band on the other side (0.9978 vs 1.0029, gap 0.0052), so it never matched and timed out after 30 s (a timing-independent flake, not a missed 700 ms peak). Fix: poll |camZoom - before.camZoom| < 0.02 (the punch peak is 1.12). Before (--repeat-each 5, PC): 19 passed, 1 flaky (KO run 42.7 s failed, retry passed; others 16.8-20.9 s). After: 20 passed, 0 flaky (KO runs 15.1-24.6 s, timeout 180 s).
