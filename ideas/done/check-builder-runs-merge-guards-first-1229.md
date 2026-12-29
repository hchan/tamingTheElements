---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
---

# The builder check runs the merge queue's guards before it uses the PC

## Goal

`check:builder --pc-only` ran about 28 minutes on the PC and passed, then `mq-add` refused the same commit (exit 85) because `tests/repo` guards for its changed files were red. Those guards take seconds, so they should run first.

## Files

`tools/ci/check-builder.ts`, `tools/ci/mq-add-guards-precheck.ts`, `tests/repo/check-builder-mq-guards.test.ts`, `docs/TESTING.md`, `docs/OPTIMISTIC-CI.md`.

## Outcome

A risk row now runs the same function `mq-add` runs before anything is sent to the PC. A red guard stops it with exit 88 and names the failing tests. A guard run that is skipped, cannot run or selects nothing is printed and does not count as a pass, and the check carries on.

Test: `tests/repo/check-builder-mq-guards.test.ts`.
