---
status: done
added: 2026-12-21
priority: high
---

# e2e 30 min: trim tests/e2e/online-result.spec.ts

Goal: cut the spec's wall time by 15% or more (nightly e2e under 30 min). Earlier trims (1ef4674ce, 599aa1e81) already merged. Each test pays a two-page lobby setup (about 25 s) and the chat test runs a 1500-tick match; plan: fold "Play again" into the first test (second match inside the same test) and shorten the chat match, keeping every assertion.

## Outcome

Kept. Folded "Play again starts a second agreed match" into the first test (second match on the same two pages, all assertions kept) and shortened the chat match from 1500 to 800 ticks (chat assertions all work in the ended view). Measured on the PC, same spec, passed counts and wall time of the playwright run (not estimates):

- BEFORE (7 tests): 7 passed, 6.1 min. Per test: 30.2, 60, 37.2, 36.5, 33.7, 33.1, 126 s (chat). e2e ran on: PC (job 20261221-122949-short-3c5e8f, short lane, 2026-12-21T04:40-08:00) -> exit 99 (sha unknown, all passed).
- AFTER 1 (6 tests): 6 passed, 4.9 min (merged test 1.2 m, chat 1.6 m). e2e ran on: PC (job 20261221-124102-short-2af926, short lane, 2026-12-21T04:46-08:00) -> exit 99 (sha unknown, all passed).
- AFTER 2: 6 passed, 4.6 min (merged test 1.1 m, chat 1.3 m). e2e ran on: PC (job 20261221-124644-short-b4a198, short lane, 2026-12-21T04:52-08:00) -> exit 99 (sha unknown, all passed).

Mean after 4.75 min vs 6.1 min before: about 22% under. `--fresh` is not on main, so ran with TTE_E2E_VIA_QUEUE=0.
