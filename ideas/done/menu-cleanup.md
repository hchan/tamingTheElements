---
status: done
added: 2026-11-17
---

# Menu cleanup (big)

Owner, 2026-11-17: "menu needs big cleanup" (later task; online flow comes first).

Seen while testing online play:

- Versus mixes local same-screen two-player play with the opponent/team/AI/arena options; local two players is NOT online play and must read that way ("Two players, same screen"; online lives under Online).
- The Online screen hid the Join button behind a role choice (addressed by the Online Part 1 flow, see [online-lobby](../brainstorm/online-lobby.md)).
- Menu hierarchy, prominence and wording overall: five entries (Play, Versus, Online, Settings, Help) but unclear what each does; Versus screen is dense (opponent, team, AI level, arena, roster, details panel all at once).

To do: audit every menu screen at 360 px and desktop, decide a simple hierarchy (one primary action per screen), prominence for Online, trim options per screen, plan with Opus before building. Related: [qa-menu-bland](../done/qa-menu-bland.md).

## Progress (stepwise)

- WP MENU-A (main menu) done: every button has a plain-words subline (data-sub, `aria-describedby`), Online stays the one gold featured entry, Play keeps first focus, Settings and Help are a smaller two-up row; phone landscape stays one row of five without sublines.
- WP MENU-B: done (who-plays choice and folded key sheet 54429d0a, intro, one-line hints, hero panel trim bcbf6ee1; the parts below are its history). C, D and E are also done below; only the Play screen remains.
- WP MENU-B (part): Versus has a one-line intro under the heading that follows Who plays ("Two players, same screen ..." vs "Fight the computer ...") and points other-computer play to Online. Option density not yet trimmed.
- Remaining: B Versus screen (trim options), C Settings, D Help and Play, E Online (after the OnlineClient merge).
- WP MENU-B (part 2): the two Versus option hints (arena, tag team) are one short line each (were two long paragraphs); the dom test caps them at 90 characters. Screenshot: `.scratch/menu-cleanup/versus-hints.png` (worktree). Still open in B: the hero panel is shown with the picker at all times; C, D, E untouched.
- WP MENU-C (part): Settings has a one-line intro under the heading ("Sound, controls and display. Press Save to keep your changes.") and the Advanced "Story mode" subheading now reads "World Tour". dom test in settings.dom.test.ts. No screenshot kept (the e2e ran on the PC and the PNG stayed there). Still open: B hero panel always shown, D Help (dense: six links plus jump chips plus sections) and Play, E Online.
- WP MENU-D (Help): one plain intro line under the heading (HELP_INTRO in help.ts) and every section line trimmed to one short sentence (lessons, picker steps, ways to play, arena notes; flavor line dropped, no new features). dom test in help.dom.test.ts caps lines at 100 characters (shared Snag/Fire Blast core text excepted). Screenshot: `.scratch/menu-cleanup/help-1280.png` (attached by the help-controls e2e, long gate, no tag). Still open: Play screen (D), E Online.
- WP MENU-E (Online): one plain intro line under the heading (ONLINE_INTRO in src/game/app/online-quick-model.ts, rendered by online-quick-view.ts) and the longer messages (busy, desync, version mismatch) cut to one short sentence; no new features, no CSS change (the phone-landscape rule already hides the line). dom test src/game/app/online-quick-words.dom.test.ts caps lines at 90 characters. No screenshot. Still open: Play screen (D), B hero panel.
- WP MENU-D (Play): the Play screen intro is now the exported `TOUR_INTRO` in src/ui/screens/tour.ts; a dom test in tour.dom.test.ts pins it (one line, 100 characters or fewer, no mode words). Still open: B hero panel always shown.

Status: MENU-A/D/E done (main, Play, Help, Online intros); remaining: Versus hero panel (B) and density audit. (triaged 2026-11-27)

Progress (2026-11-28, ideas hygiene): 085c516e1 shipped MENU-A/D/E intros. Remains: Versus hero panel (B) and density audit.

Progress (2026-11-28, MENU-B hero panel): the hero panel keeps portrait, name, blurb and stats in view; abilities and "Learn this hero" now sit behind a closed "Details" disclosure (`details.heroDetails` in hero-panel.ts), remembered across heroes. Shared with the Play picker. dom test in hero-panel.dom.test.ts. Follow-up: no CSS for `.heroDetailsTitle` (uses browser default summary); styling needs main/*.css. Density audit still open.

Progress (2026-11-29, MENU-B density): the Versus intro is one short line per mode (VERSUS_INTRO_LOCAL / VERSUS_INTRO_AI in arcade-versus.ts, 80 characters or fewer, points to Online; dom test in arcade-versus-form.dom.test.ts). The `.heroDetailsTitle` CSS follow-up above is stale: 07-hero-grid.css already styles it. Screenshot: `.scratch/menu-cleanup/versus-1280.png`. Still open: Versus option density (Who plays/Team/AI level/Arena rows) and the two hint lines under the roster.

Progress (2026-11-29, MENU-B arena hint): the always-visible arena hint is 'Starts here, then follows the Weather.' (40 characters or fewer, dom test). Still open: Who plays/Team/AI level/Arena rows themselves (a layout decision, needs a planner and a screenshot pass).

Progress (2026-11-29, heroPractise CSS): `.heroPractise` is styled in 07-hero-grid.css (menuButton look, 44px min size, hover/active, `--color-focus` focus ring, uppercase 0.85em like the Details title). Screenshot: `.scratch/hero-practise-css/versus-practise.png` (Versus, Fiara, Details and Learn open, button focused). Note: the button sits inside the dimmed Learn this hero block, so its label looks faint; check contrast if it stays there.

Progress (2026-11-29, Versus option rows): the four rows (Who plays, Team, AI level, Arena) are one two-column grid (`#arcadeOptsGrid`, `.vsOptGrid` in arcade-versus.ts; CSS in picker-compact.css) with a shared label column and smaller no-wrap buttons; one column under 1000 px. Labels unchanged (e2e and QA names depend on them). dom test in arcade-versus-form.dom.test.ts. Screenshot: `.scratch/menu-cleanup/versus-1280.png` (aligned, same height as before). Still open: the hint line under the roster.

Progress (2026-11-29, MENU-B complete): the Versus hero panel now shows only after a first pick (idea menu-versus-hero-panel-collapse, done). MENU-B is complete; only the density audit of other screens remains open.

Done 2026-11-29 (stale sweep): MENU-B complete (a4ce28d3b, 7918f6b0c, c8a4d8c76); density audit already in done (menu-density-audit.md).
