---
status: done
added: 2026-12-13
priority: medium
---

# Character details shows "Unknown character" when the save fails to load

`src/ui/screens/character-details.ts` turned a load failure into null, so the screen said "Unknown character" as if the hero did not exist.
Fixed to mirror the garrison: a `LoadFailure` (or a rejected load) shows "Could not load your heroes. Try again." with Retry and Back;
a truly unknown slug still shows "Unknown character". Covered by a DOM test with a rejecting load.
