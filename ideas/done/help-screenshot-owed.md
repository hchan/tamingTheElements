---
status: done
added: 2026-11-30
---

# Help screen real-game screenshot owed

Owed per CLAUDE.md "Visual work". Existing spec `tests/e2e/help-shot.spec.ts` attaches a 1280x720 screenshot; run it and review.

## Findings

Verdict: OK, no layout bug. e2e ran on: PC (job 20261130-153347-short-356a0b, short lane) -> exit 0. Screenshot (full page, 1280 wide, about 1897 tall): `.scratch/help-screenshot-owed/help-1280x720.png`.

- Layout: Back button and gold "Help" banner; intro line; "Jump to" chips in a clean 3x2 grid (How to fight, Controls, Choosing your heroes, Moves, Ways to play, Reading the arena); "More help" chip row (Key Bindings, Guide, Practice, Training, Wiki, Watch the story, About) fits on one row.
- "How to fight" is open as a two-column numbered list (1-13), no clipping or overlap. "The action bar" key caps (1/2/3/4, H/5, R/6, E/7, Q/8, X/9, Z/0, V/-, =, `) read clearly with labels. Other sections are collapsed in a two-column grid; "Back to top" and "Back" present.
- Legibility: light text on dark navy is good; chips are opaque over the busy dragon art. The intro line and "Jump to"/"More help" labels have no backing and are slightly harder to read over the art (Minor, not a bug).
- Banned words (Classic, Arcade, ruleset, Capture): none visible.
- The capture is full-page, so the fixed background art ends at about y=720 and the rest is flat navy; expected for a fullPage shot.

An earlier attempt (exit 95 after 2400 s, PC load 26) is superseded by this run.
