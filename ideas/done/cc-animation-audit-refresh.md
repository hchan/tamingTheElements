---
status: done
added: 2026-12-12
priority: low
---

# CC animation audit: rows 16-20 are stale

`docs/CC-ANIMATION-AUDIT.md` rows 16 to 20 (thorns, wound, burning, venom, mending) still say NO, but `src/game/fx/status-dot-view.ts` has drawn them since d2c0e0c93 (2026-11-28). Update every row to match the current code with a file:line reference; also check the bleed and static rows against 6c02d1d29. Docs only.
