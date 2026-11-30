---
status: done
added: 2026-11-28
---

# Versus ability chips wrap at word boundaries

Source: [menu-density-audit](menu-density-audit.md). In the Versus side panels the ability chips break mid-word ("Translucen t Flame"): the chip rule uses `overflow-wrap: anywhere`, which lets a break fall between any two letters even when a space is available.

Goal: chips wrap at word boundaries (`overflow-wrap: break-word`; a single word wider than the card may still break) at 1280x720 and 1920x1080, with the full name always visible. CSS first; no new markup. A `title`/`aria-label` truncation is the fallback only if wrapping cannot fit.

Files: `src/ui/styles/picker-min-text.css` (the winning `#menu #arcadePick .teamStack .vsAbility` rule), `src/ui/styles/main/06-versus-picker.css` (base `.vsAbility` rule, keep under 500 lines), `tests/repo/versus-panel-ability-wrap-css.test.ts` (pins the value).

Acceptance: headless Playwright screenshot of Versus with a long-named ability hero at both sizes shows no mid-word break; dom project, eslint, typecheck and `tests/repo/css-size.test.ts` pass. No player-facing Classic/Arcade/ruleset/Capture words.

Done: commit 8423e9674 switched the chip rule to `overflow-wrap: break-word` and the test pins it.
