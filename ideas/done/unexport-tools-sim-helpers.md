---
status: done
added: 2026-12-08
sim: no
size: S
---

# Unexport unused tools/sim helpers

Remove `export` from names only used in their own file: DEFAULT_TOLERANCE, toReport (balance.ts), formatPairing, formatTournament (run-match.ts), measureStunLock (stun-lock.ts), STYLE_BAND, MAX_STYLE_MEAN_GAP, MAX_ELEMENT_STYLE_GAP (style-summary.ts), DEFAULT_HERO (tour-opening-damage.ts), WALL_HOLD_BYPASS_BITS (wall-pin-cmd.ts), PROBE_USAGE (wall-pin-probe.ts). Premise: `git grep -nw NAME` finds only the own file.
