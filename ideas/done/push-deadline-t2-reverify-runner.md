---
status: done
added: 2026-12-14
priority: high
---

# Runner: re-run the newest full run's new-red specs on the newest PC green

tools/ci/red-reverify.ts (pure plan) and red-reverify-run.ts (IO): worktree at lastGreenSha, e2e-route run --pc-only on the unrecorded red spec files (max 20), record an evidence row only for machine pc and runSha S; daytime only unless deadline mode. Depends on t1.

Part of the permanent push-deadline fix (owner 2026-12-14: "make it a permanent fix" after origin/main sat 58 h unpushed). Plan: Opus planner, 2026-12-14.
