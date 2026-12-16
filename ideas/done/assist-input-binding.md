---
status: done
added: 2026-12-16
sim: no
priority: medium
Owner-gated: no
---

# Assist input binding (S14 of mvc-assist-sim-chain)

Plan: FUN-DESIGN 2.31b. Dark, game-side only: keyboard G (first free of F, G, Q, T, C), pad right-stick flick, both sending Cmd.assist (bit 17) only in an Arcade match with yAssist; `arcadeSetup` sets yAssist only when `ASSIST_ENABLED` (false).

acceptance: tests for key, flick, flag-off and unchanged bindings (src/game/input/assist-binding.test.ts).
