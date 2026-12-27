---
status: done
added: 2026-12-27
sim: no
size: S
blocked-by: none
priority: medium
---

# lost-graphics-context-1227

Check in a real browser what the player sees when the graphics context is really lost (`WEBGL_lose_context`) in a
running fight, in the menu and while paused, and whether the game recovers once it is restored. `boot/game-guard.ts`
handles it, but only unit tests with fakes keep it covered. Smaller question: with browser storage blocked, does a running
fight still open the pause dialog on Escape and resume?

## Outcome

Seen on the PC in Chromium with a temporary spec (removed; commits 54e95d59b and 7da504228 hold it).

- Running fight: black screen with "The graphics stopped. Wait a moment. If the picture does not come back, reload the
  page.", "Reload page" and "Back to menu". The sim holds its tick. After the restore, sprites, backdrop and HUD draw
  again and the fight goes on without a tick burst. A second loss recovers too. No page errors, only console warnings.
- While paused: stays paused, the picture comes back, Escape resumes.
- Menu: it has no canvas, so there is no context to lose. "Back to menu" from the notice works and a new fight draws.
- Storage blocked (simulated by throwing accessors), running fight: Escape pauses and Escape resumes. No change.
- Defect found and fixed: with the notice up, Escape opened the pause dialog unseen under it and Tab stayed inside that
  dialog, so a keyboard player could not reach "Reload page" or "Back to menu". `boot/game-guard.ts` now keeps the keys
  to the notice while it is up. Test: `src/game/boot/game-guard.dom.test.ts` (failed on the old code). The same
  temporary spec passed again with the fix (7 of 7).
- Left as is: if the player tabbed on the notice and the picture returns while paused, the focus is on the page body
  (Escape still resumes).
- Not checked: a real driver crash (the loss was simulated), online match, gamepad only, World Tour board, loss during
  loading, a context that never comes back, pressing "Reload page", Firefox and WebKit, a real storage-blocking setting.
