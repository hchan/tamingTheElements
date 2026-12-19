---
status: done
added: 2026-12-19
priority: medium
size: S
sim: no
---

# Untested: builder-gate-collect

`tools/ci/builder-gate-collect.ts` (`gateDir`, `main`) has no unit test (`pool:check --next`: "untested [small]").
Add `tests/repo/builder-gate-collect.test.ts` (the repo vitest project only includes `tests/{repo,lint,sim}`): `gateDir` on a real
scratch git repo; `main` with no ledger, a final pass/fail row, and the cancelled/lost/missing states. A small dependency seam on `main`
(repo, queue factory, mq-add) keeps the PC out of the test.

## Outcome

`tests/repo/builder-gate-collect.test.ts` (10 tests; placed under `tests/repo` because the vitest projects do not include `tools/**`) covers `gateDir`
(common dir, shared by a linked worktree), usage exit 2, no ledger, final PASS (mq-add once) and FAIL, CANCELLED/LOST, MISSING after 3 h (fresh
row silent), a running job, and the owner derived from a `worktree-<name>` branch. `main` got an optional third argument
`{ repo, makeQueue, mqAdd }` defaulting to the real ones.
