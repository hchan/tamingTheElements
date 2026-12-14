---
status: done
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

- 2026-12-12 (builder, daytime dry run): `nightly:push --dry-run` verdict "WOULD NOT PUSH (new-red run 078f5c6)": last green c83d951 is already contained in origin/main, so `secondChancePick` ends as `stale` (staleBehind) and the PC-green branch (needs `last`) is never reached, although PC lastGreen 7f7457d descends origin/main (93 commits ahead, 0 behind). The stale-target gate-red retry (`pushCleanNight`) is not reachable today either, so the live 02:00/05:00 slot is not its first run only in unit tests (nightly-push-stale-target.test.ts), not in a real dry run. Decision pinned by tests/repo/nightly-push-today-fixture.test.ts. Open policy question (not changed): whether a contained last-green should let a fresh PC green be pushed when tonight is red; currently no ("a fresh green full run is needed"). Stays in brainstorm: no live slot has pushed through this path. (The path file named in the brief, nightly-gate-green-pick.ts, does not exist; the logic is in nightly-push-history.ts and nightly-push.ts.)
- 2026-12-12 (builder): the stale-target retry no longer runs `gate:fast`; when gate:commit is red on the tested sha it pushes the PC-gate `lastGreenSha` if it descends the tested sha, fast-forwards origin/main and is on main (`tools/ci/nightly-gate-green-pick.ts`, tests `nightly-gate-green-pick.test.ts`, `nightly-push.test.ts`). stop-agent-pool-hook test passes on main. Still open: confirm on a live push slot; idea left in brainstorm.
- 2026-12-11 (builder, prep for post-02:00): the parked relabel commit (e1391d215, nightly-stale-tested.ts) applies cleanly to main but is effectively dead code there: main's stale-target retry (ebde75fef) already returns early with a `stale-target` blocker when the tip is ahead, and when tested == tip the distance is 0, so `relabelGateBlockers` never fires. Not cherry-picked. The cause (re-testing the old sha) is covered by the retry on main's tip (gate:fast) plus the isBuilderWorktree fix; added a regression test in tests/repo/nightly-push.test.ts for the exact lint-red scenario. Stays in brainstorm until proven at a live slot.

- 2026-12-14 (builder, owner-approved, frozen files unfrozen): closed the remaining gap. `secondChancePick` (tools/ci/nightly-push-history.ts) now returns `last-green` with the PC gate:commit green when the last green full run is already contained in origin/main (staleBehind) and the PC green fast-forwards origin/main and is contained in main; still a plain fast-forward through the push-main lease, never forced. Contained green with no such PC green still ends `stale`. Test: tests/repo/nightly-push-today-fixture.test.ts (fails without the change). tests/repo/stop-agent-pool-hook.test.ts does not exist on main (nothing red).
