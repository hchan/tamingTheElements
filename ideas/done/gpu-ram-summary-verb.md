---
status: done
added: 2026-12-02
---

# gpu:ram-summary verb wraps ctl.py ram-summary

## Problem

ctl.py has a `ram-summary` verb (per-lane peak RAM) but no `pnpm gpu:*` wrapper, so reading peaks needed hand-run ssh (banned).

## Proposed fix

`gpu:ram-summary [--last N] [--json]` in tools/gpu-queue/jobs.ts, package.json script, one line in .claude/rules/gpu-pc.md.

## Test

tests/repo/gpu-ram-summary-verb.test.ts (fake ssh transport; fails without the verb).
