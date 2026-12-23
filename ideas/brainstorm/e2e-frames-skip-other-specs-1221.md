---
status: idea
added: 2026-12-21
priority: high
size: S
sim: no
class: chore
---

# Skip two-frame rAF waits with no new tick in other e2e specs

arcade-defence.spec.ts spent 0.25-0.5 s per two-rAF frames() wait under SwiftShader, 8 calls in one test; skipping the wait when arena.tick has not changed since the last read measured 2m05s to 1m19s (two runs each, busy PC; branch worktree-agent-ac918b8d6dc4b2e0e). Find the other specs or helpers with the same pattern (git grep requestAnimationFrame tests/e2e), apply the same tick-guarded skip where reads follow no step, keep every assertion. Measure before and after on a quiet PC (after 07:00, two runs each, router only).

## Outcome (2026-12-22, not done)

Added `tests/e2e/support/frames-tick.ts` (`framesOnTick`: skips the two-rAF wait only when no non-reader arena call and no tick change happened since the last wait; a first attempt keyed on tick alone failed 10 tests, because grantStatus/place change what the view draws without a step). Applied to status-ring, status-fx, status-ring-water-slow (most waits, 47 call sites; most follow a step, so few are skippable).
Same three specs on the PC, `--fresh`, all 16 pass both times:
- before (sha 4c5c0e4): 9m35s, PC load1 avg 9.9; `e2e ran on: PC (queue job raw-20261222-230425-short-0623bc, short lane, sha 4c5c0e4 ...) -> exit 0`
- after (sha 69e718f): 11m25s, PC load1 avg 15.1; `e2e ran on: PC (queue job raw-20261222-233534-short-6ac608, short lane, sha 69e718f ...) -> exit 0`
No speedup shown (the PC was busier during the after run, so it proves nothing either way). Needs a quiet PC (after 07:00, two runs each) before judging; left in brainstorm.

- 2026-12-22 (coordinator): the helper and spec changes are NOT merged (no measured gain, extra complexity). They are kept on local branch `frames-skip-code-1222` (tip ac2d93c26) for a two-run quiet-PC comparison after 07:00; merge only if that shows at least 15% less wall time.
