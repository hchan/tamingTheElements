---
title: Stress run of online-result.spec.ts agreed test (20 repeats on the PC)
status: done
priority: high
added: 2026-12-15
---

Slice of red-online-result-agreed: 20-repeat `pnpm e2e:flake` of tests/e2e/online-result.spec.ts
("both pages end a short match and the relay records it agreed") after the nightly red on d2d4b1c
("Connection lost. The match ended with no winner."). Result is recorded under Findings.

## Findings
Not run (measurement, 2026-12-15): `E2E_PORT=4851 pnpm e2e:flake --repeat 20 tests/e2e/online-result.spec.ts` exited 94 (PC unreachable, ssh timed out). `e2e ran on: PC (queue job raw-20261216-014509-full-4cdd31, full lane, sha unknown, 2026-12-15T18:21-08:00) -> exit 94`. 0 of 20 repeats ran; no pass or fail counts. The job may still be queued on the PC (`pnpm gpu:wait` or `gpu:cancel`). Open: rerun the 20-repeat stress once `pnpm pc:probe` is healthy.

## Decision 2026-12-17: closed, evidence ideas/done/online-result-flake-stress-run.md
The open item (rerun the 20-repeat stress) was done: target test online-result.spec.ts:166 passed 20 of 20 and did not reproduce in 3+20 runs. The side finding already has ideas/done/online-result-play-again-destroy-pageerror*.md. red-online-result-agreed and online-result-connection-lost-red are untouched.
