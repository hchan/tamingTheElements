---
status: done
added: 2026-12-12
priority: low
---

# DOM tests: aria idrefs resolve (pause dialog, lobby)

`pause-dialog.ts:97-98` sets `aria-labelledby="pauseTitle"` and `aria-describedby="pauseHint"`; `online-lobby-view.ts:118` sets `aria-labelledby="lobbyHeading"`. No test checks they resolve.

- **Helper:** `expectIdrefsResolve(root)` (about 15 lines): every `aria-labelledby`/`aria-describedby`/`aria-controls` id under `root` (and `root`) resolves to an element with non-empty text. Put it where the shared dom helpers already live (look at the a11y test kit in ideas/done first).
- **Tests:** one `it` each in `src/game/a11y/pause-dialog.dom.test.ts` (title "Paused", description is the `pauseHint()` text) and `src/game/app/online-lobby-view.dom.test.ts` (heading "Open games").
- **Acceptance:** both pass; renaming `title.id` in a scratch edit fails the pause test. No production change. Size S, no sim.
