---
status: done
added: 2026-12-17
priority: low
size: S
sim: no
---

# BRANCHING.md: merge-main and Pages-deploy drift

docs/BRANCHING.md said `main` is "never merged into a branch to catch up... rebase", but `.claude/agents/wp-implementer.md`
step 1 orders `git merge main` (and history rewrites need an owner ask). It also said `ci.yml` runs only on cron or manual
dispatch and deploys "the current main"; in fact `tools/ci/push-slot.ts` also dispatches it (`dispatchPages`) and the
pages-build job deploys the last commit the long gate passed (`tools/ci/long-gate-verdict.ts`, `git checkout --detach "$SHA"`).

Fix: doc corrected; `tests/repo/branching-doc-drift.test.ts` pins it.

Closed 2026-12-19: shipped in d328abfe9
