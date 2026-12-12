---
status: done
added: 2026-12-11
priority: high
sim: no
---
# Merge ratchet missed bad ideas files at e1a7a37

Main went red at e1a7a37 (ideas/done/redmain-gpu-client-review.md empty `status:`, dangling link) and froze the queue overnight.

Cause: a0c5361da (the idea moved to done) came in through 3b3822257 (22:14) while the no-laptop-gates switch was on. `postMergeMode` returned `skip`, and `postMergeSteps('skip', ...)` returned only `pnpm typecheck`, so the RATCHET_TESTS_BY_PATH ideas ratchets added in a578dff47 (they live only in `cheapCheckSteps`) never ran. ~/claudetmp/mq-runner.log shows "typecheck only (no-laptop-gates) pass" for both that merge and e1a7a37.

Fix: skip mode keeps the typecheck and also runs the ratchets for changed ideas/ and docs/ paths (text-only tests, about 2.5 s). Pin: tests/repo/merge-queue-skip-ideas-ratchet.test.ts. Touches tools/ci/merge-queue-pure.ts (frozen until after the 02:00 push).
