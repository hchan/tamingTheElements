---
status: idea
added: 2026-12-19
sim: no
priority: low
---
# Archon magic review minors (M6b, M7b), 2026-12-19

Minors from the M6b and M7b reviews, filed per the review-loop rule (one file, not fixed in the slices).

- M7b `src/core/agents/scripted-ai/arcade-magic-ai.test.ts`: the "Easy never casts" test passes even without the magic change (the Easy return is first); make it assert a case where Normal casts and Easy does not, on the same state.
- M6b: real-game screenshot of the orbs is owed at M11 go-live (the flag is dark until then).
