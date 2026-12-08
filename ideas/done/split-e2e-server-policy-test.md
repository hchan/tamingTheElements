---
status: done
added: 2026-12-08
sim: no
size: S
---

# Split e2e-server policy tests

Move the three pure policy describe blocks of tests/repo/e2e-server.test.ts into tests/repo/e2e-server-policy.test.ts; keep the fake-vite supervisor suite in the old file. Done: 24 its before, 8 + 16 after; both files under 250 lines.
