---
status: idea
added: 2026-12-27
priority: medium
---
# Online rematches, rejoins and hidden tabs stay in step on bad links

The many-links check (208 matches) covered single matches only. A rematch, a player rejoining after a cut link and a tab hidden
mid-match have not been tried over slow, lossy or stalling links.

- Goal: play each case over simulated links in 1v1, 2v2 and 3v3 and check that both players agree, input works from the first tick,
  no sound, effect or HUD state carries over from the last match, and every wait ends in a clear message.
- Acceptance: each fault found is fixed with a test that fails without the fix; a small committed set of the cases, under 20 s in all.
