---
status: done
priority: medium
sim: no
added: 2026-12-14
---

# Survival: real-game screenshot of the share line and one e2e spec

files: tests/e2e/versus-survival.spec.ts (new). Goal: via the e2e router only, play a Survival run in the real game (seed fixed, ?ff flags), lose or win a round, and screenshot the Survival share line (shows via dailyResultRow, id dailyResultRow) plus the Survival button on the pick screen. Copy the e2e ran on line. Acceptance: spec passes on the PC, screenshots attached in the idea, only the word Survival visible (no Classic, Arcade, ruleset, Capture). Exit 94 means PC down: report it.

## Findings (2026-12-14)

Spec tests/e2e/versus-survival.spec.ts passes on the PC (long gate, untagged: visual and about 24 s). Shots (gitignored): .scratch/remote-e2e/20261214-204743-short-86fc18/test-results/versus-survival-*/survival-pick.png and survival-share-line.png. Only "Survival" shows; no Classic, Arcade, ruleset, Capture (the spec asserts it). On the 1280x720 results screen the share line "Survival: 1 win" sits at the very bottom edge (the Copy result button is below the fold), and a stray "Press to join in (J)" box still shows over the results of a Survival run. Both filed as ideas.
