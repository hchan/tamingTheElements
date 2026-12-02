---
status: done
added: 2026-12-02
---

# The job client never sends --detach or --kind to ctl.py

## Problem

ctl.py submit-raw accepts `--detach` and `--kind` (RAM accounting, flake no-reuse, reaper exemption) but `submitRaw` never sent them.

## Proposed fix

`submitRaw(..., force, opts {detach, kind})` appends `--detach` and `--kind <kind>`. e2e-route-remote passes kind flake / e2e-short / e2e-full, force for flake, detach when `--detach`; pc-gate-real passes kind gate. ctl.py unchanged (deployed already has the flags; an older server would reject them, run `pnpm gpu:setup` to redeploy).

## Test

tests/repo/gpu-client-review.test.ts: "submitRaw detach and kind".
