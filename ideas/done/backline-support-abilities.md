---
status: done
added: 2026-11-14
---

# Support abilities for the backline (heal, boost, cleanse)

Owner idea (2026-11-14): abilities that heal, boost or cleanse the backline (the benched tag partner in 2v2).

- Heal: restore HP to the benched partner (instant or as a HoT, see [hot-dot-abilities](../brainstorm/hot-dot-abilities.md)); a bench regen aura.
- Boost: buff the partner for their next entry (damage, speed, shield on tag-in), or pre-charge their super.
- Cleanse: remove DoTs, roots and slows from the partner so they enter clean (see the cleanse system).
- Design questions: cost to the caster (cooldown, a brief vulnerable cast), whether it targets the active partner too, how it interacts with tag-swap timing and the assist system, and anti-turtling limits so the bench cannot out-heal all damage.
- Fits support-style heroes in the 24-hero roster; 1v1 needs a sensible fallback (self-only version or disabled).
- Sim change (Arcade only, SIM_VERSION bump, goldens and baselines re-recorded with a stated reason); deterministic integers only. HUD must show the buff on the bench portrait, readable without colour alone. Queue behind other sim work, and plan it together with the HoT/DoT plan since they share status code.

## Findings and design (slice 1, 2026-11-28, no sim edits)

What the code does today (read, not changed):
- **Bench state:** `EntityFlag.benched` on the partner; `systems/rest.ts` heals a benched character `REST_HEAL_PM` (3 pm of max HP) every `REST_HEAL_EVERY` (10 ticks) up to `restCap`, then stops its timer (`expireTick = 0`). `performSwap` (`systems/swap.ts`) halves the gap to `restCap` on the outgoing hero, so the cap is "red life". Benched heroes have no input, cast nothing and take no hits: every support effect must be cast by the ACTIVE hero (or be a passive of the bench slot), never by the benched one.
- **Entry hook:** `systems/arcade/tag.ts tagEntrance` is the single place a partner enters (also the KO auto-swap, 60-tick invuln vs 20). A "next entry" boost reads a per-character field there.
- **Status code to reuse:** over-time (`systems/arcade/over-time.ts`, `OtKind` burning/venom/mending, mending = 2 HP / 50 ticks for 250 ticks, `heal: true`; venom scales heals down by a per-mille) is the HoT; `cleanse.ts` already clears roots, slows, silence, burning, venom through `cleansableCount`/`cleanseOt`/`cleanseCc`. A partner-targeted cleanse is the same helpers called with the partner id (whether statuses tick down on a benched entity is to be checked in slice D).
- **Cast plumbing:** abilities cast via `castSelf`/`castMelee`/`fire` on the controlled hero (`controlledId`); a heal that targets "the partner" needs a `partnerId(team)` helper, which does not exist (swap.ts holds the pairing logic).
- **Team scale:** 2v2 life is already scaled (`arcade-numbers.ts` 2v2 round-length scale), so heal amounts must be a per-mille of the PARTNER's max HP, not absolute.

Design decisions (proposed, owner autoapprove in force):
1. **Targeting:** support abilities target the bench partner only; the active hero keeps the existing self HoT/heal. 1v1 and no living bench partner: refused with the cooldown refunded, and the AI never picks it. No self fallback, so no balance leak into 1v1.
2. **Heal:** instant part plus `mending` on the partner (reuse OT), a per-mille of partner max HP, and it may raise HP only up to `restCap` (the red-life ceiling is the anti-turtling rule). No extra bench regen aura: it would stack with `REST_HEAL_PM` and let the bench out-heal damage.
3. **Boost:** per-character `tagBoostUntil` + kind (damage per-mille, speed, or shield for N ticks after `tagEntrance`), one at a time, expires 500 ticks after cast if the partner never enters, consumed on entry.
4. **Cleanse partner:** the existing cleanse helpers on the partner, cost = a vulnerable cast (caster `isFree`, 20-tick recovery) and a cooldown shared with the common Cleanse.
5. **Anti-turtling:** support casts share ONE per-team cooldown pool (suggest 400 ticks), not castable while stunned or rooted, heals halved when the partner is above 70% HP. All numbers are estimates until a `sim:match` tournament measures them.
6. **HUD:** bench portrait gets a shape-coded icon plus a number per effect (heart, arrow, drop), so colour is not the only cue; reduced-motion static.

Sliced follow-ups (in ideas/brainstorm/; sim ones queue behind the single sim claim, bump SIM_VERSION, goldens/baselines re-recorded with a stated reason):
- [support-partner-target-helper](support-partner-target-helper.md)
- [support-bench-heal](../done/support-bench-heal.md)
- [support-entry-boost](support-entry-boost-slice.md)
- [support-partner-cleanse](support-partner-cleanse.md)
- [support-bench-hud](../in-progress/support-bench-hud.md)
- 2026-12-10: AI flag ARCADE_AI_BENCH_HEAL_ON measured at 64 seeds 2v2: GO, max move -2.8pp (sindarosa), see [bench-heal-ai-64seed-measure](bench-heal-ai-64seed-measure.md).
