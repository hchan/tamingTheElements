---
status: done
added: 2026-11-28
sim: no | size: S
---

# View-only cast cues for Chaos Orb and Boulder Roll

Goal: the coverage audit in [ability-telegraphs](../brainstorm/ability-telegraphs.md) leaves Chaos Orb and Boulder Roll without a clear cast cue (the caster gives no sign before the effect appears; the Chaos halo only helps once the projectile exists). Add a short, view-only cue at cast start for each: a violet gather flash on the caster hand for Chaos Orb, a dust and ground-crack puff at the caster feet for Boulder Roll. Respect reduced motion, no sim change, no new sim events (derive from the existing cast event).

Files (renderer only; the existing cue module under `src/game/fx/`, e.g. `ability-aura-view.ts`, and `src/game/audio/cast-sounds.ts` for a matching sound): a small pure cue-spec function plus its unit test.

Acceptance: unit test pins the cue per ability and the reduced-motion skip; headless Versus screenshots of each cast on two floors, readable; `gate:fast` green.
