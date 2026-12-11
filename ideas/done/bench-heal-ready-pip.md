---
status: done
added: 2026-12-10
priority: medium
---

# Bench heal ready pip (HUD cue)

Part of [support-bench-heal](../brainstorm/support-bench-heal.md), "HUD cue" item. View only, no src/core change.

Done: pure `benchHealPip({readyIn, hasPartner, full, dead})` in `src/game/hud/bench-heal-ready.ts` returns 'ready' | 'cooling' | undefined. `HudPortraits.drawChip` draws a small heal plus in the chip's top-right corner: bright when ready, dim (alpha 0.35) while cooling, static (no pulse, so reduced motion needs no variant), white under high contrast. Shape plus brightness, not colour alone. Tests: `bench-heal-ready.test.ts` (no partner, full, dead, cooling, ready). Shot spec: `tests/e2e/bench-heal-pip-shot.spec.ts` (long gate: visual).
