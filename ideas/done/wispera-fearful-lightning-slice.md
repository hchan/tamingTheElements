---
status: done
priority: low
added: 2026-12-08
---

# Wispera fearful lightning: bolt geometry helper

Goal: smallest slice of wispera-fearful-lightning: a deterministic, flag-off bolt geometry helper (src/game/fx/wispera-storm.ts) for the crackling storm lightning around Wispera's burst. No rendering wired yet.

Done: src/game/fx/wispera-storm.ts (look data, deterministic bolt polylines, flash curve; flag `WISPERA_STORM_ENABLED` false) plus tests.

## Remaining

- Render the bolts and darker glow on the Wispera burst (view code, reduced-motion static), set the flag.
- Side-by-side gate: original, restored, modified shown in chat before shipping.
- Parent idea: ideas/brainstorm/wispera-fearful-lightning.md stays open.
