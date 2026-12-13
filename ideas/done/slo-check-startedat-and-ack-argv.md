---
status: done
added: 2026-12-13
priority: medium
---

# slo:check startedAt validation and --ack argv

Fixed in tools/ci/slo-check.ts: an unparseable `startedAt` in nightly-status.json or rest/nightly-status.json is recorded as an unreadable input
(slo-inputs warn) and never reaches `evaluate` as NaN; `--ack` rejects a stage or note starting with `--` with usage exit 2 before writing the acks file.
Tests: tests/repo/slo-check-startedat-ack-argv.test.ts.
