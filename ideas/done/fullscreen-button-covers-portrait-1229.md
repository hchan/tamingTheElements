---
status: done
added: 2026-12-29
priority: medium
size: S
sim: no
class: bug
---
# The full screen button covers the foe's portrait in a small window

Seen in a real 640x360 fight: the button at the top right covers most of the foe's portrait. The portrait and the button must
both be clear at 640x360, 1280x720 and 1920x1080.

## Outcome

In a `#battle` view under 1080 px wide the button moves down to sit under the portrait (CSS only, `src/ui/styles/main/01-base.css`);
from 1080 px it stays in the corner, so 1280x720 and 1920x1080 are unchanged. The right combo counter already keeps left of the
button wherever it is. Test: `tests/repo/fullscreen-portrait.test.ts` (640x360 and 1024x576 fail on the old code). Real-game
pictures on the PC at 640x360, 1024x576, 1280x720 and 1920x1080.

Not changed: the Replay Viewer's older health-words HUD in a window under 1024 px wide.
