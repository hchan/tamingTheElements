---
status: done
priority: medium
added: 2026-12-08
---

# pool-queue-depth Stop-hook test reads the real slo-status.json

## Problem

"Stop hook is silent at the cap" runs the hook with CLAUDE_PROJECT_DIR inside the repo, so the hook resolves the real git common dir tte-gate/slo-status.json. A stale (over 15 min) or unacked-breach real file makes the hook exit 2 with an SLO message, failing the test on a live machine.

## Fix

Point TTE_SLO_DIR at a fresh empty scratch dir in the test env (the hook already supports it). Mutation test: a stale fixture in that dir fails the assertion.

## Test

tests/repo/pool-queue-depth.test.ts.
