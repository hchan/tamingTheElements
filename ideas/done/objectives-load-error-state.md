---
status: done
added: 2026-12-13
priority: medium
---

# Objectives screen shows an error when the save fails to load

`src/ui/screens/objectives.ts` turned a rejected load or `{ ok: false }` into null, so the screen looked like a fresh game. It now mirrors the
garrison screen: "Could not load your progress. Try again." with Retry and Back. A genuinely empty save still shows the normal fresh view.
