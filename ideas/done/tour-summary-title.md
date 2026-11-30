---
status: done
added: 2026-11-29
sim: no
size: S
---

# Show the earned title on the World Tour results

Slice of titles-on-settings-and-results (the Settings half shipped: settings-title.ts). When a cleared chapter has a title (titleForChapter in src/ui/screens/titles.ts), the World Tour summary shows it (one line, same wording as Settings). No new stat; tour-clear and ladder-rank awards stay in the parent idea (save schema).
Files: src/game/app/tour-summary.ts (30 L), tour-summary.test.ts, tour.ts (416 L, render only). Acceptance: test shows the line for a titled chapter, none otherwise.
