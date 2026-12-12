---
status: idea
added: 2026-11-13
priority: medium
---

# Echo slot 3: Resonance Chime (trap, air)

Part of [action-bar-rethink-hero-kits](action-bar-rethink-hero-kits.md); design row in [docs/design/signature-traps.md](../../docs/design/signature-traps.md).
Sim implementation, after the Charge/Dash sim work lands. Needs a SIM_VERSION bump, re-recorded goldens and baselines with a stated reason.

- **Behaviour:** A hanging bone chime: stepped near, it rings and deals 14, then rings again 50 ticks later in a bigger radius (14 more). The second ring shows a ripple first.
- **Builds on:** Gust (two-stage). Cooldown 500 ticks, duration 150 ticks after arming.
- **Counterplay:** Leave the radius in the ripple window; Guard the second ring
- **Sim hook:** Fire Bomb style fuse run twice: a `stage` counter on the trap, second radius 1.5x.
- **View:** reuse the Gust painter in `src/game/fx/trap-paint.ts`, then a dedicated painter with cast, idle, trigger, death and a reduced-motion static pose; one Web Audio synth cue.
- **Done when:** data row, sim rules plus tests, AI usage rule and an ability-usage coverage test, Help/Guide text, balance pass.

- 2026-12-10 progress: dark slice built (RESONANCE_CHIME_ENABLED=false, stage 2 via armAt -1, TRAP_CHIME_DEF, tests in trap-chime.test.ts); see [done twin](../done/signature-slot3-echo-dark.md). Remaining: view painter and ripple cue, AI usage rule, Help text, balance, enable with SIM_VERSION bump.
- 2026-12-10 progress: AI ring-2 escape built dark (ARCADE_AI_CHIME_ESCAPE_ON=false, TrapView.ringIn); see [done slice](../done/echo-chime-ai-ring2-escape.md). Shell rule in arcade-ai-knobs still with another builder.
- 2026-12-10 progress: AI plant rule built dark (ARCADE_AI_CHIME_ON=false, chimePlantWanted in arcade-chime.ts); see [done slice](../done/echo-chime-ai-plant-rule.md).
- **Progress (2026-12-10):** Resonance Chime balance measured with all three flags on: NO-GO against the 5pp gate. Echo +6.2pp in 1v1 (16 seeds) and +6.0pp in 2v2 (64 seeds) with partner Quarrak +9.3pp; escape AI off is worse (Echo +8.7 / +7.3) ([echo-resonance-chime-balance-measure](../done/echo-resonance-chime-balance-measure.md)). Still to do: retune the chime damage or cooldown and re-measure, then flag flip with SIM_VERSION bump and goldens, view painter, Help text.
- 2026-12-11 progress: ripple cue done (CUES.chimeRipple and ChimeRippleWatch in src/game/audio/arcade-cues.ts, optional chimeTraps provider on addArcadeLayer; silent while the flag is off). The live feed is not wired: the render view cannot tell stage 2 (armIn is 0 for both), only observation TrapView.ringIn can, so a core view field is still needed. Painter, Help text, balance and flag flip stay open. See [done slice](../done/signature-slot3-echo-ripple-cue.md).

- Progress (2026-12-11, echo-chime-view-dark): the render view now carries `RenderArcade.trapRing` (ticks to the second ring, else -1) and `mountArcadeAudio` feeds the ripple cue from it; still dark behind RESONANCE_CHIME_ENABLED=false. See [done](../done/echo-chime-render-ring-field.md).
- 2026-12-11 progress: view painter done dark (`src/game/fx/resonance-chime-paint.ts`, hooked in trap-paint.ts behind RESONANCE_CHIME_ENABLED); see [done](../done/echo-resonance-chime-painter.md). Remaining: view feed (ringIn, ring-2 moment), Help text, balance retune, flag flip.
- 2026-12-11 progress: Guide text is built (`SIGNATURE_TRAP_TEXT` in src/core/data/text-ids.ts, src/ui/screens/guide-data.ts, done idea [signature-trap-guide-text](../done/signature-trap-guide-text.md)); of the Help text item only counterplay wording ([signature-trap-guide-counterplay](../done/signature-trap-guide-counterplay.md)) and the flag exports ([trap-flags-core-export](trap-flags-core-export.md)) remain. Help text wiring done (2026-12-12): Guide and HUD trap flags read RESONANCE_CHIME_ENABLED and CHIME_OWNER ([echo-chime-help-wiring](../done/echo-chime-help-wiring.md)); flag stays off.

- Refresh 2026-12-12: verified shipped, dark: painter (painter hooked in `paintTrap` (src/game/fx/trap-paint.ts) with resonance-chime-paint.ts, [echo-resonance-chime-painter](../done/echo-resonance-chime-painter.md)), ring feed ([echo-chime-render-ring-field](../done/echo-chime-render-ring-field.md)), ripple cue, AI plant rule ([echo-chime-ai-plant-rule](../done/echo-chime-ai-plant-rule.md)) and ring-2 escape ([echo-chime-ai-ring2-escape](../done/echo-chime-ai-ring2-escape.md), match tests [ai-shell-chime-match-tests](../done/ai-shell-chime-match-tests.md)), Guide text in `SIGNATURE_TRAP_TEXT` (src/core/data/text-ids.ts, [signature-trap-guide-text](../done/signature-trap-guide-text.md)), Help wiring ([echo-chime-help-wiring](../done/echo-chime-help-wiring.md)). Stale: the view feed, painter, AI rule and Help items. Open: the chime damage/cooldown retune and re-measure (the only measurement, [echo-resonance-chime-balance-measure](../done/echo-resonance-chime-balance-measure.md), is NO-GO, Echo +6.2pp; no later measure found), then the flag flip with SIM_VERSION bump and goldens.

- Remaining (verified 2026-12-12): flip the flag with a SIM_VERSION bump (src/core/version.ts:477, now 157) and re-recorded goldens/baselines (reason stated in the commit); core flag still false (src/core/data/arcade-traps.ts:253 RESONANCE_CHIME_ENABLED, ARCADE_AI_CHIME_ON and ARCADE_AI_CHIME_ESCAPE_ON false) is the flag flip, held by the sim hold, preceded by the chime damage/cooldown retune and re-measure (only measure, echo-resonance-chime-balance-measure, is NO-GO +6.2pp). Done with evidence: painter hooked at trap-paint.ts:276, ring feed (trapRing, view.ts:293), ripple cue, AI plant and escape rules, Guide text, Help via chime flag (signature-traps.ts:27).
- 2026-12-12 progress (echo-chime-retune-sweep): best candidate c3, `CHIME_DAMAGE` 14 -> 10 (src/core/data/arcade-traps.ts:255) and `CHIME_COOLDOWN_TICKS` 500 -> 700 (arcade-traps.ts:259): GO-marginal. Measurement: 1v1 Echo +3.0pp (16 seeds; single-knob c1 +4.3, c2 +4.6), 2v2 64 seeds Echo +1.4pp, partner Quarrak +5.0pp (exactly at the 5pp bar), no stalemates or timeouts. 2v2 for the single-knob candidates dropped to save time. See [sweep record](../done/echo-chime-retune-sweep-2026-12-12.md).
