---
status: done
added: 2026-11-12
---

# Light / medium / heavy attacks

Source of the idea: Street Fighter II / Marvel vs Capcom. SFII's six buttons trade strength for speed. Give each hero a quick weak poke, a normal hit and a slow heavy (hold or second button), with different startup, damage, hitstun and cooldown. Needs a design section in FUN-DESIGN before sim work.

## Progress (2026-11-29)

Built:
- Hit strength tiers exist in the sim (`HitStrength` light/medium/heavy/super in `src/core/data/arcade.ts`): derived from base damage (light under 15, medium 15-29, heavy 30+, melee one tier up, per-ability `HIT_STRENGTH_OVERRIDE`). The tier drives hit-stop (4/6/8/10), stun (12/16/20/26), knockback and hit sound gain (FUN-DESIGN 2.1-2.3; `src/game/audio/arcade-cues.ts`).
- Per-hero kits already trade speed for power by ability and cooldown; Charge (2.17) and the weather charge (2.14) are separate mechanics, not attack tiers.
- View helper `src/game/hud/hit-tier-label.ts` (`hitTierWord`, `hitTierLine`): the tier's word for tooltips. Not yet wired into a tooltip.

Missing: the player does not choose a tier; no hold-to-charge or second attack button; startup frames and per-tier cooldown are not modelled; no FUN-DESIGN section for it.

Ranked remaining slices:
1. Design section in FUN-DESIGN (input scheme, per-tier startup/damage/stun/cooldown numbers). Docs only.
2. Wire `hitTierLine` into `slotTip` for ability slots (view only in `src/game/hud`; needs `hitStrengthFor` exported from `src/core/index.ts`, an append-only export; action-bar-tips.ts is near a shared file, one agent at a time).
3. Hold indicator view (a bar on the action box while held), view only once the sim exposes a hold counter.
4. Input: hold-to-heavy command bit and buffer. TOUCHES src/core (input, SIM_VERSION, goldens).
5. Sim: per-tier startup, damage multiplier, cooldown. TOUCHES src/core, goldens, balance baseline.
6. AI use of tiers. TOUCHES src/core/agents.
