---
status: idea
added: 2026-11-29
size: S
---

# Arena never reaches viewsReady() in PC e2e on main c7f684ad2 (every arena spec red)

Measurement 2026-11-29: `pnpm e2e -- tests/e2e/status-ring.spec.ts --repeat-each=3` on the PC (job 20261129-120424-short-8e327b): 0 passed, 12 failed (all 4 tests x3, each also on retry). Every failure is `waitForArena` timing out at 30 s: `window.__TTE__.scene==='Arena'` but `arena.viewsReady()` stays false (tick 0, paused, HUD DOM present, per error-context.md).
`pnpm e2e:smoke` (job 20261129-122717-short-b39193): 7 passed, 5 failed, same wait timeout in arcade, match-end, pause-menu, tour, versus-hero-pick. So the status-ring red is not spec-specific: any spec entering the Arena fails. Likely a regression in the arena view loading path (or the PC build/preview, "build ok in 1.5 s" looked unusually fast) since the last green nightly. Check: git log on src/game arena views and tools/ci remote build; run one arena spec locally with page console capture.
Consequence for known-red.json: the status-ring entry's cause (pkill idea, already done in 07aa8b4e7) is not what is failing now; do not mark it fixed.
