---
status: done
added: 2026-12-27
priority: medium
class: bug
---
# Earth stage floor patches are easy to see without high contrast

On the earth stage the square floor patches almost vanish into the ground at normal contrast (seen in real-game pictures, 1280x720,
2026-12-27, all eight sky phases, light/dark flag on). The fire stage's patches are obvious, with a clear edge and a symbol; high contrast mode also shows
the earth ones well. A player cannot use or avoid what they cannot see.

- Goal: the earth patches read at a glance at normal contrast, in the same muted, painted look as the fire ones (no neon, no flat cartoon outlines).
- Test: a contrast check of the earth patch edge against the earth floor that fails on the old values; fire, water and air unchanged.
- Acceptance: before and after pictures of the earth stage, 1v1, normal contrast; high contrast unchanged. Drawing only, no rule changes.

## Outcome

Confirmed with the light/dark flag off, 1v1. The squares are two different things:

- Earth rock patches (block shots and movement of non-earth heroes, give cover from a non-earth Fire Bomb; earth heroes pass). Those on a
  start spot drew a nearly invisible flat scree; they are now a flat rubble bed on a dark ragged stain with a rune. The boulders elsewhere
  already read and are unchanged.
- Earth element gems (small pickups for earth heroes: boulder pierce, stone skin or quake step). The tan square now sits on a dark bed with a
  dark halo and a bone-pale rim, in high contrast too.

Fire, water and air drawing is unchanged (pinned by hashes). Test: `tests/repo/earth-patch-contrast.test.ts` (fails on the old start-spot
patches and the old gem).
