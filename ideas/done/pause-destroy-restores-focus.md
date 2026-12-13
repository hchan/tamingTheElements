---
status: done
added: 2026-12-13
priority: medium
---

# Pause dialog destroy restores focus

`destroy()` in `src/game/a11y/pause-dialog.ts` removed the backdrop while the dialog could still be open and never returned focus to `returnTo`, unlike `close()`. Restart or Give up inside the open dialog runs arena cleanup (`src/game/scenes/arena-input.ts`, `pauseDialog.destroy()`), so focus fell to `<body>` and the next dialog recorded `<body>` as its opener.

Fix: when open, `destroy()` focuses `returnTo` if it is an HTMLElement still in the page, then clears it. Tests in `pause-dialog.dom.test.ts` (open then destroy restores focus; closed destroy leaves focus; removed opener does not throw).

Teardown order: Quit to menu is a `#main` link, so the scene cleanup runs on navigation; `returnTo` is the element focused when the dialog opened (usually the canvas or a body-level element). The menu screen is built after teardown, so its own focus call runs later and wins; an opener that is no longer connected is skipped by the `isConnected` check.
