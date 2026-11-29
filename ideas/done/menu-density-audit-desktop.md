---
status: done
added: 2026-11-29
sim: no
size: S
parent: menu-cleanup
---

# Menu density audit at desktop sizes

Slice of [menu-cleanup](../brainstorm/menu-cleanup.md) (its last open item after MENU-B, see [menu-versus-hero-panel-collapse](../brainstorm/menu-versus-hero-panel-collapse.md)). Desktop only (phone and touch work is dropped).

Goal: screenshot every menu screen (World Tour, Versus, Online, Settings, Help) headless at 1280x720 and 800x600, list for each the primary action and any element that competes with it (extra paragraphs, duplicate buttons, long hints), and fix at most three clear offenders with the smallest text or layout change.

Files: `src/ui/screens/*` and their dom tests; no src/core. Player-facing words unchanged (never Classic, Arcade, ruleset, Capture).

Acceptance: screenshots in `.scratch/`, a one-line verdict per screen in this file's Progress, a dom test per fix that fails without it, `pnpm gate:commit` green. Avoid `arcade-versus.ts` while `menu-versus-hero-panel-collapse` is in flight.

## Progress

Audit 2026-11-29, headless, 1280x720 and 800x600 (PNGs in `.scratch/menu-density/`, worktree; e2e ran on: PC, short lane, job 20261129-160111-short-0cc13f; fix re-shot on job 20261129-160547-short-59bc99, exit 0). Verdict per screen (primary action / competitor):

- World Tour / main menu: five buttons with one subline each, nothing competes. OK at both sizes.
- Versus: primary Fight! is clear; the option rows are tidy at 1280. At 800x600 the Computer panel's name and hero text sit offset from its portrait box (layout bug, see follow-up). No fix here (arcade-versus.ts is claimed).
- Online: primary Find an opponent. Competitor was a second paragraph ("You choose three heroes once an opponent is found.") above the Chat row. FIXED: the idle status line is empty and hidden now (IDLE_TEXT is ''); the one intro line stays. dom test in online-quick-words.dom.test.ts (fails without the change). Screenshot `.scratch/menu-density/online-1280-after.png`.
- Settings: Audio, Controls, Display open, Advanced closed, one intro line; Save is in a pinned bar. OK (page is 1475 px tall at 1280; sections are collapsible, left as is).
- Help: intro, 6 jump chips plus 7 page-link chips that look the same (two rows), then 13 numbered lessons open. Mild competition, not fixed (see follow-up).

One fix of the three allowed. Follow-ups: ideas/brainstorm/menu-density-followups.md.
