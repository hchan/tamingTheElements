---
status: done
added: 2026-11-14
---

# Crowd-control animations (dazed, snagged, iced, ...) and matching abilities

Owner idea (2026-11-14): the opponent needs a visible animation when dazed, snagged, iced and so on, and we should create the corresponding abilities.

- Audit the status effects that already exist in the sim (stun/daze, Snag root, freeze/ice, slow, burn, knockdown, ...) and what each looks like today; list the ones with no distinct animation.
- Per-status animation per hero (presentation only): dazed = swaying head with orbiting stars or motes, snagged = rope/vines wrapping and straining, iced = frost crust with a frozen pose and cracking on release, slowed = heavy drag, burning = flame licks (see [idle-element-auras](../brainstorm/idle-element-auras.md)), plus new ones below. A clear start, hold and release beat for each so players read what happened and when it ends. Not colour alone; reduced-motion keeps a static icon pose.
- New abilities to cause the missing states (sim change, Arcade only), for example: air daze/gust stun, water freeze or soak (slows, extra damage from lightning), earth root/entomb, fire blind/smoulder. Each with duration, cooldown, counter, cleanse interaction and diminishing returns so nobody gets chain-locked.
- Coordinate with [hot-dot-abilities](../brainstorm/hot-dot-abilities.md) and [backline-support-abilities](../brainstorm/backline-support-abilities.md) (shared status code and cleanse), [backward-walk-animation](../brainstorm/backward-walk-animation.md) and the locomotion/pose-layer hooks.
- Sim part queues behind other sim work (one sim agent at a time); the animation part can ship first for statuses that already exist.

Status: animation audit and new CC abilities not confirmed shipped; sim part queues behind other sim work (triaged 2026-11-27)

Audit done 2026-11-28: [docs/CC-ANIMATION-AUDIT.md](../../docs/CC-ANIMATION-AUDIT.md). Renderer slices: [cc-animations-hard-cc-bodies](../done/cc-animations-hard-cc-bodies.md), [cc-animations-dot-hot-overlays](../done/cc-animations-dot-hot-overlays.md). New CC abilities (sim) still open.

## Progress (2026-11-29)

Moved back to brainstorm (stale sweep): renderer slices are done ([cc-animations-hard-cc-bodies](../done/cc-animations-hard-cc-bodies.md), [cc-animations-dot-hot-overlays](../done/cc-animations-dot-hot-overlays.md)); the OPEN slice is the new CC abilities (sim, Arcade), which queue behind other sim work, and no agent holds it.
- OPEN slice: new crowd-control abilities (daze/gust, freeze/soak, root/entomb, blind) with diminishing returns
- Gap table refreshed 2026-11-29: [cc-animation-gaps-audit](../brainstorm/cc-animation-gaps-audit.md)

## Result (2026-11-29)

Result: the animation half is shipped and now verified in the real game. Specs `tests/e2e/cc-fx-shot.spec.ts` and `tests/e2e/cc-fx.spec.ts` ran 12/12 green on the PC and the iced, downed, silenced and dazed screenshots were viewed: iced = frost crust over the hero, downed = body lying with ground scuff and dust, silenced = struck-through ring over the head, dazed = orbiting motes (reads, but faint against the arena). The sim half (new CC abilities with diminishing returns) is split out as [cc-new-abilities-sim](../brainstorm/cc-new-abilities-sim.md) and still queues behind other sim work.
