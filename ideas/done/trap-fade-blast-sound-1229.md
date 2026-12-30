---
status: done
added: 2026-12-29
priority: medium
size: small
sim: no
class: bug
---

# A trap that only faded away played the blast sound

## Goal

Stone Husk crumbling, Gnarlroot withering, a Dust Devil or Mote Swarm running out and a Lava Crack pool cooling hurt nobody, yet each played the trap's blast pop. Only a dried-up Puddle was silent.

## Outcome

Those endings are silent. A trap that bursts on its timer (bomb, spike, gust, Lava Crack itself) and a broken one still pop. Test: `src/game/audio/trap-fade-cue.test.ts`. Sound only, so no screenshot; not listened to in a real game.
