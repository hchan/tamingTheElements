---
status: done
added: 2026-11-30
size: S
---

# Pure titleForRating for ladder rank titles

Step 3 of [ladder-rating-persist-for-titles](../brainstorm/ladder-rating-persist-for-titles.md): add a pure `titleForRating(rating)` in src/ui/screens/titles.ts. Ratings at or below the starting rating (1500) give null; above it, thresholds map to the existing title names. No save schema, no screen wiring (steps 1, 2 and 4 stay in the parent idea).
