---
status: done
added: 2026-12-22
size: S
priority: medium
sim: no
class: process
---

# Builders run the repo e2e guards right after merge main

Item 4 of [coordinator-efficiency-1220c](../brainstorm/coordinator-efficiency-1220c.md). Builders inherit reds from main without knowing it. wp-implementer.md gets a step after `git merge main`: run the e2e-raw-waits, touched-specs, e2e-nightly-set and e2e-durations-sync-src-tests guards; a red already present is reported as "inherited red: <file:line>" and not fixed. A repo test pins the step.

## Outcome

wp-implementer.md has an "Inherited-red check" after `git merge main` naming the four guards; pinned by tests/repo/builder-inherited-red-guards.test.ts (3 tests, fail on old main).
