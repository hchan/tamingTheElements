---
status: done
added: 2026-12-02
---

# pc:gate tick must not overwrite a torn status file

## Problem

`pc:gate status` already prints `RED status file UNREADABLE` for a corrupt `pc-gate-status.json` (`readStored`, tools/ci/pc-gate.ts:114-121, `unreadableLine`). But `pc:gate tick` printed the line once and then carried on with a blank state ("never run"): `decide` returned `run` (new main sha) and `writeStored` replaced the corrupt file with a fresh one. A red and its freeze held in the torn file vanished after one tick, and status then read clean.

## Proposed fix

In `tick`, when `readStored` reports `unreadable`, print the RED line plus `pc-gate: UNREADABLE state <file>: treated as not green`, and return without deciding, submitting or writing. The file stays corrupt (status keeps saying UNREADABLE) until a person fixes or deletes it.

## Test

`tests/repo/pc-gate-status-corrupt.test.ts`: tick on a truncated red/freeze file prints UNREADABLE, and the file content is unchanged afterwards. Fails without the change (the file is overwritten).
