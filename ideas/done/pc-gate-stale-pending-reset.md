---
status: done
added: 2026-11-30
priority: high
sim: no
size: S
---

# PC gate: supersede a stale pending job, lift an aged freeze when a fresh run is submitted

Symptom (2026-11-30): `pnpm pc:gate status` showed `pending sha 50f4bac lastGreen 70d5b2c failed lint FREEZE (red longer than 90 min) STALE (main is 8f6198a)`.

Diagnosis (measured from pc-gate-status.json and the code):

- The pending job was 62 min old, not days: `decide()` only expires a pending job after `STALE_PENDING_MS` (60 min), whatever sha it tests; before that a job on a non-main sha is "collected" and no fresh run on main is submitted.
- Nothing ran `pc:gate tick` in between. The launchd agent `dev.tte.pc-gate-tick` (tools/ci/nightly-install.ts, PC_GATE_JOB) is not in `~/Library/LaunchAgents` (only the three nightly-e2e agents are) and `.claude/rules/coordinator-loop.md` never tells the coordinator tick to run `pc:gate tick` (only `pc:gate status`). So the cancel-stale branch never fired.
- The lint red was `src/game/app/online-ladder.test.ts:17:39 no-unnecessary-type-assertion` on sha 5b5eea8. Already fixed on main by c9f1f9ddb; 5b5eea8 and 50f4bac are ancestors of main.
- The FREEZE (`red longer than 90 min`) is time-aged from `redSince` and only a pass clears it; a cancelled stale job records not-run and keeps the red, so the freeze outlives its cause until a full green verdict comes back.

Fix (this WP): pure `decide` supersedes a pending job whose sha is not main after `SUPERSEDE_PENDING_MS` (30 min) via the existing cancel path, then submits on main in the same tick; `submitted()` lifts a time-aged freeze when the new run is for a different sha (the verdict re-evaluates it: pass clears, red re-freezes); coordinator-loop tick runs `pnpm pc:gate tick`.

Follow-up for the coordinator: install the launchd agent (`pnpm nightly:install`).
