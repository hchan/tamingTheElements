---
status: done
added: 2026-12-02
sim: no
size: S
---

# Make display-name control element ids unique per instance

## Problem

`src/game/app/display-name-control.ts` uses fixed element ids `displayName` and `displayNameMsg`. Two controls on one page would produce duplicate ids and label or aria clashes. Low priority: only one control exists today.

## Proposed fix

Derive the ids from a per-instance counter or an id passed in by the caller (for example `displayName-1`), and use them for the label, input and message wiring.

## Test

dom-project test: mount two controls in one document, assert all ids are unique and each label targets its own input.
