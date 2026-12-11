---
status: done
added: 2026-12-08
sim: no
size: S
priority: low
---

# Arcade versus: lazy result-art and download chunk rejections

`loadResultFx` in src/game/app/arcade-versus.ts has four lazy `import().then()` calls with no rejection handler, and the Download replay button awaits a lazy chunk. A failed chunk (offline, mid-session deploy) is an unhandled rejection. Add a no-op rejection handler to each; test in arcade-versus.dom.test.ts.
