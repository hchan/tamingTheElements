---
status: in-progress
added: 2026-11-15
sim: yes
size: small
blocked-by: none for measuring; changing phase lengths in src/core would make it sim: yes
---

# Round transition pacing

The gap between rounds runs about 20 s in play. Measure it per phase (K.O. gap, result card, intro) and decide what to trim. Presentation timing first; any change to the phase lengths in src/core needs the sim slot.

## Findings (2026-11-28, presentation audit)

Sim budget per round gap (src/core/data/arcade.ts, 50 Hz): KO hit-stop 30 + KO phase 120 (first 60 at half speed, so about 60 more wall ticks) + ROUND_END 60 + ROUND_INTRO 70 = about 340 ticks, about 6.8 s. The view adds no delay of its own between rounds:
`RESULT_TICKS` (60) equals the sim's ROUND_END_TICKS, `introClockStart` starts the "ROUND n" clock when the card ends, and `bannerDraws` only yields to the card. The only wall-clock beat is `END_DELAY_MS` (1200 ms, final blow to results route in `scenes/Arena.ts`), pinned by `tests/repo/parity.test.ts`. A measured 20 s gap is therefore mostly the software-render frame cap (Phaser caps a frame delta at 200 ms) or the match flow, not presentation pacing.

Result: no safe presentation-only trim exists. Any shortening (KO_PHASE_TICKS, KO_SLOWMO_TICKS, ROUND_END_TICKS, ROUND_INTRO_TICKS) is `sim: yes` and needs the sim slot, with `RESULT_TICKS` kept equal to ROUND_END_TICKS. Next: measure real wall time per phase in a GPU-PC run before choosing.
## Findings (2026-11-28)
- Sim phase lengths (src/core/data/arcade.ts, W.tick real time, 50 Hz): KO hit-stop 30 + KO phase 120 (first 60 at half game speed, same real time) + round end 60 + intro 70 = 280 ticks = 5.6 s from the killing hit to FIGHT. The card (RESULT_TICKS 60, src/game/hud/round-result.ts) already equals ROUND_END_TICKS, so the presentation layer adds no hold of its own.
- The "about 20 s" is therefore not explained by the sim phases; it is likely wall-clock from the earlier QA run (slow SwiftShader frames, or reading the results). `tests/e2e/round-gap.spec.ts` already measures the per-phase ms in view ticks; it has not been run here (no browser run in this WP). Run it via the router before deciding any trim.
- Any trim of KO_PHASE_TICKS / ROUND_END_TICKS / ROUND_INTRO_TICKS is src/core: sim: yes, bumps SIM_VERSION (122 now) and changes goldens/replays with a round end (arcade goldens, balance baselines). Needs the sim slot and an Opus planner. No UI-only fix exists: the HUD cannot shorten sim phases.
- Follow-ups: (1) run round-gap.spec on the PC and record the ms here; (2) if the sim total proves too long, Opus plan to cut KO_PHASE_TICKS (120 to about 80) with golden re-record.
