---
status: done
added: 2026-12-15
priority: medium
---

# Pin the it.skip reason-title rule

tests/oracle/oracle-absent.test.ts is the only test file without an assertion (an it.skip placeholder). tests/repo/no-focused-tests.test.ts now
flags an unconditional skip with an empty or generic title (under 20 characters or under 4 words), accepts a reason title, and lists
assertion-less test files with this one as the single allowlisted entry.
