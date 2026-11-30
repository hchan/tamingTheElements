---
status: done
added: 2026-11-30
---

# Nightly precheck red: git env pollution of repo tests, and a stale red sha

Evidence: nightly:status "precheck failed at e580ded; not submitted" (pc-snapshot `rejects unsafe ids` with `git push -q origin main`,
worktree-prune fixtures). Findings: the precheck child env comes from `noPushEnv` (nightly-fix-logic-claude.ts), which sets
GIT_CONFIG_COUNT/KEY_0/VALUE_0 = `remote.origin.pushurl=disabled:`; every fixture `git push origin main` in a temp repo then failed.
Layer 1 (tests/setup/clean-git-env.ts + git-env.ts, merged 9c79117ca at 23:37) already strips GIT_DIR/GIT_WORK_TREE/GIT_INDEX_FILE and
GIT_CONFIG_*, and rewrites pushes to the real origin to a dead path; e580ded (22:59) predates it, so the red was genuine at that sha and
the 23:00 submit had no way to refresh. The 461-commit gap is only how far main moved since. Fix here: after a red precheck, if local
main moved during the gate, retest the new tip once before recording not-run (tools/ci/nightly-e2e.ts; test in nightly-e2e-cli.test.ts).
Not reproduced by hand: the agent sandbox refuses a command line that sets GIT_CONFIG_COUNT.
