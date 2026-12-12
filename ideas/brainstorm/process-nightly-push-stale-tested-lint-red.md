---
status: idea
added: 2026-12-11
priority: high
---

# Nightly push fails: gate:commit runs on a stale tested commit (c83d951) that has a lint red

Measured 2026-12-11 (nightly-e2e-collect log, nightly:status):
- Nights 2026-12-10T09:01:20Z and 2026-12-11T09:00:36Z both ended "gate:commit failed on the tested commit". Blocker text identical.
- The tested commit was c83d951 (last full green run, 393 first-parent commits behind main; TTE_GATE_ALLOW_STALE=1). gate:commit failed in lint after 2-5 s: no-floating-promises at src/game/audio/arcade-audio-cues.test.ts:41 and arcade-audio-testkit.ts:82.
- Main already fixed both (5f212333b, `void audio.unlock()`), so a fix merged between nights but the push keeps re-testing the old sha.
- Separate: precheck gate:commit at c7e7fa5 fails tests/repo/stop-agent-pool-hook.test.ts (hook relays SLO text, exit 2 not 0); check whether still red on main.

Cause: push source is the newest full-run green, which is not lint-clean and is far behind main.
Fix candidates: parked branch worktree-agent-a1519d311fea45a65 (fcb42649e, tools/ci/nightly-stale-tested.ts, touches frozen nightly-push.ts); merge it after a gate:commit pass in its worktree. Alternative: push source = newest sha whose gate:commit passed, not the newest full e2e green.

- 2026-12-11 (coordinator): the stale-target retry's `gate:fast` ran in `.scratch/nightly-wt`, a linked worktree, and with `.claude/no-laptop-gates.on` set it exited 3 (NOT VERIFIED), so the retry could never push. `tools/ci/gate-fast.ts` now skips only builder worktrees under `.claude/worktrees/` (`isBuilderWorktree`, test in `tests/repo/gate-fast.test.ts`).
