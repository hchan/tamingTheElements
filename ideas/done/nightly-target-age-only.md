---
status: done
added: 2026-12-01
---

# Nightly target: drop the 60-behind cap, age-only limit

## Problem

Main gets about 70 merges per hour (measured 2026-12-01), so the newest PC-gate green is more than 60 commits behind within about 1.5 h. `LAST_GREEN_MAX_BEHIND = 60` rejected nearly every green, the nightly fell back to main's tip with a Mac precheck, and that precheck failed two nights.

## Proposed fix

`chooseTarget` in `tools/ci/nightly-target.ts` no longer rejects on commits behind; the only limit is age (`LAST_GREEN_MAX_AGE_MS`, now 6 h, was 24 h). Still required: ancestor of main, age known, not last night's sha (skip), `TTE_NIGHTLY_TARGET=tip` override. `commitsBehind` stays in the reason text, e.g. `newest PC-gate green, fresh (N behind)`. `docs/OPTIMISTIC-CI.md` updated.

## Test

`tests/repo/nightly-target.test.ts`: a green 111 behind and 1.5 h old is chosen; one 7 h old is not; unknown distance is accepted.
