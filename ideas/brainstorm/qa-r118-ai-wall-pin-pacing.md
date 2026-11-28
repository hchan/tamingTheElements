---
status: idea
added: 2026-11-27
---

# QA r118 N1: AI pins the player at a wall, player gets stunned

From qa-r118-findings (medium). After about tick 100 the AI closes in and pins a player who only holds toward the foe at a wall; repeated STUN badges in most fire, water and air shots. Cyclonius and Curomo (vs Lavax) kite instead. Start spacing is wide (about 900 px apart in Tour stage 1, `tour-2.png`) with a long walk before contact.

Ideas to test (sim-affecting, so Opus plans first): closer opening spacing; a short wall-escape or back-off rule in the AI; check the stun window against a held direction. Balance and goldens are touched, so measure with `pnpm balance:compare` before recording anything.
