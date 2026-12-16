---
status: done
priority: high
size: S
added: 2026-12-16
---

# e2e-runs test fails under TZ=UTC

GitHub Actions runs 49732215064 and 49738310521 failed (Pages not deployed). Cause: tests/repo/e2e-runs.test.ts `expect(rows[2]).not.toMatch(/3:00/)`
matched the start time "23:00" in the row when the zone is UTC. Fix: anchor the assertion on column spaces (`/\s~?3:00\s/`).
Verified under TZ=UTC, America/Los_Angeles and Asia/Tokyo. Other `\d:\d\d` assertions in tests/repo match formats, not values, so they are zone-independent.
