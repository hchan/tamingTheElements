---
status: done
added: 2026-12-02
---

# detect-tick: collect snapshot, run detect-logic, write red-inbox.jsonl

## Problem

There was no job that collected a snapshot, ran the detect logic and recorded reds in an inbox for the coordinator.

## Proposed fix

Added tools/ci/detect-tick.ts (collect snapshot, run detect-logic, write red-inbox.jsonl), tools/ci/red-inbox.ts and the red:inbox CLI (tools/ci/red-inbox-cli.ts, package.json script).

## Test

tests/repo/detect-tick.test.ts.
