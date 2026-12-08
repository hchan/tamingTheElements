---
status: done
added: 2026-12-02
---

# Nightly e2e runs the important tier

## Problem

The nightly e2e runs the whole suite; the owner wants about 2 h.

## Proposed fix

`nightly-e2e.ts submit|submit-retry --tier full|important|rest` passes that tier's spec paths (e2e-nightly-set.ts) to the router
(`--full --pc-detach <files>`; the router already forwards positional spec files to the PC job). The tier is recorded on the status and history rows
(absent = full). Default stays the full suite. S6 wires `--tier important` into the launchd install.

## Test

tests/repo/nightly-e2e-tier.test.ts.
