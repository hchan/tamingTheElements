---
status: done
added: 2026-12-01
---
# Scout format docs match the parser

sim: no, size: S

`scout:check` (tools/ci/scout-format.ts, shared parser) flags a `## slug` brief with no `pool:check exit N` line, but coordinator-loop.md rule 8.3 never says that line is required.

- files: .claude/rules/coordinator-loop.md, tests/repo/scout-format-docs.test.ts
- goal: list the exact parser field keys (FIELD_KEYS) and the required `pool:check exit N` line in rule 8.3.
- test: the field names in rule 8.3 equal FIELD_KEYS (fails on drift).
- acceptance: test green, fails with the doc change reverted.
