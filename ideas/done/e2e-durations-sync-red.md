---
status: done
added: 2026-12-10
sim: no
priority: high
---
# e2e-durations-sync-red

Refreshed tools/ci/e2e-durations.json with `e2e:durations -- --sync-src --write`: added bench-heal-pip-shot and board-demo-shot specs, trap-art srcTests 3 -> 4.
The tests/repo/touched-specs.test.ts count check was red on main ba5c64d because specs were added without a sync.
