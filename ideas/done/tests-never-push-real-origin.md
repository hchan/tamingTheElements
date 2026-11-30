---
status: done
added: 2026-11-30
---
# Tests and tools never push to the real origin

Owner rule: only the 02:00 job pushes. Audit every test and tool that can run `git push`; guard them.
Source: nightly-red-e580ded-resolved.md (pc-snapshot stderr showed `git push -q origin main`).

## Findings

- Real `git push` calls in tests: nightly-push-real-git, nightly-fix-land-real-git, redmain-fix-real-git, pc-snapshot, pc-setup, nightly-push-env-scope: all push to a temp bare repo created in the file. All other `push` mentions are fake-runner string assertions, hook-script input strings, or `--dry-run`-only (nightly-push-dry).
- Tools: nightly-push, nightly-fix-land, deploy-pages push the real origin by design (the 02:00 job); tests reach them only through fake runners or temp bare repos.
- Existing guard: tests/setup/git-env.ts rewrites pushes to the real origin URL to a dead path. Added: GIT_CONFIG_GLOBAL=/dev/null, GIT_CONFIG_NOSYSTEM=1, and tests/repo/tests-never-push-real-origin.test.ts (repo-wide audit).
