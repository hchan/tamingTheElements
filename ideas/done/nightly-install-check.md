---
status: done
added: 2026-12-02
---

# nightly:install --check fails when a defined launchd job is not loaded; render disk-guard

## Problem

A defined launchd job could be unloaded without anyone noticing.

## Proposed fix

nightly-install --check exits 2 and names unloaded labels (read-only); the installer also renders disk-guard.

## Test

Covered by the commit that added the check.
