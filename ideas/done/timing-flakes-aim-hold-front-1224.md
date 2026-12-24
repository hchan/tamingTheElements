---
status: done
added: 2026-12-24
priority: medium
class: process
---
# Fix two timing flakes: arcade aim-turns-back and hold-front give-up

1. `tests/e2e/arcade.spec.ts` "the aim turns back east to the foe" was flaky in the last nightly (got angle -45, expected 0),
   straight after `arena.step(1, [PRIMARY, 0])`.
2. `tests/repo/e2e-hold-front.test.ts` "releases a held connection when the client gives up" uses fixed 150 ms and 100 ms sleeps
   before `expect(f.held())`; it failed once under load (held not yet 1).

Done when: both causes are found and fixed without removing or loosening any expect.

## Outcome

Both were test-side races; no `src/` change.

1. Aim: the arrow is drawn on the scene's `postupdate` (`src/game/fx/aim-view.ts`), so a manual step shows only after the
   arena draws a frame. The sim itself turns the aim to 0 on the release step (checked by a headless replay). The
   2026-12-23 trim (`393a20d16`) dropped the two-frame wait before the aim reads; `tests/e2e/arcade.spec.ts` now waits for
   drawn frames after each step. Not proven: why no frame was drawn for the 10 s poll in the nightly (a frame stall under
   load is the likely reason; no trace was kept). A dead render loop would still fail the test after this change.
2. Hold front: the count moves on socket events; `tests/repo/e2e-hold-front.test.ts` polls it (`expect.poll`) instead of
   sleeping a fixed time.
