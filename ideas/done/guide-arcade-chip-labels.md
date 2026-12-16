---
status: done
added: 2026-12-16
priority: medium
---

# Guide cards for the inline chip labels

`src/game/hud/status-icons.ts` shows chip labels SNAGGED, NO SNAG, STUN, MIRED, GUARD and SAFE that are not in `STATUS_WORD`, so the Guide's
"Status words" section never explained them. Add one plain sentence each in `src/ui/screens/guide-data.ts` (STUN is covered by the Help
"Repeat stuns" lesson) and pin it with a test in `src/ui/screens/guide-status-words.test.ts` that reads the label literals as raw text.
