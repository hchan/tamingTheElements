---
status: done
added: 2026-12-10
sim: no
priority: high
---

# pc:gate: a job the server reports as "unknown" blocks every gate run

Found 2026-12-10 (coordinator tick): pending job `raw-20261211-010117-unit-6cc16a` on a stale sha stayed pending 137 min. The PC was up and idle, but `pc:gate tick` and `pc:gate submit --force` both stop at `superseded check failed, job stays pending (server reports unrecognised state "unknown" 3 polls in a row; treating it as lost)`, so no gate ever ran on main.

Cause (tools/ci/pc-gate.ts, cancel-stale branch, the `catch` after `d.queue.poll`): the lost-job error from tools/gpu-queue/client-pure.ts (`unknownStateMessage`) is treated like a transient poll failure, so the job is never recorded not-run and never superseded.

Fix: in the catch, when the error is the unknown-state/lost one, record the stored job as not-run (as for a job the server no longer lists), write the stored state, and continue so the tick resubmits on main. Other poll errors keep the current behaviour.

Test: a pc-gate unit test with a fake queue whose poll throws the unknown-state error; it must fail without the change (tick leaves the job pending) and pass with it (state not-run, new submit on main).

Files: tools/ci/pc-gate.ts, its existing test file, tools/gpu-queue/client-pure.ts (export an `isUnknownStateError` helper only if needed).

Result (2026-12-10): pc-gate.ts catches the unknown-state error (new `isUnknownStateError` in tools/gpu-queue/client-pure.ts), records the job not-run and resubmits on main in the same tick. Test in tests/repo/pc-gate-never-cancel-running.test.ts fails without the change (submitted 0) and passes with it; other poll errors still leave the job pending.
