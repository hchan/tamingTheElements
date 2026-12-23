---
status: done
added: 2026-12-23
priority: low
---
# Delayed hyper banner minors

Three minors from the TEAM HYPER counter work:

- The counter has no lane-wait for round banners (it can draw while a round banner is up); decide whether it should wait for the banner lane.
- The arena fx probe gained a `banner` field; keep it documented (docs/TESTING.md or the probe's doc comment).
- The counter clock starts only after the cut-in clears, so it shows about 1.4 s after the cut-in ends; decide whether that is the intended feel.

Related: [delayed-hyper-s5-counter-view-1220](../done/delayed-hyper-s5-counter-view-1220.md).

## Outcome

- Lane wait: the counter (src/game/fx/hyper-banner-view.ts) now uses `LaneWait` on `BANNER_KEY`: hidden and its clock held while a round banner is up, capped by `LANE_MAX_WAIT_TICKS` so a held K.O. banner cannot swallow it. Test: src/game/fx/hyper-banner-view.test.ts ("waits for the round banner lane"; fails on old main, the counter drew and aged under a banner).
- Probe: `banner` documented in the `fxProbe` doc comment in src/game/scenes/arena-probe.ts (docs/TESTING.md does not describe the fx probe).
- Clock decision: keep it starting after the cut-in. The counter draws above the cut-in at full strength and the ~1.4 s tail after the cut-in reads as the chain's confirmation; starting with the cut-in would fade it out while the player still watches the cut-in. No change.
- No UI layout changed (only visibility during round banners), so no new screenshot.
