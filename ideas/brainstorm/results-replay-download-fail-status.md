---
status: idea
added: 2026-12-12
priority: medium
---

# Results: announce a failed replay download (a11y)

On a failed download the button text silently becomes "Download failed" (src/game/app/results-replay.ts:19); screen readers do not reliably announce it and the retry label is lost.

- **Files:** src/game/app/results-replay.ts, src/game/app/results-replay.dom.test.ts
- **Goal:** add a polite live region (`statusEl('p')` from `@ui/dom`, id `downloadReplayStatus`), show "Download failed. Try again." on rejection, keep the button label "Download replay", clear the status on the next click.
- **Test:** after a rejected download the role=status node reads the failure, the label is unchanged, a second click clears it; existing id tests stay.
- **Acceptance:** failure is announced through role=status; gate:fast and dom tests green.
