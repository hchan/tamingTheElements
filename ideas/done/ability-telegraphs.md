---
status: done
added: 2026-11-12
---

# Show the danger zone of big abilities

Follow-up from ability-audit (static graphics pass, docs/ABILITY-AUDIT.md). Ground Shock and Hurricane hit a 240x240 box but draw 80x80 art; Entangling Vines and Steal Health reach 360 and 240 px from 80 px art; Crimson Fire's box (80x40) is larger than its see-through sprite. Add a faint telegraph (ring or line at the true box, during the 250 ms delay) and make dark sprites (Chaos Orb, Crimson Fire, Adrenaline, Strangling Branches) brighter. View only, no sim change; verify with real-game screenshots on each floor.

## Progress

- Slice 1 (done, renderer only): `src/game/fx/danger-view.ts` + `danger-zone.ts` outline every live melee box at its true hit size (dashed black and white pair with corner brackets, so never colour alone; a short pulse at the cast, steady under reduced motion). The sim hits one tick after a cast, so this marks the zone while it is live, not before it. Tests: `danger-zone.test.ts`, `tests/e2e/danger-zone.spec.ts`.
- Slice 2 (done, renderer only): Chaos Bolt and Chaos Orb get an ash-violet halo through `SPRITE_BOOST` (`projectile-view.ts`), lifting the darkest sprites off the void floor; headless screenshots of the boss casting both read clearly and stay muted. Crimson Fire and Strangling Branches already had boosts (c63e847f); the Adrenaline aura already exists in `ability-aura.ts`.
- Open: a true wind-up before the hit needs a sim delay (SIM_VERSION bump); screenshots of the boosted sprites on the other floors (only the void floor was shot).

Status: slices 1-2 shipped (danger-view.ts, Chaos halo); open: sim wind-up delay (SIM_VERSION bump) and halo screenshots on other floors (triaged 2026-11-27)

Progress (2026-11-28, ideas hygiene): 58e399448 shipped slices 1-2 (danger outline, Chaos halo). Remains: sim wind-up delay (SIM_VERSION bump), halo screenshots on non-void floors.

Progress (2026-11-28, chaos-halo-floors): shot the Eternal Void casting Chaos Bolt and Orb against fire, water, earth and air heroes (`tests/e2e/chaos-halo-floors-shot.spec.ts`, long gate, 4 passed on the PC; shots in the run's `.scratch/chaos-halo/chaos-{bolt,orb}-{floor}.png`). Verdict: readable on water and air (violet disc and halo stand out on the blue-grey floors); acceptable but dim on fire and earth (dark brown floors, the small ~40 px bolt is the weakest; the halo helps but it is the least contrast of the four). No floor is unreadable, no change made. Owed: a P2 entry for this spec in tools/ci/test-tiers.json (shared, not edited).

## Coverage audit

Progress (2026-11-28, telegraph-coverage-audit): `src/game/fx/ability-telegraph-coverage.test.ts` enumerates every ability of all 26 heroes shipped (14 legacy + 12 roster-24; the other 12 roster heroes do not exist in data yet) and requires a view-side telegraph or an ALLOWLIST reason; new abilities fail it until classified. Result: 51 abilities.
- Telegraphed (view entry, live melee outline in `danger-view.ts`): all 18 melee abilities (ice-shock, hurricane, ground-shock, entangling-vines, strangling-branches, steal-health, ember-bite, hoof-crash, kelp-lash, forge-gore, abyss-flash, tusk-gore, bristle-stomp, wyrm-coil, scorch-breath, tentacle-lash, stoop, talon-rake; the exact set is the `melee` kind).
- Allowlisted, projectiles (sprite is the cue): 24 abilities.
- Allowlisted, self buffs and heals (aura view): 9 abilities.
- Gaps (allowlisted but weak, no cast cue): chaos-orb, boulder-roll (large and slow projectiles), crimson-fire (box larger than its see-through sprite).
- Gap for every melee ability: the outline appears when the hit lands, never before. forge-gore (600 ms recovery) and Hurricane/Ground Shock (240x240) are the worst; a true wind-up needs a sim delay (SIM_VERSION bump), still open.
- Note: ice-blast is kind `debuff` with a 60x60 box and is allowlisted as a projectile; check it is not a melee-like area.

## Follow-ups

(2026-11-28, ice-blast coverage) `src/game/fx/ice-blast-view-coverage.test.ts` pins the Ice Blast view mapping (debuff projectile sprite, `iceSheet` effect sprite, hostile SLOW chip). It is a projectile with a 60x60 box, not a melee-like area, so no danger outline applies; this closes the ice-blast note above. Open: the allowlist reasons for chaos-orb and boulder-roll in `ability-telegraph-coverage.test.ts` still say "GAP, no cast cue" and should be refreshed now that those cues exist.

(2026-11-28, telegraph-allowlist-refresh) Refreshed the chaos-orb and boulder-roll reasons in `ability-telegraph-coverage.test.ts` (cast cues: chaos-orb-cue.ts, quarrak-fx.ts, both wired in ability-aura-view.ts) and added a CAST_CUE map: an allowlisted ability with a cue must say so and may not say "no cast cue", so stale entries fail. Only crimson-fire remains a GAP.

Done 2026-11-29 (stale sweep): static telegraph shipped (danger-zone.ts); only the sim wind-up remains, tracked by melee-windup-telegraph-sim.md.
