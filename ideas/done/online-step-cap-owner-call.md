---
status: done
added: 2026-11-28
priority: low
sim: no
size: S
---

# online-step-cap-owner-call

**Goal:** Owner call on raising the online step cap.

**Why:** The cap bounds catch-up steps in online play; raising it trades latency recovery against hitching.

**Acceptance:** Record the owner's decision and number in the idea; if raised, a constant in one module and a test pin it.

## Findings (2026-11-28)

- The cap is `MAX_STEPS_PER_FRAME = 5` in `src/game/loop/fixed-step-driver.ts`, shared by offline and online (Arena builds one `FixedStepDriver` for both; online adds its own `catchUp.repay` per tick). Already pinned by `fixed-step-battle-speed.test.ts` ("5-step cap").
- 5 steps = 100 ms per frame, so the driver recovers from frames down to 10 fps; a longer stall drops the remainder (counted) and the 250 ms clamp applies anyway.

## Decision (owner autonomy, 2026-11-28)

Keep 5. Raising it lets one slow frame run more sim work and hitch harder, and online latency recovery is handled by the lockstep/rollback catch-up, not this cap. Revisit only if live-match logs show dropped-remainder frames. No code change; the existing test is the pin.

## What shipped

Decision recorded, cap kept at 5, no code change.
