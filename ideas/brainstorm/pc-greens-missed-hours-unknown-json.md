---
status: idea
added: 2026-12-02
sim: no
size: S
---

# pc:greens JSON: missedHours null when git log failed

## Problem

On a git log failure `pc:greens --json` still emits `missedHours: 0` next to `missedUnknown`. Consumers read `missedHours` and see "0 missed", the silent-failure pattern again. One consumer is `.claude/skills/list-table-of-last-gate-commits/SKILL.md` step 3.

## Proposed fix

`missedHours` becomes `number | null`, null when the main log is unknown. Every in-repo consumer renders null as "unknown (git log failed)", never 0. The skill text says so.

## Test

A repo test makes a real git failure (`.scratch/` dir plus `GIT_CEILING_DIRECTORIES`) and asserts the JSON has `missedHours: null` and that the table never prints 0. It must fail on the old code.
