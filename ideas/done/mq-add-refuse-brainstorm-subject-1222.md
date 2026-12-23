---
status: done
added: 2026-12-22
size: S
priority: medium
sim: no
class: process
---

# mq-add refuses a row whose subject names an idea still in ideas/brainstorm

merge:queue refuses a row with rc=19 (`ideaNotMovedMessage`) when the subject's trailing `(<slug>)` names an idea still in `ideas/brainstorm` on the branch tip. mq-add accepted such rows (coord-efficiency-1222 waited about 50 min, then was refused). Add the same check at add time in `tools/ci/mq-add-idea-checks.ts`, wired into the guard (exit 78); hint: move the idea to done, or use a WP id of its own for a partial slice.

## Files
- tools/ci/mq-add-idea-checks.ts
- tools/ci/mq-add-guard.ts
- tools/ci/mq-add.sh
- tests/repo/mq-add-idea-checks.test.ts

## Outcome
Done: `brainstormSubjectRefusal` in tools/ci/mq-add-idea-checks.ts, wired into the guard `checks` mode (exit 78; mq-add.sh passes the row subject). Test: tests/repo/mq-add-idea-checks.test.ts ("mq-add brainstorm subject refusal").
