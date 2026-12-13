---
status: done
added: 2026-12-12
priority: low
---

# ai-duel: pure summary and result line

- **Files:** tools/sim/ai-duel.ts, new tools/sim/ai-duel-summary.ts, new tests/repo/ai-duel-summary.test.ts
- **Goal:** move the tally, win-rate (`newWins + oldWins || 1`, all draws gives 0%), avgSeconds and the result line into pure `duelSummary(tally)` and `duelLine(out, json)`; ai-duel.ts keeps only the match loop.
- **Test:** normal tally, all draws (rate 0), one-decimal rounding, JSON vs text line.
- **Acceptance:** `pnpm ai:duel` output byte-identical; new test passes; no src/core.
