---
status: done
added: 2026-12-17
priority: medium
size: S
sim: no
---

# ARCHITECTURE.md constants check, line 190 to end

Checked prose against code. Fixed 3 drifts: the scene list omitted `Board`, the tag view Hud Text cap
(seven, code says nine), and the Arcade launch `difficulty: 1` (it is a handicap pick, 1 by default).
Pinned by `tests/repo/architecture-scenes-tag-handicap-doc.test.ts`. Verified unchanged: stream names,
`HASH_INTERVAL`, driver caps, resolution rules, camera margin and zoom floor, 5 backups, pose constants, chunk groups, file paths and links.

Later fix (1219): the sim-state layout named only 3 of the 4 `ABILITY_SLOTS`; it now says slot 3 is spare (no character has a fourth ability; the Arcade slot-3 trap cooldown is `ArcadeE.trapReadyAt`). Pinned in `tests/repo/docs-claims-batch-14-1218.test.ts`.
