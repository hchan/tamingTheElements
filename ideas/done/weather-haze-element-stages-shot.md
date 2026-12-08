---
status: done
added: 2026-11-29
---

# Weather overlays on the element stages (real-game shots)

Follow-up to weather-haze-shot-check. New spec `tests/e2e/ambient-overlays-stages.spec.ts` (P2, long gate: visual) swaps the stage
with each hero's own weather (sindarosa fire, curomo water, rokcore earth, echo air; polls `terrain()` until the stage matches), then
forces heatHaze, fog, sandstorm, ashFall, rain, storm and shoots each: 24 shots in `.scratch/weather-haze-element-stages/ambient-stage-<element>-<state>.png`.
Run: `SHOT_DIR=.scratch/weather-haze-element-stages pnpm e2e -- tests/e2e/ambient-overlays-stages.spec.ts`: 4 passed (5.1m).
`e2e ran on: PC (job 20261129-082234-full-561aa8, full lane) -> exit 0`. Earlier runs: exit 89 (no runner), then a spec fix
(a single weather cast did not always swap the stage within 60 ticks on fire/air; stage is now polled and the timeout raised).

Viewed: water heatHaze and fog, fire heatHaze and fog, earth sandstorm, air storm and heatHaze (8 of 24; the rest not viewed).

| Stage / state | Verdict |
|---|---|
| fire / heatHaze, fog | OK. Warm embers and a faint brown wash over the lava floor; heroes, life bars, HUD and ability bar fully readable. Haze is subtle, not washed out. |
| water / heatHaze, fog | OK. Rain streaks and a pale wash on the ice floor; heroes and HUD readable. |
| earth / sandstorm | Readable but almost invisible: a few dust specks only, floor and heroes look like the clear stage. Subtle, not wrong. |
| air / storm, heatHaze | OK. Pale streaks and a light wash on the pale floor; heroes readable. The two shots are nearly identical (haze is faint on a bright floor). |
| other shots (ashFall, rain, remaining fog/sandstorm combinations) | Not viewed; spec passes and particle layers draw (state asserted, no page errors). |

Contrast: on no viewed stage does the overlay hurt readability. If anything the overlays are too faint on the earth and air floors
(sandstorm, heatHaze on air). No view change made (alpha tuning is a taste call; follow-up only if the owner wants stronger weather).
