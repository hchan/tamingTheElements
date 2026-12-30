---
status: done
added: 2026-12-30
priority: medium
size: small
sim: no
class: bug
---

# pad-held-past-notice-1230

The "graphics stopped" notice stops the game's frames, so the story and the Board never read the pad under it. An A (or B)
that went down under the notice turned a story page or picked a Board piece once the picture was back; a Start left the Board.
A story button held from before the notice and let go under it also acted.

## Outcome

Both pad readers start over after a notice, so a button must be let go and pressed again. No pause screen covers either
scene (the pause dialog belongs to the fight and the bonus stage). Test: `src/game/scenes/pad-held-past-notice.dom.test.ts`
(6 of 8 cases failed before the fix).
Not checked: a real browser or real gamepad.
