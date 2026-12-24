---
status: done
added: 2026-12-24
sim: no
size: S
class: visual
priority: high
---

# Mote Swarm look (Wispera's minion, slice S2)

## Problem

Wispera's Mote Swarm rules are in (dark), but the live swarm paints nothing of its own, so a player could not tell where it is, whose it is or how long it has left. Parent: [archon-adept-minion-foundation](../brainstorm/archon-adept-minion-foundation.md).

## Proposed fix

A painter of its own: a cloud of small drifting motes round the swarm's spot (the sim already moves the spot after the foe). The orbit is drawn, a pure function of the tick and the trap slot; a still pose with reduced motion. Remaining life and team read by shape, not colour alone. `MINIONS_ENABLED` stays false.

## Test

`src/game/fx/mote-swarm-paint.test.ts`, `trap-life-pips.test.ts`.

## Outcome

Built: `src/game/fx/mote-swarm-paint.ts` (cloud of dark-rimmed motes, a pure function of the tick and the swarm's spot; far motes drawn by the trap painter behind the fighters, near motes by `trap-life-pips.ts` in front) and a tag above the cloud with five life pips: round pips on a rail for your own swarm, barbed diamonds for the foe's. Reduced motion holds a still pose; the pips still show the life. The minion HUD pip is a column of dots. `MINIONS_ENABLED` is still false.

The first screenshot run showed every mote hidden behind the foe once the swarm arrived, hence the front layer. Real-game shots (PC, minions switched on in the served bundle for that run only): `.scratch/shots/swarm-own-fresh.png`, `swarm-own-expiring.png`, `swarm-own-arming.png`, `swarm-foe-armed.png`, `swarm-reduced-fresh.png`.

Open: the "Familiar" trap word is renamed in slice S3; no e2e spec is committed while the ability is switched off.
