---
status: in-progress
priority: medium
added: 2026-12-24
sim: no
size: S
class: bug
---

# e2e-help-flag-submits-full-run-1224

Goal: `pnpm e2e --help` does not print help. The router hands the token to Playwright, cannot count tests, picks the full lane and submits a whole browser run to the PC (happened 2026-12-24).

1. `--help` and `-h` (also after `--`) print a short usage and exit 0, before any lock, probe, snapshot or submission, for every router script entry.
2. A flag that neither the router nor Playwright (or the flake tool) knows is refused with exit 98 and nothing is submitted.

Files: `tools/ci/e2e-route.ts`, a new small module beside it, `docs/TESTING.md`.

Test: unit tests of the router's argument handling that fail without the change and assert that nothing is submitted. No real e2e run.

Acceptance: help and unknown flags submit nothing; every flag used by `package.json`, docs, `.claude/` and `tools/` still passes.
