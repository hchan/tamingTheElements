---
status: done
added: 2026-11-28
---

# Weather haze real-game screenshot check

Ran `SHOT_DIR=.scratch/weather-haze-shot-check pnpm e2e -- tests/e2e/ambient-overlays.spec.ts` (6 passed, 3m52s).
`e2e ran on: PC (job 20261129-063436-short-aa5fc9, short lane) -> exit 0`.

Viewed heatHaze (fire), fog (water), sandstorm (earth) and the fire stage baseline. Findings:

- Haze is visible: a warm yellow-green wash plus soft light bloom over the arena floor in heatHaze and fog; sandstorm shows faint dust specks.
- Heroes stay readable in every viewed state: sprites, life bars, HUD and ability bar are unwashed (overlay sits under the HUD).
- Note: the ambient shots use the neutral green/tan stage (`arenaDemo,arcade&p1=<hero>`), not the element's lava stage seen in `ambient-stage-fire.png`,
  so haze contrast on dark element stages was not seen in these shots. Sandstorm and ashFall are subtle on this bright floor.
- No view change made.
