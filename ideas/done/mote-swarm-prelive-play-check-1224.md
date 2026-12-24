---
status: done
added: 2026-12-24
sim: no
size: S
class: visual
priority: medium
---

# Mote Swarm pre-live play check

## Goal

Play Wispera's Mote Swarm in a real browser with both switches on (`MINIONS_ENABLED`, `ARCADE_AI_STRIKE_MINION_ON`) in a throwaway state, find defects and fix the display ones. So far it was judged only from stills against Pax. Parent: [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md). The switches stay off.

## Files

`src/game/fx/mote-swarm-paint.ts`, `src/game/fx/trap-fx.ts` and their tests.

## Test

A failing-first unit test beside each fix.

## Acceptance

Cast, hunt, touch, expiry, Cleanse at full reach, the enemy's swarm, readability on four element stages and against small, large and tall heroes (reduced motion and high contrast too), the 2v2 refusal and motion over successive ticks are each recorded as seen, fixed or not reproduced; tests to change at go-live are listed.

## Outcome

Played on the PC with both switches on (throwaway state, three runs). Both switches are off again.

Real-game shots (PC): `.scratch/shots/mote-prelive-hunt.png`, `mote-prelive-ending.png`, `mote-prelive-water-calm.png`, `mote-prelive-earth.png`, `mote-prelive-2v2-refused.png`.

- Cast, hunt, touch, expiry: seen. Box "0/1" then a 13 s cooldown; tithe 4; "Your Mote Swarm is loose."; one damage and one heal about every 14 ticks; thins; gone after its life with "Your Mote Swarm ran out."; a press on cooldown does nothing.
- Enemy swarm: seen. Barbed-diamond tag, "Foe Mote Swarm (arming)", "Enemy Mote Swarm is loose."; the AI casts it. Cleanse scattered it from a 20 px gap and not from 30 or 40 px (reach 24 px).
- Readability (fire, water, earth, air; small, large, flying heroes; reduced motion and high contrast): fixed. Round pale beads with stick tails read as bubbles and reached about 93 px from the centre, past the 52 px touch reach. Now ragged dark-rimmed darts inside the reach (`src/game/fx/mote-swarm-paint.test.ts`).
- 2v2 with the partner's trap live: seen, confusing. Box says "Mote Swarm full" but is not greyed, and the press is silent.
- Motion over successive ticks: seen, the cloud travels and tumbles.

Left for other owners:

- Announcer: the Cleanse that scatters a swarm also says "You cleansed, nothing was on you."
- Trap view: a scattered or expired swarm just vanishes, with no effect; the arming label is hard to read over other overlays.
- Action bar: the team-cap refusal needs a disabled state and a spoken line.
- Look: behind a large hero the far motes are hidden, so only the near ones show (the tag still reads).

To change at go-live (8 tests in 4 files fail with the switches on):

- `src/game/app/mote-swarm-words.test.ts`: the 5 tests under "Mote Swarm words while it is switched off".
- `src/game/platform/ability-text.test.ts`: "the Trap card line is true for every hero" expects the old signature list.
- `src/ui/screens/guide-data.test.ts`: add `wispera` to the live Trap card rows.
- `src/ui/screens/guide.dom.test.ts`: add "Mote Swarm" to the Trap card list.

Expected sim, golden and dark-flag pins (SIM_VERSION, goldens, both baselines): `arcade-minions.test.ts`, `trap-minion-area.test.ts`, `arcade-kit-usage.test.ts`, `tests/repo/` `minion-foundation-dark`, `action-bar-design-claims`, `signature-traps-doc-flags`, `docs-claims-batch-11-1218`, `docs-claims-batch-12-1218`, and `docs/design/` `dark-flags.md`, `signature-traps.md`, `action-bar-hero-kits.md`, `archon-magic.md`.
