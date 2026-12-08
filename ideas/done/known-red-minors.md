---
status: done
added: 2026-11-30
---

# known-red minors

`tools/ci/nightly-e2e.ts:186`: the collect wiring that writes the close proposal only on a green run has no test of its own. Add one (green run writes the proposal, red run does not).
