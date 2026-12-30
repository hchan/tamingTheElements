---
status: done
added: 2026-12-30
priority: low
size: small
sim: no
class: bug
---

# story-keys-under-graphics-notice-1230

The graphics context lost during the story: under "The graphics stopped." Enter on the focused "Reload page" or "Back to
menu" skipped the unseen story instead of pressing the button, and any other key turned its pages.

## Outcome

The story takes no key while the notice covers the screen (`scenes/Cinematic.ts`). Test:
`src/game/scenes/cinematic-pad.dom.test.ts` (failed first). No browser run.

## Files

- `src/game/scenes/Cinematic.ts`
- `src/game/scenes/cinematic-pad.dom.test.ts`
