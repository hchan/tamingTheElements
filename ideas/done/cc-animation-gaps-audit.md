---
status: done
merge: 7c1043401
added: 2026-11-29
---

# CC animation gaps audit (status | sim source | current look | gap | size)

Re-audit of the presentation side of [crowd-control-animations](../done/crowd-control-animations.md), read-only, no sim change. It refreshes [docs/CC-ANIMATION-AUDIT.md](../../docs/CC-ANIMATION-AUDIT.md) (2026-11-28, before the renderer slices landed) against main after [cc-animations-hard-cc-bodies](../done/cc-animations-hard-cc-bodies.md), [cc-animations-dot-hot-overlays](../done/cc-animations-dot-hot-overlays.md) and [cc-pose-wiring](../done/cc-pose-wiring.md). Sim source is `StatusId` in `src/core/sim/systems/status.ts:15-31`; looks live in `src/game/fx` (`cc-fx*.ts`, `cc-view.ts`, `status-fx.ts`, `status-dot-view.ts`, `status-ring.ts`) and the pose layer `views/cc-pose.ts`. Sizes: S = under 100 LOC, M = 100-250, L = needs sim.

| Status | Sim source | Current look | Gap | Size |
| --- | --- | --- | --- | --- |
| adrenaline (1), fireDance (2), rockArmour (3), translucent (4) | `status.ts` buffs | `STATUS_LOOKS` loop plus expiry burst | none | - |
| tornado / freeze (5) | `status.ts` | CC `locked` pose, ring | none | - |
| iceBlast slow (6), superSlow (9) | `status.ts` | CC `drag` gait, ring | none | - |
| superSpeed (7) | `status.ts` | ring, loop | none | - |
| superArmour (8) | `status.ts` | stronger guard shell (dot-hot slice) | no ring; shell shape only | S |
| dazed (10) | `arcade/cc.ts` | ring, orbiting motes, sway | none known; verified 2026-11-29, shot `cc-dazed` (two yellow motes orbit, ring at feet, no hero tint) | S |
| iced (11) | `arcade/cc.ts` | frost crust, frozen pose, crack release | none known; verified 2026-11-29, shot `cc-iced` (frost crust and blue-grey hero tint; release not shot) | S |
| downed (12) | `arcade/cc.ts` | fall, lie, rise | none known; verified 2026-11-29, shot `cc-iced` (frost crust and blue-grey hero tint; release not shot) | S |
| silenced (13) | `arcade/cc.ts` | muffled mark over head (hero not held) | cue is small; no audio cue; shot `cc-silenced` 2026-11-29: no-entry mark over the head, hero faintly pale, no other tint | S |
| ccWard (14) | `arcade/cc.ts` | hidden by design | players cannot see diminishing returns or immunity | S |
| kindled (15) | `arcade/cc.ts` | caster cue coded, unreachable: `sim/view.ts:415` hides it | expose in view, see [kindled-prime-view-exposure](../brainstorm/kindled-prime-view-exposure.md) | S |
| thorns (16) | `status.ts` | loop (dot-hot slice) | none known | - |
| wound (17) | `arcade/wound.ts` | bleed mark | none known | - |
| burning (18), venom (19), mending (20) | `arcade/over-time.ts` | overlays plus HUD chips | not yet tied to [idle-element-auras](../brainstorm/idle-element-auras.md) flame style | S |
| Snag root (`rootUntil`) | `snag.ts` | rope, snared pose, release | none | - |
| mire (`trapSlowUntil`) | `trap.ts` | `mired` gait | none | - |
| knockback (`kbSpeed`) | sim | `flung` | none | - |
| 21+ (reserved) / new CC (blind, entomb, soak, gust) | not in sim | nothing | needs sim statuses first, diminishing returns | L |

## Findings

- Every existing status now has a distinct in-world look except the hidden pair (14, 15). The one real presentation gap is the kindled prime cue, blocked by a view-exposure line, not by art.
- The remaining owed items are verification: real-game screenshots for dazed, iced, downed, silenced (visual-work rule) and a check that the pose layer wires hero sprite tint on each. Done 2026-11-29 (PC run, `tests/e2e/cc-fx-shot.spec.ts`, 7 passed): `cc-dazed`, `cc-iced`, `cc-downed`, `cc-silenced`, `cc-downed-rise-mid` viewed against `cc-baseline`; only iced carries a visible hero tint, the other poses use shape or overlay cues. No new defect.
- The big open slice is the sim half (new CC abilities), which queues behind other sim work.
