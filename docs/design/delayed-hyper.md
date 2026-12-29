# Delayed hyper and team hyper (design decided 2026-12-14; live since SIM_VERSION 174)

Idea `mvc-delayed-hyper` (merged into `ideas/done/mvc-team-meter-and-dhc.md`). Source: Marvel vs Capcom, where a second
super is chained from the partner while the first still runs. Follows Tag rule 6 in FUN-DESIGN 2.31. All numbers are ESTIMATES.

Data: `src/core/data/arcade-delayed-hyper.ts`, flag `DELAYED_HYPER_ENABLED = true` (live since SIM_VERSION 174, S7).

- **Cost.** `DELAYED_HYPER_COST` = 1 bar (`SUPER_COST`) per link (D2; S1 landed 2026-12-17, replacing the 1/2/3-bar level table).
- **Window.** `DELAYED_HYPER_WINDOW_TICKS` = 50 (about 1 s at 50 Hz) after the first super starts. ESTIMATE.
- **Rule.** Pure `delayedHyperAllowed(ctx)` is true only when a super is active, inside the window, the team has a living bench
  hero, the meter covers one bar, and the bench hero is not on screen as an assist (rule 6: a delayed hyper cannot be called
  as an assist while it runs).
- **Superseded by the decisions below** (D2 replaces the 1/2/3-bar cost table with a flat 1 bar per link; D4 re-bases the window on the
  current link).
- **Live.** `arcade/delayed-hyper.ts` reads the file and `arcade/super.ts` chains on it. The sections from Context down record the
  plan as it was built, so their "dark" and "flag off" notes describe the slices before the flip.

## Context (as found 2026-12-14)
- The shared team meter ALREADY EXISTS: per team, `SimState.arcade[ARCADE_TEAM_BASE + team*stride + ArcadeT.meter]`,
  METER_BAR = 1000, METER_BARS = 3, METER_MAX = 3000 (`src/core/data/arcade.ts`), `meterLevel {team,bars}` event,
  gain/spend in src/core/sim/systems/arcade/meter.ts (96 lines). SUPER_COST = METER_BAR (1 bar).
- So "stacked levels" = bars 1..3 already stack; what is missing is spending 2 or 3 bars (level 2/3 hypers), the delayed hyper
  (chain to the bench partner) and the team hyper.
- Dark pieces landed 2026-12-10: src/core/data/arcade-delayed-hyper.ts (flag off, cost 1/2/3 bars, window 50 ticks,
  `delayedHyperAllowed`), src/core/sim/systems/arcade/delayed-hyper.ts (`delayedHyperContextOf`, `delayedHyperReady`; caller
  tracks superStartTick, no SimState field; duringAssist hard-coded false). Nothing imports either.
- SIM_VERSION = 168 (src/core/version.ts).

## Findings (step 2): super system
- One live super per team: `ArcadeT.superState` = fx entity id + 1 (0 none), src/core/sim/systems/arcade/super.ts (290 lines).
  startSuper: caster = controlledId, needs canAct, not silenced, meter >= SUPER_COST (1 bar); spends it; fx effect entity holds
  spec id in hitMask, landed hits in hp, spawnTick = start + 1 (so super start tick = spawnTick - 1: the DHC window needs NO new
  field), expireTick = end. endSuper frees fx, zeroes superState, grants after-effects, emits superEnded.
- Archetypes = SUPER_SPECS shapes beam / vortex / quake / tide (src/core/data/arcade-supers.ts, `superOf(characterId)`).
- A Super press while the team's super runs is ignored by startSuper (superState != 0); the buffered press may still start a
  back-to-back super within BUFFER_TICKS after the first ends.
- Apocalypse (live, APOCALYPSE_ENABLED true since SIM_VERSION 155): in a round-end window with a full meter, Super casts the Apocalypse instead.
- Arcade layout: ArcadeE 30 ints/entity, ArcadeT 26 ints/team (ARCADE_T), ArcadeW world; growing ARCADE_T shifts
  ARCADE_WORLD_BASE, so every Arcade hash/golden changes. Classic `arcade` is length 0 (Classic goldens unaffected).

## Findings (step 3): tag and teams
- Teams of 3 exist (tag3.test.ts). `performSwap(world,sink,team,from,to)` (src/core/sim/systems/swap.ts, 261 lines) benches
  `from`, puts `to` at `from`'s spot, writes SimState.teams TeamField.activeSlot + swapCooldownUntil (TAG_COOLDOWN_TICKS), then
  `tagEntrance` (arcade/tag.ts, 41 lines) casts the free primary entrance attack and emits tagIn.
- `tagTargets` = living teammates in roster order (so after A->B it lists A first: a DHC needs its own cyclic pick).
- Assists are live since SIM_VERSION 183; `duringAssist` is true while the team's assistant is on screen (`SimState.assist`,
  `arcade/delayed-hyper.ts`), so that hero cannot chain.

