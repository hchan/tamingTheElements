---
status: done
priority: high
added: 2026-12-14
---

# check:builder runs repo-wide guard tests

## Problem

The PC gate went red at fb2c666 on three whole-tree guard tests (ideas-no-todo-body, links, spawn-timeout-guard). check:builder only ran `vitest related` on changed files plus the data-file tests, and these guards scan the whole tree, so `related` never selected them.

## Proposed fix

In `planBuilder` (tools/ci/check-builder.ts) add one step `vitest run --project repo <guards>`, chosen by `repoGuardTests`: links.test.ts for *.md or .gitignore changes, ideas-no-todo-body.test.ts for ideas/** changes, spawn-timeout-guard.test.ts for tests/repo/*.test.ts changes. The step is skipped when empty and de-duplicated against the data-file tests.

## Test

Unit tests in tests/repo/check-builder.test.ts on `planBuilder` with fake paths: each trigger adds its guard, unrelated or deleted files add no step, and a risky verdict is unchanged.
