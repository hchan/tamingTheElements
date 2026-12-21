---
status: idea
added: 2026-12-20
size: S
priority: medium
sim: no
class: process
---

# Risk-branch PC gate: run eslint and affected repo tests locally first

Measured 2026-12-20: two risk-branch PC gates (a739932, a820) went red on lint and repo guards that a local eslint of changed files plus affected repo tests would catch in about a minute. Make check:builder --pc-only run that precheck before submitting, and print failing test names on red. Test: a tests/repo case where the precheck fails and no PC job is submitted.
