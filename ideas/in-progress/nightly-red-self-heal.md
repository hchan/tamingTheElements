---
status: in-progress
priority: HIGH (owner, 2026-11-28)
added: 2026-11-28
---

# Nightly red: make the collect/fix step self-heal and say why it stopped

Cause (2026-11-28): nightly e2e at 8057dd3 was RED (13 of 558 failed, 5 unrecorded). `nightly:collect` then stopped with `blocked: claude failed (exit 1); stopping, nothing is recorded`, so no fix round ran and the push stayed blocked. The log shows no stderr, so the reason for the exit 1 is unknown.

Work (S slices, no src/core):
0. Collect on completion, not at a fixed hour. The collect plist fires once at 02:00, so a full run that ends later sits uncollected (8057dd3, 2026-11-28). After submit, start `pnpm gpu:wait <job>` in the background and run `nightly:collect` when it returns, through the same queue (no inbound ssh to the Mac). Keep a slow idempotent poll (10-15 min) as a backstop. First test: does `gpu:wait` survive Mac sleep and a 2h39m block?
1. DONE on main already (retry once, stderr tail in the stop line, nightly-fix-loop.ts); the 8057dd3 night ran the older code. Checked 2026-11-28: `claude -p` works under the launchd PATH, so the exit 1 was likely transient. Capture the failing `claude` call's stderr and exit reason into `nightly-fix-status.json` and the log (so the blocker line says why).
2. Land `nightly:claude-check` (branch worktree-agent-a05947ae9c4a0ae91) as a preflight so a dead claude (auth, PATH, launchd env) is caught by day, not at 02:00.
3. Record flaky-on-retry reds (e.g. roster24-shot ouroth) in `tools/ci/known-red.json` without calling claude, since the status file already prints the exact JSON row.
4. Re-run the 5 unrecorded specs (a11y chapter-3 save, arcade-tag picker, arena-smoke, battle-teardown, golden-paths 9b) through the router on merged main; one S brief per spec file.

Acceptance: a red nightly with a dead claude still records known-red rows and names the cause in the status file; a test fails without each change.
Size S each. Shared files: tools/ci/known-red.json.

## Slice 0 built (2026-11-28)

`tools/ci/nightly-watch.ts watch`: blocks on `pnpm gpu:wait <raw id>` (a 5 s ssh poll loop, so a Mac sleep only freezes it; exit 94 is retried every 60 s), then runs `nightly-fix.ts collect-and-fix` (not bare `nightly:collect`: a collect alone would consume `pending` and the fix loop and push only act on a status collected by their own run). One watcher via `nightly-watch.lock` (pid); collect-and-fix keeps its own lock; the status is re-read after the wait. `nightly:submit` spawns it detached; `nightly-install.ts` adds `dev.tte.nightly-e2e-watch` (StartInterval 900) as the backstop. Owner action: run `pnpm nightly:install` to add the plist (and consider `AbandonProcessGroup` on the submit plist so the detached watcher survives the submit job ending). Not verified live: sleep/wake over a 2h39m wait.
