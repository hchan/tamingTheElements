---
status: done
added: 2026-12-12
priority: medium
---

# Versus results: announce a failed replay download (a11y)

A failed replay download on the Versus results screen is swallowed with no feedback (src/game/app/arcade-versus.ts:137 `downloadReplay(replay).catch(() => undefined)`).

- **Files:** src/ui/screens/arcade-versus-results.ts, src/game/app/arcade-versus.ts, src/ui/screens/arcade-versus-results.dom.test.ts
- **Goal:** `onDownload` returns `Promise<void> | void`; the results view adds a polite role=status element (via `statusEl`) beside the Match actions group; on rejection show "Download failed. Try again.", clear on the next click; arcade-versus.ts passes `() => downloadReplay(replay)`. Player-facing text must not use the words Classic, Arcade, ruleset or Capture.
- **Test:** rejecting `onDownload` shows the status, next click clears it; resolving leaves it empty; no `onDownload` means no button.
- **Acceptance:** a failed download is announced; no unhandled rejection; dom tests green.
