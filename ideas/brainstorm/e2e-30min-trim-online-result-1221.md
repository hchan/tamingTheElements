---
status: idea
added: 2026-12-21
priority: high
---

# e2e 30 min: trim tests/e2e/online-result.spec.ts

Goal: cut the spec's wall time by 15% or more (nightly e2e under 30 min). Earlier trims (1ef4674ce, 599aa1e81) already merged. Each test pays a two-page lobby setup (about 25 s) and the chat test runs a 1500-tick match; plan: fold "Play again" into the first test (second match inside the same test) and shorten the chat match, keeping every assertion.

## Outcome

Open.
