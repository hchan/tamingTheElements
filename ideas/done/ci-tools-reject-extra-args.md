---
status: done
added: 2026-12-13
priority: medium
---
# CI tools reject extra arguments

idea-claim, fallback-log, owed-reruns, e2e-red-inbox and detect-tick now exit 2 with a usage line on an unknown flag or stray positional (no-argument tools reuse `rejectArgs`). Test: tests/repo/ci-tools-extra-args.test.ts.
