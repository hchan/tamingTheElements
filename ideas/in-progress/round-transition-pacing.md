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
