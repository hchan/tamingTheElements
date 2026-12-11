# Delayed hyper (data only, dark)

Idea `mvc-delayed-hyper` (merged into `ideas/brainstorm/mvc-team-meter-and-dhc.md`). Source: Marvel vs Capcom, where a second
super is chained from the partner while the first still runs. Follows Tag rule 6 in FUN-DESIGN 2.31. All numbers are ESTIMATES.

Data: `src/core/data/arcade-delayed-hyper.ts`, flag `DELAYED_HYPER_ENABLED = false`.

- **Cost.** `DELAYED_HYPER_COST_BY_LEVEL` = 1, 2, 3 bars (`METER_BAR` multiples) for hyper level 1..3, paid from the shared team
  meter. ESTIMATE.
- **Window.** `DELAYED_HYPER_WINDOW_TICKS` = 50 (about 1 s at 50 Hz) after the first super starts. ESTIMATE.
- **Rule.** Pure `delayedHyperAllowed(ctx)` is true only when a super is active, inside the window, the team has a living bench
  hero, the meter covers the level cost, and the bench hero is not on screen as an assist (rule 6: a delayed hyper cannot be called
  as an assist while it runs).
- **Not decided.** Damage scaling of the chained hit, whether the swap books a tag cooldown, the team hyper where all three heroes
  act, and interaction with the Super archetypes.
- **Dark.** Nothing in `src/core/sim` imports the file, so there is no SIM_VERSION bump and goldens are unchanged. Wiring is a later
  SIM_VERSION bump.
