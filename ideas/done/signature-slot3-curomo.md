---
status: done
added: 2026-11-13
priority: medium
---

# Curomo slot 3: Brine Leech (minion, water)

Part of [action-bar-rethink-hero-kits](../in-progress/action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A pale eel-leech slides along the floor toward the foe at 70% hero speed and latches on contact for 150 ticks: slow 30%, 1 hp per 10 ticks. Dies on any hit or at 12 hp.
- **Builds on:** Puddle (mobile). Cooldown 600 ticks, duration 250 ticks after arming.
- **Counterplay:** Cleanse or Dash breaks the latch; any hit kills it; fire evaporates it; Guard blocks the latch
- **Sim hook:** Trap entity gets a `chase` flag: each tick it steps toward the foe; on overlap it applies the Puddle slow plus a drip tick. 5 hp tithe on cast.
- **View:** reuse the Puddle painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

Remaining: dark slice done ([signature-slot3-curomo-dark](../done/signature-slot3-curomo-dark.md)); left: 30% slow (stun.ts), tithe, Dash break, AI use, view, flag on with SIM_VERSION bump.
- Progress 2026-12-10: tithe (LEECH_TITHE_HP = 5) and Dash break built, flag still off ([signature-slot3-curomo-leech-dash-break-and-tithe](../done/signature-slot3-curomo-leech-dash-break-and-tithe.md)); left: 30% slow (stun.ts), AI use, view, flag on with SIM_VERSION bump.
- Progress 2026-12-10: AI usage rule built, dark (ARCADE_AI_LEECH_ON = false) ([ai-brine-leech-rule](../done/ai-brine-leech-rule.md)); left: 30% slow (stun.ts), view, flag on with SIM_VERSION bump.
- Progress 2026-12-10: 30% slow built, dark (LEECH_SLOW_PM = 700, stun.ts trapSlowPm, [curomo-leech-slow-dark](../done/curomo-leech-slow-dark.md)); left: view, flag on with SIM_VERSION bump.
- Progress (2026-12-10): balance measured with both flags on, see [curomo-brine-leech-balance-measure](../done/curomo-brine-leech-balance-measure.md): 1v1 passes (Curomo +0.8pp), 2v2 8-seed fails on Curomo +5.4pp (64-seed check owed; may be noise).

## 2v2 64-seed result (measurement, 2026-12-10)
The 8-seed +5.4pp did not hold: on 64 seeds Curomo is 52.1 -> 50.8 (-1.3pp) with both leech flags on, max hero move 1.8pp (kindrel), stalemates and timeouts 0. Verdict GO, no retune. See [curomo-leech-2v2-64seed](../done/curomo-leech-2v2-64seed.md).

- Progress (2026-12-11): view painter done in `src/game/fx/brine-leech-paint.ts` (poses cast/idle/latch/death, static under reduced motion, pure `leechPose` + unit test). Not wired: the sim has no leech trap kind yet (only the generic `minion` kind 6, no painter), so it waits for the sim row; the Web Audio cue and an e2e screenshot are also left for then (no hook without a src/core change).
- Progress (2026-12-11): Web Audio cue done: `brineLeech` in `src/game/audio/arcade-cues.ts`, replaces the Puddle plant and latch cues when `BRINE_LEECH_ENABLED` (passed from arcade-setup), flag off unchanged ([brine-leech-audio-cue](../done/brine-leech-audio-cue.md)); left: wire the painter, e2e screenshot, flag on with SIM_VERSION bump.
- Progress (2026-12-11): view now gets the trap owner hero and latch state read-only (`RenderArcade.trapOwner`, `trapLatched`, no SimState change, goldens unchanged); `paintTrap` draws the leech only for a LEECH_OWNER Puddle and `leechStateOf(phase, latched)` gives the latch pose. Left: flag on with SIM_VERSION bump, Web Audio cue, e2e screenshot.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with [brine-leech-paint.ts](../../src/game/fx/brine-leech-paint.ts)), audio cue ([brine-leech-audio-cue](../done/brine-leech-audio-cue.md)), slow ([curomo-leech-slow-dark](../done/curomo-leech-slow-dark.md)), tithe and Dash break, AI rule ([ai-brine-leech-rule](../done/ai-brine-leech-rule.md), match tests [ai-slime-leech-flutter-tusks-devil-match-tests](../done/ai-slime-leech-flutter-tusks-devil-match-tests.md)), balance GO ([curomo-leech-2v2-64seed](../done/curomo-leech-2v2-64seed.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help via `BRINE_LEECH_ENABLED` in src/ui/screens/signature-traps.ts. Stale items above (view, AI use, slow) are done. Open: flip the flag with a SIM_VERSION bump and re-recorded goldens/baselines (reason stated in the commit); a real-game e2e screenshot of the leech.

- Remaining (verified 2026-12-12): flip the flag with a SIM_VERSION bump (src/core/version.ts:477, now 157) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:108 BRINE_LEECH_ENABLED, ARCADE_AI_LEECH_ON false) is the flag flip, held by the sim hold; nothing else. Done with evidence: 30% slow (LEECH_SLOW_PM, trapSlowPm), tithe (LEECH_TITHE_HP, arcade-leech.ts:2), Dash break, AI rule, view painter hooked at trap-paint.ts:316 with trapLatched (view.ts:464), balance GO 64 seeds (curomo-leech-2v2-64seed), Help via leech flag (signature-traps.ts:22). Truly only the flag flip is left.
- Shipped 2026-12-13: flags on, SIM_VERSION 165, goldens and baselines re-recorded (signature-slot3-curomo-golive-1213).
