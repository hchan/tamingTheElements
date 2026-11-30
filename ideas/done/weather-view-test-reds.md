---
status: done
added: 2026-11-29
size: S
sim: no
---

# weather-view test reds

Two tests in `src/game/fx/weather-view.test.ts` were reported red on main by an earlier `gate:commit`.

## Findings (2026-11-29)

On main at 0d6971df7, `pnpm exec vitest run src/game/fx/weather-view.test.ts` passes (18/18). The earlier red is not reproducible; it was most likely fixed by a later merge or came from a transient state. No code change.
