---
status: done
sim: no
size: S
added: 2026-12-08
---

# repo-guards-native-recursive-readdir

Three tests/repo guards (no-literal-benched-dead-mask, sim-feed-no-wallclock, reduce-motion-source-guard) each defined their own `walk(dir)`. Replace with native `readdirSync(dir, { recursive: true })` filtered by `.ts` (plus `!.test.ts` where the old walker excluded tests), same file sets (checked old vs new in a scratch run). `e2e-raw-waits.test.ts` stays (AST walker).

Acceptance: `grep -n "function walk"` on the 3 files finds nothing; all three stay green.
