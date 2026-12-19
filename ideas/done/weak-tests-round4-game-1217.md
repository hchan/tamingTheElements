---
status: done
added: 2026-12-17
priority: low
---

# Weak tests round 4 (src/game)

Strengthen tests that only asserted toBeDefined / toBeInstanceOf / not.toThrow: `arcadeBot` 1v1 (id, profile built for its own side against the other lead), `shockSeek` without a layer (must not conjure one), `reachSquares` (enemy side is not the side to move). Each checked by one mutation. Test files only.
