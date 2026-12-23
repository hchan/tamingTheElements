---
status: done
priority: low
added: 2026-12-23
---

# pool:check --live counts builders waiting on background runs

## Problem

ListAgents shows a builder waiting on its own background run (balance sweep, full vitest) as completed, so the pool looks short.

## Proposed fix

`pool:check --live` (tools/ci/pool-live-builders.ts): read-only, one line per claimed worktree marked active, idle-unmerged or merged, from claims plus live process cwds (lsof), then `live builders: N`. Documented in coordinator-loop.md rule 2. The Stop hook already has shell blocks for bgjob, cpu-slot and interim claims, so it is left unchanged.

## Test

tests/repo/pool-live-builders.test.ts.

## Outcome

Shipped; covered by tests/repo/pool-live-builders.test.ts.
