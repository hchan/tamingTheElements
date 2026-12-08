---
status: done
added: 2026-12-02
---

# Builders end with no leftover background waits

## Problem

Builder agents could end their turn with background waits still running, and each leftover wait notified the coordinator again after the report.

## Proposed fix

Added a rule to .claude/agents/wp-implementer.md: run checks in the foreground or use one wait in the same turn, and end with no background tasks.

## Test

tests/repo/builder-no-leftover-waits.test.ts pins the rule in the agent file.
