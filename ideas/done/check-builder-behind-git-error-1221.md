---
status: done
added: 2026-12-21
priority: medium
class: process
---
# check:builder refuses when it cannot measure behind-main

Goal: behindMain() in tools/ci/check-builder.ts returned 0 when `git rev-list --count HEAD..main` failed, so a git error let a stale base through the exit-9 guard silently. It now returns undefined, staleBaseLine prints one line ("could not measure commits behind main (git failed); merge main and retry, or set TTE_GATE_ALLOW_STALE=1") and main() exits 9 unless TTE_GATE_ALLOW_STALE=1.

## Outcome

Pinned by tests/repo/check-builder-stale-base.test.ts (staleBaseLine(undefined) and parseBehind cases; failing on the old code).
