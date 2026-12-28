---
status: idea
added: 2026-12-28
priority: high
size: small
sim: no
---
# Check in a real browser what a player sees when the stored save is damaged

## Goal

Damaged save handling is covered only by unit tests. Damage the save in the game's own storage, reload, and look at the screen:
one bad field, a save that cannot be read at all, an empty Garrison, and a failed save followed by "Retry saving". Fix what a
player would notice.

## Files

- `tests/e2e/damaged-save.spec.ts`
- `tools/ci/test-tiers.json`
- `tools/ci/e2e-durations.json`
- `src/ui/screens/settings.ts`

## Outcome

Not done yet.
