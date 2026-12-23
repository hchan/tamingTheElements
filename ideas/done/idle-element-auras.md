---
status: done
added: 2026-11-14
priority: medium
---

# Idle animation and element auras for every hero

Owner idea (2026-11-14): even when standing still, every elemental should animate, and each hero should have its own animation.

- Fire: a burning flame aura around the hero.
- Air: lightning crackling around the hero.
- Earth and water: my call. Starting points: earth sheds grit and dust, pebbles orbit, glowing cracks pulse and moss sways; water has rippling caustics, drifting droplets, a slow tide-swell shimmer and a wet sheen.
- Per hero, not just per element: a dragon breathes smoke and flexes its wings, a tree sways and drops leaves, Wispera pulses, and so on, using the per-sprite flags in `src/game/views/locomotion.ts`.

## Constraints

- Presentation only (no sim change); reduced motion keeps a calm steady pose; frame budget with 2 to 4 heroes on screen; the aura must not hide the hit box or hurt readability (the element must still read at a glance, not colour alone).
- Keep it distinct from ability auras (`ability-aura-view`) and status FX.
- Applies on the menu showcase as well (see the SD portrait rig plan) and to the 24-hero roster.

## Follow-up (2026-11-16)

Owner request: "idle life for every hero". Applies to all 24 heroes: slight rigged movement even when standing still (breathing and sway, cloth and hair) plus automated per-element ambient effects (fire glow and embers, Wispera lightning crackle while still, water ripple, air swirl, earth dust). Uses the rig (the 12 roster24 heroes need their rigs first, see hero-rigs.md) plus procedural particles and shaders (Phaser 4 particles and filters skills). Render-only, no sim change; keep it cheap on phones (cap particle counts, share emitters, skip when off-screen). Size L. GPU-suitable: no (procedural). Owner-gated: no for effects; yes for any new art. Part of the standing rigging-refinement backlog in hero-rigs.md.

Status: partly built: element idle auras in src/game/fx/idle-aura.ts and idle-aura.css (IA8, IA9); per-hero idle motion beyond the element aura unverified.

## Coverage audit (2026-11-28, idle-auras WP)

Met by code and tests (no further work):
- Per-element aura, presentation only: `idle-aura.ts` (fire, air, earth, water, void) with disjoint shape sets (`idle-aura.test.ts` "shape sets"); a new unit test pins that every element's default draws a different aura, animates with motion on and holds still under reduced motion.
- Reduced motion keeps a calm steady pose: `idle-aura.test.ts` "reduced motion does not depend on age", and e2e `idle-aura.spec.ts` "the aura holds still".
- Frame budget: tier caps and `MAX_PARTS_TOTAL`/`MAX_SEGS_TOTAL` ("tier caps"), few crisp parts e2e.
- Readability and hit box: parts stay in the expanded box, inner alpha cap, high-contrast parts, element visible in pixels (e2e), air strike flash budget.
- Distinct from ability auras and status FX: shape-set disjointness test.
- Menu showcase: `idle-aura-menu.spec.ts`, `idle-motif.spec.ts`.

Remaining follow-ups (art or rig work, not done here):
- Per-hero idle motion beyond the element aura (dragon smoke and wing flex, tree sway and leaf drop, Wispera pulse) needs per-sprite rig frames or flags in `src/game/views/locomotion.ts`; the 12 roster24 heroes need rigs first (hero-rigs.md).
- Owner look review of earth (pebbles, glowing cracks, moss) and water (caustics, droplets, wet sheen) against the starting points above; no art generated.

## IA9 re-port (2026-11-29)

IA8 flame tongues were already on main. IA9 earth halo ported onto main: `src/game/fx/idle-halo.ts` gives earth a dark, flat, normal-blend dust pall at the feet (fire, air, water, void keep the additive glow); main's amber crack edge and halo alpha pins are kept.

## Progress (2026-11-30, pool-next-merged-unmoved-sweep)

Not every slice is shipped; the "merged but idea not moved" note is a false positive.

- Closed 2026-12-22 (not built, see Outcome) slice: per-hero idle motion beyond the element aura (needs rigs) and the owner look review of earth and water.

## Progress (2026-12-01, idle-element-auras fire slice)

Fire slice re-verified, no code change needed: `idle-aura.ts` already draws the fire aura (flame tongues, embers, ash, smoke), reduced motion holds still (`idle-aura.test.ts`), and `tests/e2e/idle-aura-shots.spec.ts` screenshots a standing fire hero (passed on the PC). OPEN: other elements' look review and per-hero idle motion (needs rigs).

## Closed 2026-12-10

Element auras are built and wired (see the idle-aura-* done ideas). Per-hero idle motion (dragon smoke, tree sway, Wispera pulse) needs rigs and per-sprite flags; it is post-release and tracked by hero-rigs.

## Outcome

Shipped: aura slices on main, closed 2026-12-10 (6db5cf14aa, merge d82b8fff8f); per-hero idle motion belongs to hero-rigs.
