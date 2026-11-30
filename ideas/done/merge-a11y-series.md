---
status: done
added: 2026-11-27
---

# Unmerged branches: a11y series (wt-a11y3..11)

Nine finished one-commit branches, all queued in a chain, each touching one `src/ui/screens/*` file plus its dom test. None touches src/core, goldens or shared files (main.css, Hud.ts etc.). No duplicates. Next step for all: merge via merge:queue.

- wt-a11y3 `dd2ee08f`: About, label new-tab link, credits as list.
- wt-a11y4 `75f24e20`: Results, label region, announce objectives banner.
- wt-a11y5 `2c0d21b1`: Objectives, aria-busy until save loaded.
- wt-a11y6 `dfde3a31`: Race screen, label stats table, row headers.
- wt-a11y7 `8e4b668e`: Garrison, aria-disabled on not-ready mode buttons.
- wt-a11y8 `4f8965de`: Replay viewer (src/game/app), label file input.
- wt-a11y9 `a0017e1a`: Help, name each Back to top button.
- wt-a11y10 `f0a76c02`: Wiki, element matchups as labelled list.
- wt-a11y11 `7e2398f9`: Settings, name button size and side radio groups.

Progress 2026-11-28: branch check: wt-a11y3,4,5,6,8,9,10,11 are merged into main (0 commits ahead); wt-a11y7 (Garrison aria-disabled) is still 1 commit ahead of main, unmerged.

Progress 2026-11-29: still live. wt-a11y7 (Garrison aria-disabled) is still 1 commit ahead of main and unmerged; the other eight are merged.

Progress 2026-11-29: wt-a11y7 merged (re-applied on main as 90bf75b4b, verified: the garrison dom test fails without the change). All nine branches are on main; moved to done.
