---
status: done
added: 2026-12-01
---

# e2e-arcade-tag-tab-order (from e2e-stale-specs-after-app-changes)

## Problem

The Versus picker gained a Handicap radio group (6f553a02c) between AI level and Arena. It is one more unnamed Tab stop, so the spec's 7-step list no longer reaches roster-player.

## Proposed fix

Intended and logical focus order (options strip in visual order, then roster); no app change. Spec walks 8 stops and expects one more unnamed stop.

## Test

tests/e2e/arcade-tag.spec.ts picker test. NOT run: PC unreachable (exit 94), order derived from src/ui/screens/arcade-versus.ts.
