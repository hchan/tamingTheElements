---
status: done
added: 2026-12-22
priority: medium
size: S
sim: no
class: chore
---
# Triage the failed-not-retried merge-queue rows

`coord:show` ends with "unqueued branches: N (failed not retried: M ...)" and nobody can act on M rows. Classify each failed row (in-main, superseded, rebuild, conflict, other), print counts on that line, and add `coord:show --failed` listing one branch per line. Read-only.

## Outcome

Shipped: `tools/ci/unqueued-classify.ts` (classes), `tools/ci/unqueued-branches.ts` (counts in the summary line), `corepack pnpm -s coord:show --failed` (one line per branch: class, rc, WP id; read-only). Test: `tests/repo/unqueued-classify.test.ts` (throwaway git repo under .scratch/).

Real repo, 2026-12-22, 57 failed-not-retried rows: in-main 11, superseded 0, rebuild 23, conflict 3, other 20. Superseded is 0 because the runner log keeps only branch names, so a later rc 0 row is matched by WP id derived from the branch's closed idea file; branches deleted after landing fall back to the branch name and do not match. The `other` rows (rc 7 and the like) need a person.
