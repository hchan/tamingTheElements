---
status: idea
added: 2026-12-17
priority: low
sim: no
---
# rc124 requeue: queue-length condition and check:builder --pc-only

Goal: finish pc-gate-rc124-auto-requeue: only requeue when the PC queue is shorter than a constant, and apply the same rc=124 handling in check:builder --pc-only so it prints 'timeout, requeued' instead of a verdict.
Test: unit tests for both paths in tests/repo.
