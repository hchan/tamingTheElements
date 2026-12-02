---
status: idea
added: 2026-12-02
source: coordinator 0815
sim: no
size: S
---

# Stale PC gate verdict must raise an alarm line

## Problem
9+ tests/repo files were red on main for hours while the PC gate's last pass stayed on stale f0b6a9c; they were found by chance.

## Evidence
Red files: reduce-motion-source-guard, tools-ci-headers, test-tiers, docs-ideas-links, no-dom-imports-in-tests, touched-specs, bake-source-pin, nightly-push-stale, versus-keys-hint-min-text-css. Found in a builder's full run and a check:builder --pc-only run; `pc:gate status` showed "queue place running".

## Proposed fix
Investigate why the hourly PC gate produced no verdict on a newer main, and make a long-running or never-collected gate job surface as a RED/STALE alarm line in pc-gate-notify.log after N hours. Detection matters as much as remediation.

## Test
Unit test for the staleness alarm threshold: below N hours no alarm, at or above N hours a STALE line.
