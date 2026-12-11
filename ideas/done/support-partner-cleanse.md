---
status: done
sim: yes
priority: low
added: 2026-11-28
---

# Support slice D: partner cleanse (sim)

Done (SIM_VERSION 138). The active hero cleanses the benched partner: `Cmd.cleanse` with `Cmd.down` held while a living bench partner exists calls the shared cleanse helpers (`freeRoot`, trap slow, `cleanseSlows`, `cleanseCc`, `cleanseOt`) on the partner, in `systems/arcade/cleanse.ts` (`castPartnerCleanse`). Without the chord, or in 1v1 / partner down, it is the plain self Cleanse (unchanged).

- Cost: a SUPPORT_CAST_TICKS (20) vulnerable cast: new `ArcadeE.supportCastUntil` makes the caster not `isFree`.
- Cooldown: shared with the common Cleanse. Both must be ready and both are stamped CLEANSE_COOLDOWN_TICKS: the caster's `cleanseReadyAt` and the slice A support pool (`startSupport`). The self Cleanse stays per character and is blocked after a partner cast.
- Event: `cleanse` gains `target` (the partner id) on a partner cast.
- Finding (statuses on a benched entity): they TICK, they do not freeze. Root, trap slow, silence and slows are absolute game-tick stamps, and the over-time pass (burning, venom, mending) visits every live entity, bench included; so a partner can come off the bench burning or rooted. Pinned in `support-cleanse.test.ts`.
- Re-record reason: Arcade entity block 27 -> 28 ints, so Arcade hashes and goldens change; Classic only the simVersion header.

Parent: [backline-support-abilities](backline-support-abilities.md).
