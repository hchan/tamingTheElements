---
status: done
sim: no
size: S
added: 2026-12-08
---

# Pause dialog id constants

Export `PAUSE_OVERLAY_ID` and `PAUSE_GIVE_UP_ID` from `src/game/a11y/pause-dialog.ts` and use them in the dialog and its dom tests instead of the
`'pauseOverlay'` / `'pauseGiveUp'` literals. Id strings do not change (e2e selectors and CSS stay valid).
