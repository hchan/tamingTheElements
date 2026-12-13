---
status: done
added: 2026-12-13
priority: medium
---

# Join-in drops the AI-only handicap

`joinedPick` (src/game/app/join-in-screen.ts) copied the AI-only `handicap` into the local two-player pick, so `arcadeSetup` set difficulty 0.8 or 1.25 for a human match and every Rematch kept it via `lastPick`. The joined pick now omits `handicap` (difficulty 1). Test: src/game/app/join-in-screen.test.ts.
