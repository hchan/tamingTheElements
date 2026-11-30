---
status: idea
added: 2026-11-30
sim: no
size: S
---

# pc-flag-router-wiring-test

## Goal

A test for the tools/ci/e2e-route.ts wiring of tools/ci/pc-flag.ts, so the router exits 94 without queueing when a fresh PC-down flag exists.

Blocked-by: the pc-flag branch merge (branch worktree-agent-a9385f425d0b7f62e, awaiting a PC gate:commit).

## Files

A test for tools/ci/e2e-route.ts.

## Acceptance

The test fails without the wiring and passes with it. `gate:fast` green.
