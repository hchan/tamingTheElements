---
status: done
added: 2026-11-30
---

# gate-run-pollution-of-repo-tests

Tests in a full gate run must not inherit GIT_* environment variables or touch real worktrees. Sanitise the env in repo tests that spawn git and use temp repos under .scratch. See nightly-precheck-red-pc-snapshot-worktree-prune.

Size: S. Non-sim. Filed from followups-1130g.

Done: strip GIT_CONFIG_PARAMETERS/QUARANTINE/REPLACE_REF_BASE and any inherited GIT_CONFIG_COUNT block in the repo-test setup; test in tests/repo/git-env-isolation.test.ts.
