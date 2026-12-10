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
