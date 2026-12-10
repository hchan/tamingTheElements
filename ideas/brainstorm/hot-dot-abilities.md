---
status: idea
added: 2026-11-14
priority: medium
---

# New abilities: heal over time (HoT) and damage over time (DoT)

Owner idea (2026-11-14): create new abilities, including HoT (heal over time) and DoT (damage over time).

- DoT examples by element: fire burn/ignite (ticks, may spread or be doused by water), water poison/rot or drowning drip, earth bleeding thorns or bramble, air bleed/static shock. Each needs a clear tick rate, duration, stacking rule (refresh vs stack, with a cap) and a cleanse interaction (see the existing cleanse system).
- HoT examples: a regrowth/spring/ember-warmth style heal that ticks for a few seconds, interruptible by damage or not (decide), usable on self and, in 2v2, on the tag partner.
- Fit the 24-hero roster and the melee/ranged split: DoT suits ranged zoners, HoT suits sustain melee, and every new ability needs a counter.
- Sim change (Arcade only, new SIM_VERSION, goldens and balance baselines re-recorded with a stated reason); deterministic integers and ticks only, no randomness outside seeded sfc32. Status icons and tick numbers must read without colour alone, with reduced-motion-safe FX (`status-fx-view`).
- Check the existing status-effect and Snag/root code first and reuse it; follow the add-ability skill. Queue behind other sim-changing work (only one sim agent at a time).

Status: core over-time shipped (withOverTime burning/venom/mending, ab55b06c, d9b11be5); remaining: more per-element DoT/HoT abilities for the 24 roster. (triaged 2026-11-27)

## Remaining

Slice done: fire-blast now rides burning (OT_RIDERS, flag withOverTime only, no golden moved). Second slice (hot-dot-bleed-kind-slice): bleed (status 21, OtKind.bleed, 1 HP x stacks per 25 ticks, 100 ticks, cap 3, cleansable) built dark: rock-pellet rider behind BLEED_ENABLED (default false). Third slice (hot-dot-static-kind-slice): static (air shock, status 22, 2 per 20 ticks for 80, refresh not stack) built dark: static-mote rider behind STATIC_ENABLED (default false). Bleed and static are built dark. Fourth slice (hot-dot-hot-rider-slice): mending rider on steal-health (heals its attacker) built dark behind HOT_ENABLED (default false). Fifth slice (hot-dot-tag-partner-mending-slice): dark HOT_PARTNER_ENABLED sends the mending to a more hurt tag partner. Still open: turning bleed, static and the HoT rider on (balance), tag-partner mending, hero opt-in and balance.
Slice done (flag-on hit-to-rider wiring is now tested: hot-dot-rider-wiring-test-slice): fire-blast now rides burning (OT_RIDERS, flag withOverTime only, no golden moved). Second slice (hot-dot-bleed-kind-slice): bleed (status 21, OtKind.bleed, 1 HP x stacks per 25 ticks, 100 ticks, cap 3, cleansable) built dark: rock-pellet rider behind BLEED_ENABLED (default false). Third slice (hot-dot-static-kind-slice): static (air shock, status 22, 2 per 20 ticks for 80, refresh not stack) built dark: static-mote rider behind STATIC_ENABLED (default false). Bleed and static are built dark. Fifth slice (hot-dot-tag-partner-mending-slice): dark HOT_PARTNER_ENABLED sends the mending to a more hurt tag partner. Still open: turning bleed and static on (balance), HoT abilities for sustain melee, tag-partner mending, hero opt-in and balance.

Measurement (hot-dot-bleed-static-measure-slice, 2026-12-10, measurement not estimate): balance:compare arcade, Normal AI (aiLevel 3, the tournament default), 1v1 `--roster full` (24 heroes, 16 seeds) and `--team-size 2` (8 seeds). The tournament never sets withOverTime, so it was forced on locally (reverted) for all three runs: control (withOverTime only), +BLEED_ENABLED, +STATIC_ENABLED. Deltas below are vs the control, which isolates the flag. The control itself already moves the committed baseline (1v1 lavax +10.1pp, ouroth +7.4pp, sindarosa +5.4pp; 2v2 glimmaw +15.7pp, lavax +9.3pp, quarrak -8.7pp), so burning/venom riders are the larger balance question and 2v2 (8 seeds) is noisy.
- Bleed (rock-pellet): 1v1 rokcore +7.3pp (44.6% to 51.9%), every other hero within 1.1pp of control; treenoc falls to 39.1% (below 40%; control 40.2%); range 39.1-64.9%, outside 40-60: abyssor, lavax, ouroth, treenoc, wispera (control: abyssor, lavax, ouroth). 2v2 max move vs control 2.2pp, all heroes 42.4-59.2%. Verdict NO-GO (1v1 not all 24 in 40-60%, rokcore +7.3pp).
- Static (static-mote): 1v1 zephra +3.0pp, every other hero within 1.1pp; no new hero outside 40-60 beyond the control's three. 2v2 zephra +13.6pp (44.6% to 58.2%) and pax +10.9pp (50.5% to 61.4%), pax outside 40-60; with 8 seeds this is partly noise, but it exceeds 5.0pp. Verdict NO-GO on 2v2 (1v1 alone would be GO). Re-measure 2v2 with more seeds before retuning.
- Both flags stay default false. No retune done.
