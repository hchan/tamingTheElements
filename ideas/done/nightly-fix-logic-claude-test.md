---
status: done
added: 2026-11-30
sim: no | size: S | blocked-by: none
---

# Unit test the uncovered pure parts of nightly-fix-logic-claude.ts

Most exports are covered indirectly (nightly-fix-pure, nightly-fix-claude-auth, nightly-fix-claude-failure). Uncovered: exact values of `BLOCKING_ENV` and `PUSH_ARGS` (the never-forced push), exact `triage` reasons, `parseTriage` with a non-string reason, `noPushEnv` GIT_* stripping, `scrub` of Windows paths, `extractFailures` last-result and trace-name handling. Test: `tests/repo/nightly-fix-logic-claude.test.ts`.
