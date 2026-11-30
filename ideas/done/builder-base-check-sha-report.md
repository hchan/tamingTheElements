---
status: done
added: 2026-11-30
size: S
---

# base:check --fix: report both shas, fail on mismatch

Goal: builders reported HEAD != main while claiming fresh; base:check --fix must prove it.
Files: tools/ci/base-check.ts and its test.
After the reset, print both `git rev-parse HEAD` and `git rev-parse main`, and exit non-zero with a loud message when they differ.
Test: unit test with a stubbed git runner where HEAD differs from main after the reset expects a non-zero exit; fails before.
Acceptance: output always carries both shas; a mismatch exits non-zero.
