---
status: done
added: 2026-11-29
sim: yes | size: small | blocked-by: support-partner-cleanse, support-partner-target-helper, support-bench-heal
priority: medium
---

# Cleanse the bench partner in a 2v2 support slice

Statuses, DoT, stun, snag and cooldowns all keep ticking on a benched 2v2 entity, so cleansing the bench partner is worthwhile. Slice D of [support-partner-cleanse](../done/support-partner-cleanse.md) should allow a benched target.

## Evidence (planner note, 2026-11-29, not verified by a running test)

- Bench is `EntityFlag.benched` (state.ts, set in swap.ts and match.ts, cleared on tag-in). No status wipe on swap, tag or death.
- Status expiry (ccWard, dazed, iced, downed, silenced, root/snag, slows) loops all entity ids with an absolute expiry tick and no flag check, so it ticks.
- DoT (burn, venom, bleed) in arcade/over-time.ts guards only alive, not dead and hp > 0; a benched hero can take DoT damage and be KO'd.
- Stun (arcade/stun.ts) and snag/root (arcade/snag.ts) use absolute ticks with the same guard, so they tick. Cooldowns are stored as absolute tick stamps (abilities.ts), so they run down while benched; the swap cooldown likewise.
- Frozen debuffs (debuffs.ts) tick for all ids.
- Only movement, rest-heal (benched only), terrain layout and super (ends if the caster is benched) treat bench specially.

## Implication

The helpers cleansableCount, cleanseOt, cleanseCc and freeRoot need no bench handling and no guard blocks them on a benched id. Add a test per status type that cleansing a benched partner works. Blocked by the support slices (see [support-partner-target-helper](../done/support-partner-target-helper.md), [support-bench-heal](../brainstorm/support-bench-heal.md)).

## Done (2026-12-09)

Tests added in support-cleanse.test.ts for the benched partner: root (existing), burning (existing), venom, trap slow, Ice Blast slow (speed restored), silence; stun, daze and ccWard are left alone (not cleansable). Bleed is not cleansable by design (CLEANSABLE is burning and venom). No bug found, no sim change.
