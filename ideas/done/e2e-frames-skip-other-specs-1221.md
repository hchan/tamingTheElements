---
status: done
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

## Outcome (2026-12-23, NO-GO)

Quiet-PC A/B after 07:00, same three specs (status-ring, status-fx, status-ring-water-slow), `--fresh`, all 11 tests passing every run. Time is the router's test time; "load1 avg" is the PC health average over the run (the PC was never quiet: other agents' jobs ran throughout).
- before 1 (HEAD 4e11fed): 9m59s, load1 avg 15.7 (probe at start 4.8); `e2e ran on: PC (queue job raw-20261223-140017-short-0d9d4f, short lane, sha 627447d = snapshot of HEAD 4e11fed) -> exit 0`
- before 2 (HEAD 4e11fed): 7m50s, load1 avg 13.1 (probe 15.5); `e2e ran on: PC (queue job raw-20261223-141050-short-a37c9b, short lane, sha d878b69 = snapshot of HEAD 4e11fed) -> exit 0`
- after 1 (frames-skip merged, HEAD 9966c4e): 7m40s, load1 avg 15.7 (probe 11.8); `e2e ran on: PC (queue job raw-20261223-144730-short-154fdd, short lane, sha 89738c2 = snapshot of HEAD 9966c4e) -> exit 0`
- after 2 (HEAD 9966c4e): 5m25s, load1 avg 10.4 (probe 16.1); `e2e ran on: PC (queue job raw-20261223-145944-short-6904de, short lane, sha 7b590bc = snapshot of HEAD 9966c4e) -> exit 0`

Verdict NO-GO: after 1 (7m40) is only 2% faster than before 2 (7m50), far under the 10% bar, and run-to-run spread within the same code (9m59 vs 7m50 before) is larger than any effect. The merge was reverted (revert -m 1); no code change is carried. The helper stays only on local branch `frames-skip-code-1222`.
