---
status: done
added: 2026-12-08
sim: no
size: S
priority: medium
---

# FakeRelay self-test

Goal: direct unit test for `src/testing/net/fake-relay.ts` (relay of SETUP/BATCH/PAUSE, PING/PONG, swallowed frames, seeded jitter, stall, duplicate).

Shipped: `src/testing/net/fake-relay.test.ts` (6 cases: relay byte-identical, PING/PONG, swallowed HASH/RESULT, seeded jitter order, stall release, duplicate).
