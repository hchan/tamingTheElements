---
status: done
added: 2026-12-13
priority: medium
---

# team-weakness-args low per-test timeouts

tests/repo/team-weakness-args.test.ts set per-test timeouts of 60000 and 120000 ms, below the global 240 s, which
tests/repo/no-low-test-timeouts.test.ts reports. The four overrides were removed so the global timeout applies.
