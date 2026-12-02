---
status: in-progress
added: 2026-12-02
---

# Repo tests must not write tracked files

## Problem

`corepack pnpm -s exec vitest run --project repo tests/repo` modified the tracked file docs/PARITY.md as a side effect (reported 06:38 on main 45edcde). A test run must never dirty the tree. tests/repo/parity.test.ts only reads it, so the writer is elsewhere.

## Proposed fix

Find the writer, make it write only when explicitly asked (update env flag) or into a .scratch mkdtemp path; do not change what the doc contains.

## Test

A guard test in tests/repo that fails if the writer runs without the flag; proven to fail without the fix.
