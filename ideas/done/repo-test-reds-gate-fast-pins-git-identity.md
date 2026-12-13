---
status: done
added: 2026-12-13
priority: medium
---
# Repo test reds: gate:fast pin table and git identity

Two tests/repo reds fixed. `ideas-report-cli.test.ts` was missing from `IDEAS_PIN_TESTS` in `tools/ci/gate-docs-only.ts`. `idea-relink-cli.test.ts` ran `git init` without the shared `gitInit` helper (no local `user.email`); it now uses `tests/repo/helpers/git-fixture.ts`.
