---
status: done
priority: low
added: 2026-12-23
---

# Fix the tutorial e2e flake

## Problem

tests/e2e/tutorial.spec.ts needs a retry on nightly runs (nightly history: "Escape leaves practice for Help" toHaveURL failed 2026-12-09; lesson walk failed 2026-12-21).

## Proposed fix

open() waits for #tutorialSkip (the new mount's overlay) before any key or sim event; the Guard-lesson poll timeout goes from 5 s to 20 s.

## Test

tests/e2e/tutorial.spec.ts

## Outcome

Cause (inferred, not reproduced): open() returned once waitForArena passed, but the lazy route mounts in a microtask on a revisit, so a stale arena could satisfy the wait before the new mount registered its Escape listener; the Guard-lesson poll had a tight 5 s. Fix: open() waits for #tutorialSkip, poll timeout 20 s. Repeat on the PC, 10 each: before 40/40 pass, after 40/40 pass (the flake did not reproduce in isolation, so the fix is unproven). Test: tests/e2e/tutorial.spec.ts.
