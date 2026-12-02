---
status: idea
added: 2026-12-01
source: builder report c4
---

# Test the pc-gate realDeps wiring of the MISSED UNKNOWN alarm

## Problem
pc-gate.ts realDeps wiring of the MISSED UNKNOWN alarm is not exercised directly; only the pure logic is.

## Evidence
Branch worktree-agent-a6cedc14239a73c32.

## Proposed fix
Add a test that builds realDeps with stubbed IO and asserts the UNKNOWN alarm is emitted.

## Test
tests/repo or tools/ci test for realDeps MISSED UNKNOWN.

sim: no
size: S