## Decisions (owner-delegated, one line each)
- D1 METER_BAR stays 1000, METER_BARS 3 (METER_MAX 3000): no rescale; Super 1, Snapback 1, Counter Swap 2, Apocalypse full keep their meaning; HUD already draws 3 bars.
- D2 Hyper level = links in one chain (1..3), never bought directly; every link costs 1 bar (SUPER_COST). The 1/2/3-bar table is dropped: 1+2 = 3 bars caps a chain at 2 links and level 3 is unpayable.
- D3 Input: a fresh Super press (rising edge, buffer.ts `pending`, press tick >= current link's start) while the team's super runs. A held Super or the primary+secondary chord never chains.
- D4 Window: 0..DELAYED_HYPER_WINDOW_TICKS (50, ESTIMATE kept) game ticks after the CURRENT link went active (`now - spawnTick[fx]`), unfrozen ticks only; a press during the freeze waits in the buffer.
- D5 Cut: running super ends at once (`superEnded`, no after-effect grant); the next living teammate in CYCLIC roster order after the caster tags in at its spot with no entrance attack, books the normal tag cooldown, casts its own race super (own freeze + invuln).
- D6 Archetypes: no new level-2/3 supers or art; each link is the incoming hero's own beam/vortex/quake/tide; any archetype may follow any. A tide link that arrives after the stun ends drops the combo: accepted, pinned by a test.
- D7 Damage: no chain multiplier; links continue the combo under comboScalePm (super floor 600 pm) and SUPER_COMBO_STUN_CAP_TICKS.
- D8 Team hyper = a 3-link chain (3v3: A->B->C for 3 bars). No simultaneous casters (one super slot per team; N slots + bench hitboxes + 3x renderer is out). 2v2 may do A->B->A (same 3 bars). A solo hero cannot chain.
- D9 No chain-count state: the meter bounds it (3 bars = 3 links; a 4th needs 1.25 life bars of refund at METER_DEAL_PM 800, impossible before the KO that ends the super).
- D10 No SimState change: meter stays `SimState.arcade` ArcadeT.meter; `SimState.teams` gets no TeamField (DHC writes activeSlot and swapCooldownUntil only via performSwap); ARCADE_T stays 26.
- D11 No new SimEventKind (audio + arch-loop tests enumerate kinds): a link emits superEnded, swapped, tagIn {entrance:0, hyper:1}, superStarted {caster, superId, chained:1}; extra fields only on the chain path.
- D12 AI: own module behind a dark knob AND DELAYED_HYPER_ENABLED; Normal/Hard chain when own super active, freeze 0, oppStun > 0, meter >= 1 bar, partnerPm > 0, combo >= a min; no observation field (observation.ts is 510 lines).
- D13 Player-facing: banner "HYPER x2" / "HYPER x3", "TEAM HYPER" when 3 different heroes cast in one chain; reuse super audio; help line only after the flip.
- D14 Apocalypse unchanged: a fresh Super press during a running super is a chain even in the Apocalypse window (apocalypseReady needs canAct).
- D15 Assists: `duringAssist` stays false until assists ship (FUN-DESIGN 2.31 rule 6); the assist work wires it.

## Chain algorithm (S3, super.ts arcadeSuperSystem start loop)
```
if (DELAYED_HYPER_ENABLED && superState(team) !== 0) {          // new branch; flag-off path untouched
  if (chainPressReady(s, team) && delayedHyperReady(world, team)) chainHyper(world, sink, team);
  continue;                                                       // startSuper/apocalypse would no-op anyway
}
chainHyper: fx = superState-1; caster = owner[fx]; to = chainTarget(world, team, caster)
  pre-check EVERYTHING on `to` first (living, not silenced, not ccHeld, ready; guard input) -> refusal changes nothing
  endSuper(world, sink, team, fx, false); performSwap(world, sink, team, caster, to, false); startSuper(world, sink, team, true)
```
startSuper gains `chained` (payload field); endSuper stays private (no delayed-hyper.ts -> super.ts import cycle).

## SIM_VERSION, goldens, balance
- S1-S4 dark: no bump; flag-off path byte-identical (performSwap/tagEntrance default params). Proof: golden + agent-snapshot suites pass unchanged.
- S7 flip DELAYED_HYPER_ENABLED: +1 (reason: delayed hyper live). Goldens: run first; expect header-only (simVersion) re-record; any other diff explained in the commit. balance:compare expect 0 deltas (AI knob off).
- S8 AI knob on: +1 (DETERMINISM: AI behaviour bumps). Arcade AI goldens, agent snapshots and balance baseline re-recorded with balance:compare deltas in the commit.
- Netcode: no new Cmd bits or state; version handshake covers it.

## Slices (order; <=3 files unless noted)
- S6 docs (sim:no, START NOW): docs/design/delayed-hyper.md (D1-D15), docs/FUN-DESIGN.md (2.5/2.31 pointer), docs/ARCHITECTURE.md (arcadeSuper line ~123, "when DELAYED_HYPER_ENABLED").
- S5 renderer (sim:no, START NOW): src/game/fx/event-fx.ts (+ its callout module if separate), test. Pure per-team counter: x2/x3/TEAM HYPER, reset on unchained superStarted and round start. Synthetic events.
- S1 data+context (sim:yes dark): src/core/data/arcade-delayed-hyper.ts (flat DELAYED_HYPER_COST = SUPER_COST, drop level), its .test.ts, src/core/sim/systems/arcade/delayed-hyper.ts (start tick from live fx, chainTarget, chainPressReady, unfrozen), delayed-hyper.test.ts. 4 FILES (2 under 100 lines + their tests; the type change must land with both tests).
- S2 swap entrance (sim:yes dark): src/core/sim/systems/swap.ts (`performSwap(..., entrance = true)`), arcade/tag.ts (skip casts when false; tagIn entrance 0 hyper 1), arcade/tag.test.ts.
- S3 wiring (sim:yes dark; needs S1+S2): arcade/super.ts (~290->330), new arcade/super-dhc.test.ts (vi.mock flag getter as apocalypse.test.ts), src/core/sim/sim-property-checks.ts (chained superStarted only in a tick with the team's superEnded).
- S4 AI (sim:yes dark; needs S3 for the match test): new src/core/agents/scripted-ai/arcade-hyper-chain.ts (knob inside, off), its test, one wire in arcade.ts pipeline (line 154, as counterSwap).
- S7 flip (sim:yes RISK ROW; night pushed; gate:commit + check:builder --pc-only): data flag true, src/core/version.ts bump, docs/DETERMINISM.md note; goldens re-record (header).
- S9 help (sim:no; after S7): src/ui/screens/guide-data.ts + its test.
- S10 proof (DONE 2026-12-23): tests/e2e/delayed-hyper-shot.spec.ts (PC e2e) drives a 3v3 three-link chain (cut, partner swap, own cut-in per link); shot docs/qa/delayed-hyper-team-chain.png. Gap: the HYPER x2 / TEAM HYPER banner has no Phaser sink yet (ideas/done/delayed-hyper-banner-sink-1223.md).
- S8 AI flip (sim:yes balance; after S7 pushed): knob on, version.ts bump, balance:record + AI goldens with reason.

## Tests (per slice)
- S1: flat cost; window 0..50 bounds; refusals (no super, assist, no bench, meter short); chainTarget cyclic (3v3 A->B->C, B->C->A; 2v2 A->B->A; skips KO'd; solo -1); held/chord press never ready; frozen tick never ready.
- S2: entrance=false casts nothing (abil cooldown/count unchanged, no projectile), tagIn entrance 0 hyper 1, cooldown booked; default path unchanged (existing tag/tag3/swap tests).
- S3 (flag mocked on): 2v2 chain spends exactly 1 bar, first super ends with no after-effect status, partner at caster's spot, superStarted chained 1 + its own freeze; refused press leaves the state hash identical (no partial chain); held Super never chains; 3v3 three links A->B->C; no 4th link from a full meter; tide link combo-drop pinned; flag off = today (press only buffers, back-to-back super after the end).
- S4: knob off -> never; knob on + sim flag off -> never; on -> presses only under D12 conditions.
- S5: counter labels x2, x3, TEAM HYPER (3 distinct), resets.
- S7/S8: full gate, golden + balance commands per the section above.

## Risks
- R1 byte-identity while dark: S2 edits performSwap (Classic too); default params; Classic + Arcade goldens must pass unchanged; determinism-reviewer.
- R2 partial chain: every check before the cut (endSuper is irreversible within the tick).
- R3 freeze: chain during a freeze would stack freezes; unfrozen-only + test.
- R4 held button: bufferedCmd reports held Super; chain reads `pending` only.
- R5 renderer same-tick order superEnded, swapped, tagIn, superStarted, hitStop (`event-fx.ts` deduper and `superId`); screenshot owed (S10).
- R6 AI knob on with sim flag off would cause buffered back-to-back supers: gate on both flags.
- R7 file-size.test.ts: observation.ts already 510 lines (do not grow); super.ts ~330 ok; arcade.ts 435 + 1 line.
- R8 scheduling: S1-S4, S7, S8 are sim rows (one sim agent; hold while the night is NOT PUSHED); version.ts conflicts with other sim work.
- R9 balance at S8 (more damage at full meter with a bench); owner pre-approved, report deltas.
- R10 assists (CLOSED, assist-chain-during-assist-1223): `delayedHyperContextOf` reads the team's `AssistT.phase` (not none means `duringAssist`), and the AI reads `a.assist.own.phase`, so no chain tags in the assistant on screen.
