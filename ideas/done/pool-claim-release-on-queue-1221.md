---
status: done
added: 2026-12-21
priority: high
---
# Queued branch's file claims must not block follow-up builders

Goal: a finished builder's branch sitting in the (about 8 h deep) merge queue still held its `--files` claim, so follow-up builders on the same files got exit 23 and the coordinator released claims by hand (twice in 20 min on 2026-12-21).

## Outcome
Done. `pool:check` exit 23 (file overlap) now ignores a claim whose branch or subject wp-id is a live row in `mq.queue` (not yet finished in `mq-runner.log`): `tools/ci/pool-queued-slugs.ts` feeds `overlapHolders` in `tools/ci/pool-lock-verdict.ts`. Chosen over releasing at enqueue because it is smaller and does not lose the claim if the row is later dropped (the claim returns when the row leaves the queue). Shared files and the sim slot stay held until the branch lands: those are real ordering hazards (two queued rows editing REPO-MAP or sim data and goldens), whereas a plain file overlap only costs a `git merge main` for the later row, which queues behind the earlier one. Test: `tests/repo/pool-overlap-ignores-queued.test.ts`.
