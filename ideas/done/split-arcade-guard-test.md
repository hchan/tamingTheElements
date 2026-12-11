---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split arcade guard.test.ts

`src/core/sim/systems/arcade/guard.test.ts` is 441 lines (9 describe blocks). Split by describe group into two files (second named `guard-parry.test.ts`), shared helpers in one small non-test helper file (`guard-testkit.ts`). Total `it` count identical before and after. Acceptance: both files under 300 lines, vitest on both passes, same total test count. Test-only change.

## Result

`it` count before: 22 (the brief said 31; measured with grep of `it(` on the original). After: guard.test.ts 10 + guard-parry.test.ts 12 = 22. Lines: 147 + 246 (helpers in guard-testkit.ts, 65).
