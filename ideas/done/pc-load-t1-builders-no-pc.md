---
status: done
added: 2026-12-01
---

# Builders send no unit work to the PC

## Problem

Builder worktrees sent unit work to the PC, adding load on it.

## Proposed fix

wantPc is now false for docs-only diffs and linked worktrees; gate:fast skips in a builder worktree when no-laptop-gates is on; check:builder sends only risk rows to the PC; check:pc submits nothing for docs-only (tools/ci/gate-fast.ts, gate-pc.ts, check-builder.ts, check-pc.ts, check-builder-route.ts).

## Test

tests/repo/check-pc.test.ts, check-builder-route.test.ts and gate-pc.test.ts (extended).
