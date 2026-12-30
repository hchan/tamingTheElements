---
status: done
class: bug
added: 2026-12-29
priority: medium
size: small
sim: no
---
# Save after the system setting changed under Settings must not store a choice

With Settings open, turning on the system's reduce motion or high contrast and then pressing Save stored an explicit "off" the player never chose, so the game ignored the system from then on.

## Files

- `src/ui/screens/settings.ts`
- `src/ui/screens/settings-a11y-os-flip.dom.test.ts`

## Outcome

Save stores reduce motion and high contrast only for a box the player changed. Test: `src/ui/screens/settings-a11y-os-flip.dom.test.ts` (failed before the fix). The open screen still shows the old box state until it is opened again.
