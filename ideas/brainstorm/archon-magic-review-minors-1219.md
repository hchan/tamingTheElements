---
status: idea
added: 2026-12-19
sim: no
priority: low
---
# Archon magic review minors (M6b, M7b), 2026-12-19

Minors from the M6b and M7b reviews, filed per the review-loop rule (one file, not fixed in the slices).

- DONE (magic-ai-easy-never-test-1219) M7b `src/core/agents/scripted-ai/arcade-magic-ai.test.ts`: the "Easy never casts" test passes even without the magic change (the Easy return is first); make it assert a case where Normal casts and Easy does not, on the same state.
- DONE (magic-orbs-rect-wrapped-label-1219; orbY + test in magic-orbs-view.test.ts) M6b `src/game/hud/magic-orbs-view.ts` `orbRect`: assumes at most two chip rows; when the health label wraps the chip rows can sit lower and overlap the orbs. Derive the orb y from the live chip block (or test the wrapped-label case).
- M6b: real-game screenshot of the orbs is owed at M11 go-live (the flag is dark until then).
- M7b `src/core/agents/scripted-ai/arcade-magic-ai.test.ts`: the "Easy never casts" test passes even without the magic change (the Easy return is first); make it assert a case where Normal casts and Easy does not, on the same state.
