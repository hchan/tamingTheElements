---
status: in-progress
added: 2026-11-12
sim: yes (Arcade ability data, SIM_VERSION bump; goldens/balance) | size: small | blocked-by: ability-usage-metrics
---

# Fire Heal heals 8% of life once per 40 s

From docs/ABILITY-AUDIT.md finding 8. Fiara's Fire Heal gives +10 HP (of 130) on a 40 s cooldown: Fiara is 32% Classic, 45% Arcade. Try a heal scaled to Arcade life (a pm of max HP) and a shorter cooldown, and measure with ability-usage-metrics first. SIM_VERSION bump in Arcade.

## Findings (2026-11-28, measurement only, no src/core edits)

Run: `tsx tools/sim/ability-usage.ts --ruleset arcade --seeds 2 --roster released` (46 Fiara matches, 224596 ticks).

- Fire Heal: 75 casts, 1.00 casts/min (cooldown allows 1.5/min), 1.6 casts per match, castShare 1.7%, verdict "rare". Fiara's slot 1 Fireball is 98% of casts ("overused").
- Heal size: `heal: 10` is flat (abilities-b.ts, status.ts `applyHeal` = heal x healMult). Arcade Fiara life is 130 x 5140/1000 = 668 HP, so one cast heals 1.5% of life (with `withOverTime`, half now and half as Mend, breakable). The idea text "8%" holds only for Classic 130 HP.
- Comparator: Umbrel Mycelium Mend (heal 8, 30 s) casts 1.03/min, the same shape, so low use is cooldown plus AI timing, not Fiara-specific.
- Fire Heal gives 0 damage and 0 uptime by design; the value is HP, which this tool does not measure. Next measure step: log HP restored per match (read-only hook in the tool) and Fiara win rate with the heal removed.

### Ranked proposals (all sim-changing, need SIM_VERSION bump in Arcade, golden and balance re-record; not done)
1. Arcade heal as a per-mille of max HP (`healPm: 80` of 668 = 53 HP) with cooldown unchanged; smallest change, matches the idea title.
2. Same plus cooldown 40 s to 25 s (about 2.4 casts/min if the AI follows).
3. Scale heal by `ARCADE_RACE_NUMBERS` hpPm (heal x hpPm/1000 = 51 HP): no new field, but every Arcade heal scales (Umbrel too).
4. Leave Fire Heal; buff Fiara's hpPm or damagePm instead (5140/1450). Cheapest, no new mechanism.
Gate each by `pnpm balance:compare` (Fiara Arcade 45% toward 50%) and `ability:gates`.
