---
status: done
added: 2026-12-13
---
# nightly:submit defaults to the important tier

A bare `nightly:submit` started the full 835-test run. The default tier is now `important`; the full suite needs `--tier full`. `submit-retry` still inherits the stored tier. Test: `tests/repo/nightly-e2e-default-tier.test.ts`.
