---
status: idea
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
