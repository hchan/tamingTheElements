---
status: done
added: 2026-12-29
priority: low
size: small
sim: no
class: bug
---
# The first Cheats click redraws Settings, dropping unsaved choices

## Goal

Pressing Cheats on Settings must keep the choices not yet saved and the keyboard's place.

## Outcome

The first click applies the Full cheat, which redrew the current screen: an unsaved Size or Accessibility choice was lost and
closing the panel left the keyboard on the heading. Settings is no longer redrawn while tester mode is on. Test, seen
failing first: `src/ui/tester/install-settings.dom.test.ts`. No browser run.

## Files

- `src/ui/tester/install.ts`
- `src/ui/tester/install-settings.dom.test.ts`
