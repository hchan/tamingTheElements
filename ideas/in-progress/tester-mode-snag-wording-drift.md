---
status: in-progress
added: 2026-12-17
priority: medium
size: S
sim: no
---

# Tester mode doc still says "Capture unlocked!"

`docs/TESTER-MODE.md` checklist steps 4 and 7 told testers to look for "Capture unlocked!" and a "Capture" box. The game shows
"Snag unlocked! Press C ..." (`src/game/hud/action-bar.ts`), the bar box "Snag" (`action-bar-tips.ts`) and the objectives title
"Snag unlocked!" (`src/ui/screens/objectives.ts`). Player-facing rule: Snag replaces Capture.

Fix: doc wording, plus `tests/repo/tester-mode-doc.test.ts` pinning no "Capture unlocked" and the stated swap cooldown (5 s) and
notice (10 s) seconds against `SWAP_COOLDOWN_TICKS` and `CAPTURE_NOTICE_TICKS`, read from source text.
