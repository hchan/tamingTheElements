---
status: done
added: 2026-12-02
---

# slo:check reads a corrupt acks or detect-runs file silently

## Problem

tools/ci/slo-check.ts reports a corrupt nightly-status.json, lane state, merge lock and git log as a `slo-inputs` warn, but two inputs still go through the unchecked `readJson`: `tte-gate/slo-acks.json` (a torn file reads as `{}`, so every ack silently vanishes and the next `--ack` overwrites the file) and `tte-gate/detect-runs.json` (a torn file reads as "never ran", worded as a missing file, with no `slo-inputs` finding and no stderr line). A silent check counts as red.

## Proposed fix

Read both with `readJsonChecked` so an existing but unparsable file adds a `slo-inputs: <file> unreadable` warn finding, and print one stderr line per unreadable input naming the file.

## Test

tests/repo/slo-check.test.ts: corrupt slo-acks.json and corrupt detect-runs.json each give a `slo-inputs ... unreadable` finding, exit >= 30, and a stderr line naming the file; fails on main.
