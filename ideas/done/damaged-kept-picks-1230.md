---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# Damaged picks carried over a reload no longer blank a hero picker

## Goal

A damaged stored pick must not stop the Versus, World Tour or Online screen from opening after a reload.

## Files

- `src/ui/screens/kept-pick.ts`
- `src/game/app/damaged-kept-pick.dom.test.ts`

## Outcome

A stored entry that was readable text but the wrong shape (no values, a non-list of chosen slots) made the picker
throw while being built. Only the sound parts are now taken; the rest starts fresh.
Test: `src/game/app/damaged-kept-pick.dom.test.ts` (seeded, fails on the old code).
