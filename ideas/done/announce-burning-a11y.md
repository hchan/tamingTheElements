---
status: done
added: 2026-12-12
priority: medium
---

# Screen-reader announcer: say when your fighter starts burning

`src/game/a11y/announcer.ts` says nothing on burning (live since SIM_VERSION 159). On an `otPulse` event with `heal: 0` and the burning kind on the player's own fighter, announce "You are burning." at low importance under its own key (the 6 s repeat window prevents flooding). Check whether the event's `status` is an OtKind (`src/core/data/arcade.ts:476`) or a StatusId. Test in `announcer-gaps.test.ts`: own-side line, silence for the foe and for heal pulses. Nothing under src/core changes.
