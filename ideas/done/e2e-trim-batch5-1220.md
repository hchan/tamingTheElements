---
status: done
added: 2026-12-20
priority: low
---

# E2E trim batch 5 (nightly important tier to 15-30 min)

Continues batch 4 on specs no earlier batch touched (all heavier ones were already trimmed). Deletions are owner pre-approved. Seconds are ESTIMATES (recorded sec per spec divided by tests), not measurements; the PC run measures. Raw-wait floors in tests/repo/fixtures/e2e-raw-waits.json not lowered: none of the removed code held a counted raw wait.

| Spec (recorded sec) | Change | Est. sec saved |
|---|---|---|
| perf.spec.ts (49) | Frame-time probe 6 windows to 3 (best-of-window judge unchanged) | ~12 |
| display-1440p.spec.ts (20) | Dropped the 2560 Smallest case (same path as 2560 Largest) and the 4 screenshot-only shots | ~8 |
| versus-stage-pick.spec.ts (34) | Water and Earth stage cases dropped (same seed-steering path as Fire and Air); screenshot dropped | ~14 |
| arena-hint-contrast-shots.spec.ts (20) | Earth case dropped, screenshot attach dropped (no assertion read it) | ~10 |
| cutin.spec.ts (20) | Deleted both nykra left/right cut-in tests: screenshot-only, flip logic covered by cutinFlipX in src/game/fx/cutin-gate.test.ts | ~10 |
| arcade-rounds.spec.ts (40) | Deleted intro-banner screenshot and wall-time test (no assertion on the wall time); dropped 3 screenshots in the other tests | ~10 |
| arcade-local.spec.ts (41) | Dropped smallest-1280x720 HUD-hint case (same code as the other two sizes) and 3 screenshot attaches | ~8 |

Total ESTIMATE: ~70 s. Kept: all match-through-KO, online, snag and super flows. e2e-durations.json srcTests synced (arcade-rounds 6 to 5, cutin 4 to 3). No e2e run (coordinator's job).

2026-12-21 (owner): full e2e accepted at under 45 min (measured 38.3 min); 30 min is a soft target. Priority lowered to low; resume only if a measured full run exceeds 45 min.

## Outcome

Shipped: 09a9555a6 (landed under slug e2e-trim-overkill-screenshot-specs-1220); full e2e accepted under 45 min on 2026-12-21.
