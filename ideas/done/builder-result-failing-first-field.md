---
status: done
priority: medium
added: 2026-12-15
---

# builder:result failing-first field

Builders repeatedly finished without confirming that their new test failed before the change (B1, V1, e2e-flake). The report format asks for the line, but `builder:result` does not carry it, so a missing confirmation is invisible to the coordinator.

## Plan
- `builder:result --failing-first <test id> yes|no|n/a "<reason>"` writes a `failing first:` line (seventh, after `status hash`; older 5/6-line files still parse).
- Omitting the flag writes `failing first: MISSING` and prints a warning (exit unchanged, so old callers keep working); a bad verdict or a `no`/`n/a` without a reason exits 2.
- One line in .claude/agents/wp-implementer.md step 10.
- Test: tests/repo/builder-result-failing-first.test.ts.
