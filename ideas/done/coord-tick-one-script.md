---
status: done
added: 2026-12-01
sim: no
size: S
---

# Coordinator tick as one script

## Problem

Owner ask 2026-12-01: be more token efficient. The coordinator cron tick prompt is long and partly stale (it still mentions chain scripts and triage-7), and every tick spends tokens running and reading many separate commands (disk guard, pc:probe, pc:gate tick, coord:show, ledger, nightly:diagnose, ListAgents).

## Proposed fix

Replace the prompt with one script or skill (for example `pnpm coord:tick`) that runs the fixed steps and prints a 5-line summary: load, PC gate state, merges since the last tick, finished builders, launchable count. Detail only on a red or an action needed. Delete the stale prompt text and update `.claude/rules/coordinator-loop.md` rule 1 to point at it.

## Test

A tool test that feeds fake step outputs and asserts the summary is at most 5 lines and names each field; a repo test that the rules doc references no removed script (chain scripts, triage-7).

## Result (2026-12-01)

Built `pnpm coord:tick` (tools/ci/coord-tick.ts): runs the rule-1 steps (disk guard, pc:probe, pc:gate tick, coord:show, ledger unseen --ack, nightly:diagnose, pool:check --next) and prints 5 lines (load, PC and PC-gate, merges since last tick, diagnose verdict with exit 20/21/22, launchable). Red steps and diagnose actions add detail lines. Rule 1 and tick-prompt.md point at it; neither contained chain or triage-7 text at build time, a repo test now pins that. "Finished builders" is not in the summary (ListAgents stays a separate step).
