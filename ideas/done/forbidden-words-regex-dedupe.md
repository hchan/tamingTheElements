---
status: done
added: 2026-12-08
sim: no
size: S
---

# Forbidden-words regex dedupe

Several tests under src/game/app each define their own regex of forbidden player-facing words (Classic, Arcade, ruleset, Capture).
Move the definitions into one shared test helper (`src/game/app/forbidden-words-testkit.ts`) and import it, keeping each test's
assertion strength identical (whole-word, substring and online-plus-room/friend variants stay distinct).
Acceptance: one word list; touched tests pass; eslint and depcruise clean.
