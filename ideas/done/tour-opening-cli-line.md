---
status: done
added: 2026-12-12
priority: low
---

# tour-opening-damage: pure output line

- **Files:** tools/sim/tour-opening-damage-cli.ts, tools/sim/tour-opening-damage.ts, new tests/repo/tour-opening-line.test.ts
- **Goal:** move the output line into pure `openingLine(player, rush, rows)`.
- **Test:** exact string for fixed rows; empty rows throw (from summarize).
- **Acceptance:** CLI output unchanged; no src/core.
