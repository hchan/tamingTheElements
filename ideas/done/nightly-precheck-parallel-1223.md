---
status: done
priority: high
added: 2026-12-23
---

# Nightly e2e submits to the PC before the Mac precheck

## Problem

On tip-target nights `tools/ci/nightly-e2e.ts` ran the Mac `gate:commit` precheck (about 15.6 min) before queueing the PC e2e job, so the run was about 46% wait.

## Proposed fix

Queue the detached PC job first; the precheck then runs while it is queued. A red precheck cancels the job once (`--pc-cancel <id>`) and records not-run; a retest on a moved tip replaces the job. All status and ledger writes are kept. The PC may spend time on a sha that later fails the precheck (accepted by the owner).

## Test

tests/repo/nightly-e2e-cli.test.ts: order `router, install, gate`; a red gate gives `router, install, gate, cancel` with exactly one cancel and a not-run record.

## Outcome

Done in tools/ci/nightly-e2e.ts; proven by tests/repo/nightly-e2e-cli.test.ts.
