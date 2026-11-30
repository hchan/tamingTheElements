---
status: done
added: 2026-11-30
---

# Unit test for tools/sim/super-timing.ts

`superTiming` (the headless super timing probe) has no test. Add `tests/repo/super-timing.test.ts`: `superTiming('fiara','rokcore',0)` has first >= 0, hits > 0 and by20 <= by30 <= by60 <= by90 <= total <= 100; a huge gap (2000) gives first -1 and total 0. Read-only, about 300 ticks per call.
