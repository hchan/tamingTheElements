---
status: done
added: 2026-12-15
priority: high
---

# argv-reject-last-three

gate-fast.ts, mq-runner.ts and relay-conformance/run.ts now reject unknown flags (exit 2 plus a usage line); the argv-unknown-flag ratchet baseline is empty. Test: tests/repo/argv-reject-last-three.test.ts.
