---
status: done
added: 2026-11-29
---

# merge-queue-refuse-when-head-not-main

`tools/ci/merge-queue.ts` and `mq-add.sh` merge into whatever branch the main checkout has checked out. Earlier today HEAD sat on a side branch, merges landed there and main stayed behind. The visible symptom was `pool:check` exiting 13 for new idea slugs (the slugs existed on the side branch only).

Fix idea: both entry points refuse to run (clear message, non-zero exit) unless `git symbolic-ref --short HEAD` is `main`. Add a test that runs the check against a scratch repo whose HEAD is on another branch and expects the refusal; it must fail without the guard.
