---
status: done
added: 2026-11-29
size: S
---

# Arena never reaches viewsReady() in PC e2e on main c7f684ad2 (every arena spec red)

Measurement 2026-11-29: `pnpm e2e -- tests/e2e/status-ring.spec.ts --repeat-each=3` on the PC (job 20261129-120424-short-8e327b): 0 passed, 12 failed (all 4 tests x3, each also on retry). Every failure is `waitForArena` timing out at 30 s: `window.__TTE__.scene==='Arena'` but `arena.viewsReady()` stays false (tick 0, paused, HUD DOM present, per error-context.md).
`pnpm e2e:smoke` (job 20261129-122717-short-b39193): 7 passed, 5 failed, same wait timeout in arcade, match-end, pause-menu, tour, versus-hero-pick. So the status-ring red is not spec-specific: any spec entering the Arena fails. Likely a regression in the arena view loading path (or the PC build/preview, "build ok in 1.5 s" looked unusually fast) since the last green nightly. Check: git log on src/game arena views and tools/ci remote build; run one arena spec locally with page console capture.
Consequence for known-red.json: the status-ring entry's cause (pkill idea, already done in 07aa8b4e7) is not what is failing now; do not mark it fixed.

## Resolution 2026-11-30

Re-measured on main f98c16332 (PC job 20261130-050513-short-fed56f, status-ring + arcade-stage-floors): waitForArena/viewsReady passed in all 26 runs, including the Curomo vs Pax water case and status-ring "slow ring on the water floor" (3/3). The never-ready cause is gone (stale PC build or load at the time of the earlier runs). The only reds were the first fire and water arcade-stage-floors runs timing out at the 60 s test limit inside a rAF wait while PC load1 peaked at 34 (the same tests later passed in 30-37 s). Fix: test.slow() on tests/e2e/arcade-stage-floors.spec.ts.
## Findings 2026-11-29 (builder, main e580ded90)
Not reproducible as a code regression: `pnpm e2e -- tests/e2e/status-ring.spec.ts` on main e580ded90 passed 4/4 on the PC (job 20261130-061049-full-7ece0f, full lane, exit 0). No src change was needed. The PC was heavily loaded during that run (load1 avg 19.7, max 21.7 on nproc 12, 20 GB free RAM) and the first two tests took 3.6 m and 3.5 m each (the other two 18 s and 37 s), so the earlier waitForArena 30 s timeouts fit a loaded PC (slow lazy-chunk load of round-view and HUD under SwiftShader) rather than a missing view. Code path read: `viewsReady` (src/game/scenes/arena-probe.ts) needs the lazy `round-view` import resolved (Arena `rounds` set via `mountLazyViews`) and the Hud scene active; `arena-lazy-views.test.ts` passes. The curomo-never-ready branch has no commits ahead of main, so nothing is duplicated.
Follow-up if it recurs: have waitForArena's timeout error include the load1 and whether `rounds`/`isActive(Hud)` was the false half, so the cause is visible in the report.
