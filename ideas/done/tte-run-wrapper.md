---
status: done
added: 2026-12-02
---

# tte-run.sh wrapper: start/end beats and external timeout for every launchd job

## Problem

A launchd job that hangs or never starts leaves no trace, so red detection is silent.

## Proposed fix

`tools/ci/launchd/tte-run.sh --label L --timeout SEC -- cmd...` writes a start beat and an end beat to
`<git common dir>/tte-gate/beats/<label>.json`, runs the command in its own process group, kills the group on
timeout (TERM, KILL after 10 s, exit 124) and passes the exit code through. `tools/ci/beats.ts` reads the beats.
Wiring into nightly-install and the plists is a later WP.

## Test

`tests/repo/tte-run.test.ts`: exit pass-through, both beats on success, group killed on timeout.
