---
status: done
class: bug
added: 2026-12-29
priority: low
size: small
sim: no
---
# Open Settings boxes follow the system setting

Reduce motion and High contrast kept showing the old state after the system setting changed under an open Settings screen.

## Files

- `src/ui/screens/settings.ts`
- `src/ui/screens/settings-a11y-os-flip.dom.test.ts`

## Outcome

Untouched boxes follow the system setting while Settings is open; a box the player changed stays. Test: `src/ui/screens/settings-a11y-os-flip.dom.test.ts` (failed before the fix).
