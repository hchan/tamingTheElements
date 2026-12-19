---
status: idea
added: 2026-12-19
sim: no
size: S
priority: low
---

# Register mq-add exit 78 in mq-rc.ts

From mq-add-refuse-multi-commit-1218bt: the new mq-add-guard `checks` mode exits 78, which tools/ci/mq-rc.ts does not list; the older stray-commit guard's exit 75 collides with the cpu-slot codes 75-77. Add 78 to mq-rc.ts with its meaning, move the stray guard off 75 (or document the overlap) and pin both in a test. Blocked-by: mq-add-refuse-multi-commit-1218bt merged. Files: tools/ci/mq-rc.ts, tools/ci/mq-add-guard.ts, tests/repo/mq-add-guard.test.ts.
