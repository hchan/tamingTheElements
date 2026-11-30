---
status: done
added: 2026-11-12
---
# 3v3 win-rate spread 10.6% to 85.2%

3v3 Arcade (24 seeds, Normal): fiara and wispera 85.2%, pax 81.4% versus lavax 12.5%, cyclonius 14.0%, sindarosa 10.6%; 2v2 spans 24.6% to 69.7%.
Partners are fixed per race in the harness, so this is a roster effect. Decide whether 3v3 balance matters; if so, re-fit with random or
player-chosen partners (see [team-harness-random-partners](team-harness-random-partners.md)) before touching stats. Rounds also hit the clock
1.1 times a match in 3v3 (0.08 in 2v2): consider a longer round clock or a smaller bench heal.

Source: [snag-trap-and-team-modes-findings.md](../in-progress/snag-trap-and-team-modes-findings.md).

Re-measured with random partners (section 3 of the findings): 49 pp (lavax 22.0% to wispera 71.3%), driven by two outlier races; see [wispera-team-dominance](wispera-team-dominance.md) and [lavax-team-weakness](../done/lavax-team-weakness.md). The fixed-partner 10.6 to 85.2% was mostly roster luck.

## Resolution (2026-11-29, decision, no code)

Decision: 3v3 balance is report-only and is not fitted. The 49 pp spread came from two outlier races, both handled in their own ideas (wispera-team-dominance, lavax-team-weakness, both done), and 3v3 reads the same `ARCADE_2V2_LIFE_PM` table as 2v2, so the 2v2 random-partner fits move it too (docs/BALANCE.md; `fun:gates --team-sizes 3` has no bands). Fixed-partner numbers are roster luck and are not a target.

The one open lever, a longer 3v3 round clock or a smaller bench heal (rounds hit the clock 1.1 times a match), changes sim rules (src/core, goldens, baselines) and is filed as [team-3v3-round-clock](../brainstorm/team-3v3-round-clock.md).
