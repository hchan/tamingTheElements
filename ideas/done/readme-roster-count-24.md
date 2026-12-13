---
status: done
added: 2026-12-12
priority: medium
---

# README and GAME-DESIGN: roster count is 24, not 12

README.md:16 says "12 playable races" and docs/GAME-DESIGN.md:31 says "14 entries: 12 playable races". All 12 roster-24 heroes are released (`RELEASED_ROSTER24`, src/core/data/release.ts) and tests/repo/all-supers.test.ts asserts 24 playable heroes.

- **Files:** README.md, docs/GAME-DESIGN.md, new tests/repo/roster-count-doc.test.ts
- **Goal:** README says 24 playable heroes; GAME-DESIGN says 26 entries (24 playable plus the boss and the Dummy), keeping the legacy parity note limited to the original 12. Do not touch docs/BALANCE.md (sim:match defaults to the legacy 12) or the tools/sim comments; list both in the report.
- **Test:** count released, non-void entries in `CHARACTERS` and assert README and GAME-DESIGN state that number.
- **Acceptance:** the test fails on current docs and passes after the edit; no src/core edits; player-facing text avoids Classic, Arcade, ruleset, Capture.
