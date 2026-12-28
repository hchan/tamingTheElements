---
status: done
added: 2026-12-28
priority: medium
size: small
sim: no
class: bug
---

# A screen that is still downloading says so and lets you go back

On a slow connection a lazy page (World Tour, Versus, Online, Practice, Training, Guide) stays blank until its code
arrives, Training shows an empty stage, and a player with only a gamepad cannot leave while a fight's pictures download.

## Files

- src/ui/screens/loading-page.ts (new)
- src/ui/screens/loading-page.dom.test.ts (new)
- src/ui/screens/guide-lazy.ts
- src/ui/screens/guide-lazy.dom.test.ts
- src/game/app/lazy-screen.ts
- src/game/app/lazy-screen.test.ts
- src/game/app/main.ts
- src/game/app/training.ts
- src/game/app/training-slow-load.dom.test.ts (new)
- src/game/boot/game-guard.ts
- src/game/boot/game-guard.dom.test.ts

## Outcome

- A page whose code is still downloading after 0.4 s shows "Loading..." with a Back link; Escape goes back from the
  start. It is taken away when the page arrives, when the player leaves and when the download fails. Tests:
  `src/ui/screens/loading-page.dom.test.ts`, `src/game/app/lazy-screen.test.ts`, `src/ui/screens/guide-lazy.dom.test.ts`.
- Training says "Loading..." on its stage while the fight's code downloads, and after 4 s a pad's B goes back (not
  sooner: a B pressed as the fight comes up still does nothing, as `src/game/app/pad-nav-screens.dom.test.ts` pins).
  Test: `src/game/app/training-slow-load.dom.test.ts`.
- While a fight's pictures download, the "Back to menu" link that appears after 4 s also answers a pad's B. Test:
  `src/game/boot/game-guard.dom.test.ts`.
- Not seen in a real browser: the look of the loading page and of the line on the Training stage.
