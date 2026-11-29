---
status: idea
added: 2026-11-28
sim: no | size: small | blocked-by: none
---

# Localisation table for win quotes

Follow-up to win-quotes-flow-wiring. `WIN_QUOTES`, `OPPONENT_QUOTES` and `LOSS_QUOTES` in `src/ui/screens/win-quotes.ts` are English-only literals. Move them behind a locale table (key by quote id, not by index, so `quoteIndex` stays stable across languages) and fall back to English.
