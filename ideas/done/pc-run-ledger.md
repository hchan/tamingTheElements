---
status: done
added: 2026-11-30
size: S
sim: no
---
# PcRun ledger: durable, idempotent store with unseen and ack

Parent: [pc-channel-open-decisions](../brainstorm/pc-channel-open-decisions.md). Brief 2 of the PC-to-Mac plan.

## Goal
Store PcRun records in `tte-gate/pc-runs.jsonl` (git common dir, durable, not `~/claudetmp`). `upsert` by runId (re-collect is a no-op), keep the newest 500, `unseen()` lists rows without `seenAt`, `ack(runIds)` sets `seenAt` (Mac-side ack).

## Files
tools/ci/pc-run-ledger.ts (new), tests/repo/pc-run-ledger.test.ts (new). Imports the type from pc-run.ts. No package.json, docs/REPO-MAP.md or src/core/index.ts edit.

## Tests
Upserting the same runId twice leaves 1 row (fails without the change); 501 distinct runs leave 500; `ack` removes a row from `unseen()`.

## Acceptance
Test passes; `gate:commit` green; no sim claim.

## Depends-on
pc-run-record (the type).

## Findings
Plan section 3 "Store" and section 5 brief 2; the notify log lives in disposable `~/claudetmp` and is never rotated (section 1 drop h), the status file keeps only the latest sha (drop i).
